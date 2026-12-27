import * as THREE from 'three';
import { getRoomAt } from './apartment-layout.js';

const WOOD = new THREE.MeshStandardMaterial({ color: '#b99870', roughness: .48 });
const EDGE = new THREE.MeshStandardMaterial({ color: '#d8c49f', metalness: .42, roughness: .32 });
const HANDLE = new THREE.MeshStandardMaterial({ color: '#8e8067', metalness: .72, roughness: .24 });
const PVC = new THREE.MeshStandardMaterial({ color: '#f0eee7', roughness: .38 });
const GLAZING = new THREE.MeshStandardMaterial({
  color: '#dce8e7', roughness: .22, transparent: true, opacity: .18,
  depthWrite: false, side: THREE.DoubleSide
});
const OPEN_EPSILON = .018;
const CAMERA_PAD = .025;

/** @typedef {{doorId: string, state: ('open'|'closed'|'moving'|'blocked'), action: string, reason: (string|null)}} DoorPrompt */

function boundsFor(door, angle) {
  const c = Math.cos(angle), s = Math.sin(angle), half = (door.collisionThicknessM ?? door.thicknessM) / 2;
  const points = [
    { x: 0, z: -half }, { x: door.widthM, z: -half },
    { x: 0, z: half }, { x: door.widthM, z: half }
  ].map(point => ({
    x: door.hinge.x + point.x * c + point.z * s,
    z: door.hinge.z - point.x * s + point.z * c
  }));
  return {
    minX: Math.min(...points.map(point => point.x)), maxX: Math.max(...points.map(point => point.x)),
    minY: door.baseY ?? 0, maxY: (door.baseY ?? 0) + (door.heightM ?? 2.08),
    minZ: Math.min(...points.map(point => point.z)), maxZ: Math.max(...points.map(point => point.z)),
    obb: {
      centerX: door.hinge.x + Math.cos(angle) * door.widthM / 2,
      centerZ: door.hinge.z - Math.sin(angle) * door.widthM / 2,
      halfWidth: door.widthM / 2, halfDepth: half, rotationY: angle
    }
  };
}

function overlapsY(bounds, obstacle) {
  return bounds.minY < obstacle.maxY && bounds.maxY > obstacle.minY;
}

// Exact 2D OBB-vs-AABB/OBB SAT. Camera expansion remains centred on the
// actual slab center, rather than shifting away from the hinge.
function rectangleHitsBounds(door, angle, bounds, radius = 0) {
  const length = door.widthM + radius * 2, thickness = (door.collisionThicknessM ?? door.thicknessM) + radius * 2;
  const centerX = door.hinge.x + Math.cos(angle) * door.widthM / 2;
  const centerZ = door.hinge.z - Math.sin(angle) * door.widthM / 2;
  const aAxisX = [Math.cos(angle), -Math.sin(angle)];
  const aAxisZ = [Math.sin(angle), Math.cos(angle)];
  const bObb = bounds.obb;
  const bAxisX = bObb ? [Math.cos(bObb.rotationY), -Math.sin(bObb.rotationY)] : [1, 0];
  const bAxisZ = bObb ? [Math.sin(bObb.rotationY), Math.cos(bObb.rotationY)] : [0, 1];
  const axes = [aAxisX, aAxisZ, bAxisX, bAxisZ];
  const a = [length / 2, thickness / 2];
  const bCenter = bObb ? [bObb.centerX, bObb.centerZ]
    : [(bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2];
  const b = bObb ? [bObb.halfWidth, bObb.halfDepth]
    : [(bounds.maxX - bounds.minX) / 2, (bounds.maxZ - bounds.minZ) / 2];
  const delta = [centerX - bCenter[0], centerZ - bCenter[1]];
  for (const axis of axes) {
    const distance = Math.abs(delta[0] * axis[0] + delta[1] * axis[1]);
    const ra = a[0] * Math.abs(aAxisX[0] * axis[0] + aAxisX[1] * axis[1])
      + a[1] * Math.abs(aAxisZ[0] * axis[0] + aAxisZ[1] * axis[1]);
    const rb = b[0] * Math.abs(bAxisX[0] * axis[0] + bAxisX[1] * axis[1])
      + b[1] * Math.abs(bAxisZ[0] * axis[0] + bAxisZ[1] * axis[1]);
    if (distance >= ra + rb) return false;
  }
  return true;
}

function lineIntersects3DBounds(start, end, bounds) {
  let low = 0, high = 1;
  for (const axis of ['x', 'y', 'z']) {
    const delta = end[axis] - start[axis];
    const min = axis === 'y' ? bounds.minY : bounds[`min${axis.toUpperCase()}`];
    const max = axis === 'y' ? bounds.maxY : bounds[`max${axis.toUpperCase()}`];
    if (Math.abs(delta) < 1e-8) {
      if (start[axis] < min || start[axis] > max) return false;
      continue;
    }
    let a = (min - start[axis]) / delta, b = (max - start[axis]) / delta;
    if (a > b) [a, b] = [b, a];
    low = Math.max(low, a);
    high = Math.min(high, b);
    if (low > high) return false;
  }
  return high > .001 && low < .999;
}

function segmentDistance(door, position, angle = door.closedAngle) {
  const axisX = { x: Math.cos(angle), z: -Math.sin(angle) };
  const axisZ = { x: Math.sin(angle), z: Math.cos(angle) };
  const dx = position.x - door.hinge.x, dz = position.z - door.hinge.z;
  const along = THREE.MathUtils.clamp(dx * axisX.x + dz * axisX.z, 0, door.widthM);
  const across = THREE.MathUtils.clamp(dx * axisZ.x + dz * axisZ.z,
    -(door.collisionThicknessM ?? door.thicknessM) / 2,
    (door.collisionThicknessM ?? door.thicknessM) / 2);
  const nearest = {
    x: door.hinge.x + axisX.x * along + axisZ.x * across,
    z: door.hinge.z + axisX.z * along + axisZ.z * across
  };
  return { nearest, distance: Math.hypot(position.x - nearest.x, position.z - nearest.z) };
}

function circleHitsDoor(door, angle, position, radius) {
  const axisX = { x: Math.cos(angle), z: -Math.sin(angle) };
  const axisZ = { x: Math.sin(angle), z: Math.cos(angle) };
  const dx = position.x - door.hinge.x, dz = position.z - door.hinge.z;
  const localX = dx * axisX.x + dz * axisX.z;
  const localZ = dx * axisZ.x + dz * axisZ.z;
  const outsideX = Math.max(-localX, 0, localX - door.widthM);
  const outsideZ = Math.max(Math.abs(localZ) - (door.collisionThicknessM ?? door.thicknessM) / 2, 0);
  return outsideX * outsideX + outsideZ * outsideZ <= radius * radius;
}

function interpolateSweepClear(door, fromAngle, toAngle, obstacles, cameraPosition, cameraRadius, ignoreDoorId) {
  const delta = Math.atan2(Math.sin(toAngle - fromAngle), Math.cos(toAngle - fromAngle));
  const samples = Math.max(2, Math.ceil(Math.abs(delta) / .035));
  for (let index = 0; index <= samples; index++) {
    const angle = fromAngle + delta * index / samples;
    const leaf = boundsFor(door, angle);
    for (const obstacle of obstacles.values()) {
      if (obstacle.id === ignoreDoorId || obstacle.id === door.id || !overlapsY(leaf, obstacle)) continue;
      if (rectangleHitsBounds(door, angle, obstacle)) return false;
    }
    if (cameraPosition && circleHitsDoor(door, angle, cameraPosition, cameraRadius + CAMERA_PAD)) return false;
  }
  return true;
}

/**
 * Check every oriented leaf position through a proposed sweep against the live
 * shared obstacle registry and the camera circle. `sweep` is not a collider.
 */
export function isSweepClear(door, fromAngle, toAngle, obstacles, cameraPosition, cameraRadius) {
  return interpolateSweepClear(door, fromAngle, toAngle, obstacles, cameraPosition, cameraRadius, door.id);
}

/**
 * Build six interactive door leaves and preserve one dynamic obstacle per leaf.
 * @param {{scene: THREE.Scene, definitions: Array<object>, addObstacle: Function,
 * updateObstacle: Function, camera: THREE.Camera, interactionRadius?: number,
 * obstacles: Map<string, object>}} options
 */
export function createDoors({ scene, definitions, addObstacle, updateObstacle, camera, interactionRadius = 1.25, obstacles }) {
  const doors = new Map();
  for (const definition of definitions) {
    const pivot = new THREE.Group();
    pivot.name = `${definition.id}-hinge`;
    pivot.position.set(definition.hinge.x, definition.baseY ?? 0, definition.hinge.z);
    scene.add(pivot);
    const height = definition.heightM ?? 2.08;
    const rooms = [definition.fromRoomId, definition.toRoomId];
    const addPanel = (name, geometry, material, position) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `${definition.id}-${name}`;
      mesh.userData.roomIds = rooms;
      mesh.position.set(...position);
      mesh.castShadow = !material.transparent;
      mesh.receiveShadow = true;
      pivot.add(mesh);
      return mesh;
    };
    if (definition.kind === 'balcony') {
      // White PVC balcony leaf, split into two glazed fields at the same
      // approx. 1.02 m transom as the adjacent fixed window.
      const stileWidth = .065, railHeight = .075;
      for (const x of [stileWidth / 2, definition.widthM - stileWidth / 2]) {
        addPanel('pvc-stile', new THREE.BoxGeometry(stileWidth, height, definition.thicknessM),
          PVC, [x, height / 2, 0]);
      }
      for (const [name, y, h] of [
        ['pvc-bottom-rail', railHeight / 2, railHeight],
        ['pvc-transom', 1.02 - (definition.baseY ?? 0), .065],
        ['pvc-top-rail', height - railHeight / 2, railHeight]
      ]) {
        addPanel(name, new THREE.BoxGeometry(definition.widthM, h, definition.thicknessM),
          PVC, [definition.widthM / 2, y, 0]);
      }
      const glassWidth = definition.widthM - stileWidth * 2 - .006;
      const transomY = 1.02 - (definition.baseY ?? 0);
      const lowerTop = transomY - .045;
      addPanel('lower-glazed-field',
        new THREE.BoxGeometry(glassWidth, lowerTop - .08, .018), GLAZING,
        [definition.widthM / 2, (.08 + lowerTop) / 2, 0]);
      addPanel('upper-glazed-field',
        new THREE.BoxGeometry(glassWidth, height - transomY - .12, .018), GLAZING,
        [definition.widthM / 2, (transomY + .06 + height - .06) / 2, 0]);
    } else {
      addPanel('leaf', new THREE.BoxGeometry(definition.widthM, height, definition.thicknessM),
        WOOD, [definition.widthM / 2, height / 2, 0]);
      for (const edgeX of [.018, definition.widthM - .018]) {
        addPanel('stile', new THREE.BoxGeometry(.035, height, definition.thicknessM + .012),
          EDGE, [edgeX, height / 2, 0]);
      }
    }

    const handleX = definition.widthM - .12;
    const handleY = 1.02 - (definition.baseY ?? 0);
    for (const side of [-1, 1]) {
      const handleZ = side * (definition.thicknessM / 2 + .004);
      const stem = addPanel('handle-stem', new THREE.CylinderGeometry(.009, .009, .035, 8),
        HANDLE, [handleX, handleY, handleZ]);
      stem.rotation.x = side * Math.PI / 2;
      addPanel('handle-lever', new THREE.BoxGeometry(.065, .012, .012), HANDLE,
        [handleX - .028, handleY, handleZ]);
    }

    const initialAngle = definition.defaultState === 'open' ? definition.openAngle : definition.closedAngle;
    pivot.rotation.y = initialAngle;
    const state = {
      definition, pivot, angle: initialAngle, target: initialAngle,
      name: definition.defaultState, motion: false, blocked: false,
      blockedReason: null, resumeTarget: null
    };
    doors.set(definition.id, state);
    addObstacle({
      id: definition.id, owner: definition.id, kind: 'door-leaf',
      ...boundsFor(definition, initialAngle)
    });
  }

  function nearby(state, position, direction) {
    const { definition } = state;
    const { nearest, distance } = segmentDistance(definition, position, state.angle);
    if (distance > interactionRadius) return false;
    const roomId = getRoomAt(position, {
      previousRoomId: definition.fromRoomId, crossedOpeningId: null
    });
    if (roomId !== definition.fromRoomId && roomId !== definition.toRoomId) return false;
    const directionLength = Math.hypot(direction.x, direction.z) || 1;
    const towardX = nearest.x - position.x, towardZ = nearest.z - position.z;
    const towardLength = Math.hypot(towardX, towardZ);
    if (towardLength > .04
      && (direction.x * towardX + direction.z * towardZ) / (directionLength * towardLength) < .15) return false;
    state.pivot.updateWorldMatrix(true, true);
    camera.updateWorldMatrix(true, false);
    camera.updateProjectionMatrix();
    const localHandleY = 1.02 - (definition.baseY ?? 0);
    const eyeLevelY = 1.55 - (definition.baseY ?? 0);
    const localCandidates = [
      new THREE.Vector3(definition.widthM * .5, (definition.heightM ?? 2.08) * .5, 0),
      new THREE.Vector3(definition.widthM * .5, eyeLevelY, 0),
      new THREE.Vector3(definition.widthM * .88, eyeLevelY, 0),
      new THREE.Vector3(definition.widthM * .5, eyeLevelY, definition.thicknessM / 2 + .022),
      new THREE.Vector3(definition.widthM * .5, eyeLevelY, -definition.thicknessM / 2 - .022),
      new THREE.Vector3(definition.widthM - .12, localHandleY, definition.thicknessM / 2 + .022),
      new THREE.Vector3(definition.widthM - .12, localHandleY, -definition.thicknessM / 2 - .022)
    ];
    const eye = camera.getWorldPosition(new THREE.Vector3());
    const visibleTarget = localCandidates.some(localPoint => {
      const target = state.pivot.localToWorld(localPoint.clone());
      const projected = target.clone().project(camera);
      if (projected.z < -1 || projected.z > 1
        || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1) return false;
      for (const obstacle of obstacles.values()) {
        if (obstacle.id === definition.id) continue;
        if (lineIntersects3DBounds(eye, target, obstacle)) return false;
      }
      return true;
    });
    if (!visibleTarget) return false;
    return true;
  }

  function getPrompt(position, direction) {
    let best = null, bestDistance = Infinity;
    for (const state of doors.values()) {
      if (!nearby(state, position, direction)) {
        if (state.blockedReason === 'rejected') {
          state.blocked = false;
          state.blockedReason = null;
        }
        continue;
      }
      const distance = segmentDistance(state.definition, position, state.angle).distance;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = {
          doorId: state.definition.id,
          state: state.motion ? 'moving'
            : state.blockedReason === 'interrupted' ? 'paused'
              : state.blockedReason === 'rejected' ? 'rejected' : state.name,
          action: state.motion || state.blockedReason === 'interrupted'
            ? null : state.name === 'open' ? 'close' : 'open',
          reason: state.blockedReason === 'rejected'
            ? 'Дуга занята; повторите E после освобождения или отойдите.'
            : state.blockedReason === 'interrupted'
              ? 'Дверь приостановлена; она продолжит движение, когда путь освободится.'
              : null
        };
      }
    }
    return best;
  }

  function requestToggle(doorId, position, direction) {
    const state = doors.get(doorId);
    if (!state || state.motion || state.blockedReason === 'interrupted'
      || !nearby(state, position, direction)) return false;
    const next = state.name === 'open' ? state.definition.closedAngle : state.definition.openAngle;
    if (!isSweepClear(state.definition, state.angle, next, obstacles, camera.position, .2)) {
      state.blocked = true;
      state.blockedReason = 'rejected';
      return false;
    }
    state.target = next;
    state.motion = true;
    state.blocked = false;
    state.blockedReason = null;
    state.resumeTarget = null;
    return true;
  }

  function update(delta, position) {
    const dt = Math.min(.05, Math.max(0, delta));
    let moved = false;
    for (const state of doors.values()) {
      if (state.blockedReason === 'interrupted' && state.resumeTarget !== null) {
        const remaining = Math.atan2(Math.sin(state.resumeTarget - state.angle),
          Math.cos(state.resumeTarget - state.angle));
        const resumeAngle = state.angle + Math.sign(remaining) * Math.min(Math.abs(remaining), .035);
        if (isSweepClear(state.definition, state.angle, resumeAngle, obstacles, position ?? camera.position, .2)) {
          state.target = state.resumeTarget;
          state.resumeTarget = null;
          state.blocked = false;
          state.blockedReason = null;
          state.motion = true;
        }
      }
      if (!state.motion) continue;
      const difference = Math.atan2(Math.sin(state.target - state.angle), Math.cos(state.target - state.angle));
      const step = Math.sign(difference) * Math.min(Math.abs(difference), dt * 1.45);
      const next = state.angle + step;
      if (!isSweepClear(state.definition, state.angle, next, obstacles,
        position ?? camera.position, .2)) {
        state.motion = false;
        state.blocked = true;
        state.blockedReason = 'interrupted';
        state.resumeTarget = state.target;
        continue;
      }
      state.angle = next;
      moved = true;
      state.pivot.rotation.y = next;
      updateObstacle(state.definition.id, boundsFor(state.definition, next));
      const remaining = Math.atan2(Math.sin(state.target - next), Math.cos(state.target - next));
      if (Math.abs(remaining) < 1e-8) {
        state.motion = false;
        state.name = Math.abs(state.target - state.definition.openAngle) < OPEN_EPSILON ? 'open' : 'closed';
        state.blocked = false;
        state.blockedReason = null;
        state.resumeTarget = null;
        updateObstacle(state.definition.id, boundsFor(state.definition, state.angle));
      }
    }
    return moved;
  }

  return {
    getPrompt,
    requestToggle,
    update,
    getState(id) {
      const state = doors.get(id);
      return state?.blocked ? 'blocked' : state?.motion ? 'moving' : state?.name ?? null;
    }
  };
}
