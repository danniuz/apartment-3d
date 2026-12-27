import * as THREE from 'three';
import { getWallCenterline, getRoomWorldBounds } from './apartment-layout.js';

/**
 * @typedef {{id: string, kind: ('interior'|'balcony'), fromRoomId: string,
 * toRoomId: string, wallSegmentId: string, hinge: {x: number, z: number},
 * widthM: number, baseY: number, heightM: number, thicknessM: number,
 * collisionThicknessM: number, closedAngle: number,
 * openAngle: number, defaultState: ('open'|'closed'),
 * sweep: {minX: number, maxX: number, minZ: number, maxZ: number}}} DoorDefinition
 */

const WALL_HEIGHT = 2.7;
const trim = new THREE.MeshStandardMaterial({ color: '#ded8ce', roughness: .62 });
const skirting = new THREE.MeshStandardMaterial({ color: '#d1c9bc', roughness: .58 });
const glass = new THREE.MeshPhysicalMaterial({
  color: '#e5eeee', roughness: .24, metalness: 0, transparent: true, opacity: .16, depthWrite: false
});
const frame = new THREE.MeshStandardMaterial({ color: '#f0eee7', roughness: .42 });
const doorHardware = new THREE.MeshStandardMaterial({ color: '#8e8067', metalness: .72, roughness: .24 });
const radiator = new THREE.MeshStandardMaterial({ color: '#e8e5dc', roughness: .58 });
const tile = new THREE.MeshStandardMaterial({ color: '#c9c7bd', roughness: .76 });

function box(group, name, center, size, material, collision = false, addObstacle, owner = 'architecture') {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.name = name;
  mesh.position.set(...center);
  mesh.castShadow = !material.transparent;
  mesh.receiveShadow = true;
  group.add(mesh);
  if (collision) {
    const [w, h, d] = size;
    addObstacle({
      id: name, owner, kind: 'wall',
      minX: center[0] - w / 2, maxX: center[0] + w / 2,
      minY: center[1] - h / 2, maxY: center[1] + h / 2,
      minZ: center[2] - d / 2, maxZ: center[2] + d / 2
    });
  }
  return mesh;
}

function segmentPoint(segment, distance) {
  const dx = Math.sign(segment.end.x - segment.start.x);
  const dz = Math.sign(segment.end.z - segment.start.z);
  return { x: segment.start.x + dx * distance, z: segment.start.z + dz * distance };
}
function openingDistance(segment, opening) {
  const vertical = segment.start.x === segment.end.x;
  const startAlong = vertical ? segment.start.z : segment.start.x;
  const endAlong = vertical ? segment.end.z : segment.end.x;
  const total = Math.abs(endAlong - startAlong);
  return endAlong >= startAlong ? opening.offsetM : total - opening.offsetM - opening.widthM;
}
function hingeAtEnd(id) {
  return id === 'bathroom-door' || id === 'wc-door' || id === 'kitchen-door'
    || id === 'bedroom-main-door';
}
function swingFor(id) {
  return id === 'bathroom-door' || id === 'bedroom-child-door'
    ? -Math.PI / 2 : Math.PI / 2;
}
function doorAngles(line, id) {
  const dx = Math.sign(line.end.x - line.start.x);
  const dz = Math.sign(line.end.z - line.start.z);
  const closed = Math.atan2(-dz, dx) + (hingeAtEnd(id) ? Math.PI : 0);
  return { closed, open: closed + swingFor(id) };
}
function swingDirection(closed, open) {
  const direction = Math.sign(open - closed);
  return { x: -Math.sin(closed) * direction, z: -Math.cos(closed) * direction };
}

function wallPiece(group, id, a, b, thickness, y0, y1, addObstacle) {
  if (y1 <= y0 || Math.hypot(b.x - a.x, b.z - a.z) < .001) return;
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const center = [(a.x + b.x) / 2, (y0 + y1) / 2, (a.z + b.z) / 2];
  const size = a.x === b.x ? [thickness, y1 - y0, length] : [length, y1 - y0, thickness];
  return box(group, id, center, size, materials.wall, true, addObstacle);
}

let materials;
function floor(group, roomId, roomData, sharedMaterials) {
  const shape = new THREE.Shape();
  roomData.vertices.forEach((point, index) => {
    if (!index) shape.moveTo(point.x, -point.z);
    else shape.lineTo(point.x, -point.z);
  });
  shape.closePath();
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape),
    ['bathroom', 'wc', 'loggia'].includes(roomId) ? tile : sharedMaterials.floor);
  mesh.name = `${roomId}-finished-floor`;
  mesh.userData.roomIds = [roomId];
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0;
  mesh.receiveShadow = true;
  group.add(mesh);
  {
    const minZ = Math.min(...roomData.vertices.map(point => point.z));
    const maxZ = Math.max(...roomData.vertices.map(point => point.z));
    const minX = Math.min(...roomData.vertices.map(point => point.x));
    const maxX = Math.max(...roomData.vertices.map(point => point.x));
    const positions = [];
    const wet = ['bathroom', 'wc', 'loggia'].includes(roomId);
    const rowDepth = wet ? .6 : .205;
    const boardWidth = wet ? .6 : .902;
    for (let z = minZ + rowDepth; z < maxZ; z += wet ? .6 : .207) {
      const crossings = [];
      for (let index = 0; index < roomData.vertices.length; index++) {
        const a = roomData.vertices[index], b = roomData.vertices[(index + 1) % roomData.vertices.length];
        if ((a.z <= z && b.z > z) || (b.z <= z && a.z > z)) {
          crossings.push(a.x + (z - a.z) * (b.x - a.x) / (b.z - a.z));
        }
      }
      crossings.sort((a, b) => a - b);
      for (let index = 0; index + 1 < crossings.length; index += 2) {
        positions.push(crossings[index], .0005, z, crossings[index + 1], .0005, z);
      }
    }
    const inside = point => {
      let result = false;
      for (let i = 0, j = roomData.vertices.length - 1; i < roomData.vertices.length; j = i++) {
        const a = roomData.vertices[i], b = roomData.vertices[j];
        if ((a.z > point.z) !== (b.z > point.z)
          && point.x < (b.x - a.x) * (point.z - a.z) / (b.z - a.z) + a.x) result = !result;
      }
      return result;
    };
    for (let row = 0, z = minZ; z < maxZ; row++, z += wet ? .6 : .207) {
      const shift = wet ? 0 : row % 2 ? boardWidth / 2 : 0;
      for (let x = minX + shift; x < maxX; x += boardWidth) {
        const endZ = Math.min(maxZ, z + rowDepth);
        if (x > minX && x < maxX && inside({ x, z: z + .01 }) && inside({ x, z: endZ - .01 })) {
          positions.push(x, .0005, z + .01, x, .0005, endZ - .01);
        }
      }
    }
    const seams = new THREE.BufferGeometry();
    seams.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const seamMesh = new THREE.LineSegments(seams, new THREE.LineBasicMaterial({
      color: wet ? '#77756c' : '#806b4e', transparent: true, opacity: wet ? .56 : .38
    }));
    seamMesh.name = `${roomId}-${wet ? 'stone-tile-grout' : 'oak-board-seams'}`;
    seamMesh.userData.roomIds = [roomId];
    group.add(seamMesh);
  }
  const ceiling = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({
    color: '#e8e5de', roughness: .82, side: THREE.DoubleSide
  }));
  ceiling.name = `${roomId}-ceiling`;
  ceiling.userData.roomIds = [roomId];
  ceiling.rotation.x = -Math.PI / 2;
  ceiling.position.y = WALL_HEIGHT;
  group.add(ceiling);
}

function frameWindow(group, id, axis, center, wallCoordinate, width, bottom, top, addObstacle, splitCount = 1) {
  const y = (bottom + top) / 2;
  const depth = .065;
  const xAxis = axis === 'x';
  const make = (name, along, yy, w, h, d = depth) =>
    box(group, `${id}-${name}`, xAxis ? [along, yy, wallCoordinate] : [wallCoordinate, yy, along],
      xAxis ? [w, h, d] : [d, h, w], name === 'glass' ? glass : frame,
      name === 'glass', addObstacle);
  make('glass', center, y, width - .012, top - bottom - .04);
  for (const edge of [-width / 2, width / 2]) {
    make('side-frame', xAxis ? center + edge : center + edge, y, .045, top - bottom + .07);
  }
  make('sill', center, bottom, width + .08, .075, .15);
  make('head', center, top, width + .05, .06, .12);
  for (let index = 1; index < splitCount; index++) {
    const position = center - width / 2 + width * index / splitCount;
    const lowerTransomY = bottom + (top - bottom) * .38;
    if (id === 'bedroom-child-window') {
      make('upper-mullion', position, (lowerTransomY + top) / 2, .035, top - lowerTransomY);
    } else {
      make('mullion', position, y, .035, top - bottom);
    }
  }
  if (id === 'bedroom-child-window' || id.startsWith('bedroom-main-window-')) {
    make('lower-transom', center, bottom + (top - bottom) * .38, width - .06, .035, depth + .015);
  }
}

function radiatorSet(group, id, x, z, width, alongX, addObstacle) {
  box(group, id, [x, .43, z], alongX ? [width, .62, .2] : [.2, .62, width],
    radiator, true, addObstacle, id);
  box(group, `${id}-top-grille`, [x, .735, z],
    alongX ? [width - .025, .025, .17] : [.17, .025, width - .025], frame, false, addObstacle);
  const fins = Math.max(8, Math.floor(width / .045));
  for (let index = 0; index < fins; index++) {
    const along = (index / (fins - 1) - .5) * (width - .04);
    box(group, `${id}-fin-${index + 1}`,
      alongX ? [x + along, .43, z - .112] : [x - .112, .43, z + along],
      alongX ? [.012, .48, .025] : [.025, .48, .012], frame, false, addObstacle);
  }
  const pipeMaterial = new THREE.MeshStandardMaterial({ color: '#b8b8b0', metalness: .24, roughness: .44 });
  for (const sign of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .72, 10), pipeMaterial);
    pipe.name = `${id}-riser-${sign < 0 ? 'left' : 'right'}`;
    pipe.position.set(alongX ? x + sign * (width / 2 + .038) : x + .082,
      .36, alongX ? z + .08 : z + sign * (width / 2 + .038));
    pipe.castShadow = true;
    group.add(pipe);
    box(group, `${id}-valve-${sign < 0 ? 'left' : 'right'}`,
      alongX
        ? [x + sign * (width / 2 + .022), .16, z + .04]
        : [x + .04, .16, z + sign * (width / 2 + .022)],
      alongX ? [.035, .035, .08] : [.08, .035, .035], pipeMaterial, false, addObstacle);
  }
}

/**
 * Assemble all conceptual room floors and the single shared wall network.
 * @param {{scene: THREE.Scene, apartment: object, materials: object, addObstacle: Function}} options
 * @returns {{bounds: object, doorDefinitions: Array<object>}}
 */
export function buildArchitecture({ scene, apartment, materials: sharedMaterials, addObstacle }) {
  materials = sharedMaterials;
  const root = new THREE.Group();
  root.name = 'apartment-architecture';
  scene.add(root);
  for (const [id, roomData] of Object.entries(apartment.rooms)) floor(root, id, roomData, sharedMaterials);

  const openingByWall = new Map();
  for (const opening of apartment.openings) {
    if (!openingByWall.has(opening.wallSegmentId)) openingByWall.set(opening.wallSegmentId, []);
    openingByWall.get(opening.wallSegmentId).push(opening);
  }
  for (const wall of apartment.wallSegments) {
    const centerline = getWallCenterline(wall.id);
    if (!centerline) throw new Error(`Missing centerline for ${wall.id}`);
    const openings = (openingByWall.get(wall.id) ?? []).slice()
      .sort((a, b) => openingDistance(centerline, a) - openingDistance(centerline, b));
    const total = Math.hypot(centerline.end.x - centerline.start.x, centerline.end.z - centerline.start.z);
    let cursor = 0;
    for (const opening of openings) {
      const start = Math.max(cursor, openingDistance(centerline, opening));
      const end = Math.min(total, start + opening.widthM);
      if (start > cursor + .001) wallPiece(root, `${wall.id}-solid-${cursor.toFixed(3)}`,
        segmentPoint(centerline, cursor), segmentPoint(centerline, start), wall.thicknessM, 0, WALL_HEIGHT, addObstacle);
      const p0 = segmentPoint(centerline, start), p1 = segmentPoint(centerline, end);
      const mid = { x: (p0.x + p1.x) / 2, z: (p0.z + p1.z) / 2 };
      if (opening.kind === 'window' || opening.kind === 'glazing') {
        const bottom = opening.id === 'kitchen-fixed-glazing' || opening.kind === 'window' ? 1.02 : .08;
        const top = opening.kind === 'glazing' ? 2.58 : 2.52;
        wallPiece(root, `${opening.id}-sill-wall`, p0, p1, wall.thicknessM, 0, bottom, addObstacle);
        wallPiece(root, `${opening.id}-lintel-wall`, p0, p1, wall.thicknessM, top, WALL_HEIGHT, addObstacle);
        const horizontal = p0.z === p1.z;
        if (opening.kind === 'window') {
          frameWindow(root, opening.id, horizontal ? 'x' : 'z',
            horizontal ? mid.x : mid.z, horizontal ? mid.z : mid.x,
            opening.widthM, bottom, top, addObstacle,
            opening.id === 'bedroom-child-window' ? 2 : 1);
          radiatorSet(root, `${opening.id}-radiator`, mid.x, mid.z - .18,
            Math.min(opening.widthM - .22, opening.id === 'bedroom-child-window' ? 1.35 : .43),
            horizontal, addObstacle);
        } else {
          frameWindow(root, opening.id, horizontal ? 'x' : 'z',
            horizontal ? mid.x : mid.z, horizontal ? mid.z : mid.x,
            opening.widthM, bottom, top, addObstacle,
            opening.id === 'kitchen-fixed-glazing' ? 1 : 3);
          if (opening.id === 'kitchen-fixed-glazing') {
            radiatorSet(root, 'single-kitchen-radiator', mid.x, mid.z - .18, .52, true, addObstacle);
          }
        }
      } else {
        if (opening.kind === 'balcony-door') {
          wallPiece(root, `${opening.id}-lintel`, p0, p1, wall.thicknessM, 2.52, WALL_HEIGHT, addObstacle);
          box(root, `${opening.id}-threshold`, [mid.x, .035, mid.z],
            p0.x === p1.x ? [.14, .07, opening.widthM] : [opening.widthM, .07, .14],
            frame, false, addObstacle);
        }
        if (opening.kind === 'external-door') {
          wallPiece(root, `${opening.id}-lintel`, p0, p1, wall.thicknessM, 2.08, WALL_HEIGHT, addObstacle);
          box(root, `${opening.id}-fixed-leaf`, [mid.x, 1.07, mid.z],
            p0.x === p1.x ? [.045, 2.02, opening.widthM - .012] : [opening.widthM - .012, 2.02, .045],
            sharedMaterials.oak, true, addObstacle);
          box(root, `${opening.id}-handle`, [mid.x + (p0.x === p1.x ? .04 : .34), 1.02,
            mid.z + (p0.z === p1.z ? .04 : .02)],
            [.08, .025, .025], doorHardware, false, addObstacle);
          box(root, `${opening.id}-threshold`, [mid.x, .025, mid.z],
            p0.x === p1.x ? [.14, .05, opening.widthM] : [opening.widthM, .05, .14],
            frame, false, addObstacle);
          for (const [i, point] of [p0, p1].entries()) {
            const axisX = Math.sign(p1.x - p0.x), axisZ = Math.sign(p1.z - p0.z);
            const outside = i === 0 ? -1 : 1;
            box(root, `${opening.id}-jamb-${i}`,
              [point.x - axisX * outside * .01, 1.04, point.z - axisZ * outside * .01],
              p0.x === p1.x ? [.12, 2.08, .02] : [.02, 2.08, .12],
              trim, false, addObstacle);
          }
          cursor = Math.max(cursor, end);
          continue;
        }
        // Door leaf and its jambs are owned by the door module. Here only the
        // fixed construction around the rough opening is built.
        const jambMaterial = trim;
        const balcony = opening.kind === 'balcony-door';
        const doorBottom = balcony ? .08 : 0;
        const doorTop = balcony ? 2.52 : 2.08;
        const doorHeight = doorTop - doorBottom;
        const doorCenterY = (doorBottom + doorTop) / 2;
        const { closed, open } = doorAngles(centerline, opening.id);
        const normal = swingDirection(closed, open);
        for (const [i, point] of [p0, p1].entries()) {
          const axisX = Math.sign(p1.x - p0.x), axisZ = Math.sign(p1.z - p0.z);
          const outside = i === 0 ? -1 : 1;
          box(root, `${opening.id}-jamb-${i}`,
            [point.x - axisX * outside * .01, doorCenterY, point.z - axisZ * outside * .01],
            p0.x === p1.x ? [wall.thicknessM, doorHeight, .02] : [.02, doorHeight, wall.thicknessM],
            jambMaterial, false, addObstacle);
          box(root, `${opening.id}-reveal-${i}`,
            [point.x - axisX * outside * .01, doorCenterY, point.z - axisZ * outside * .01],
            p0.x === p1.x ? [wall.thicknessM + .01, doorHeight, .02] : [.02, doorHeight, wall.thicknessM + .01],
            frame, false, addObstacle);
          const horizontal = p0.z === p1.z;
          for (const side of [-1, 1]) {
            const normalX = horizontal ? 0 : side * (wall.thicknessM / 2 + .009);
            const normalZ = horizontal ? side * (wall.thicknessM / 2 + .009) : 0;
            box(root, `${opening.id}-casing-${i}-${side}`,
              [point.x + normalX, doorCenterY, point.z + normalZ],
              horizontal ? [.055, doorHeight, .022] : [.022, doorHeight, .055], trim, false, addObstacle);
          }
          const stopDepth = .012, tangentWidth = .018;
          const stopOffset = wall.thicknessM / 2 + .09 / 2 + .004 - .045 / 2 - stopDepth / 2;
          box(root, `${opening.id}-jamb-stop-${i}`,
            [point.x + normal.x * stopOffset, doorCenterY, point.z + normal.z * stopOffset],
            horizontal ? [tangentWidth, doorHeight, stopDepth] : [stopDepth, doorHeight, tangentWidth],
            trim, false, addObstacle);
        }
        if (!balcony) wallPiece(root, `${opening.id}-lintel`, p0, p1, wall.thicknessM, doorTop, WALL_HEIGHT, addObstacle);
        const horizontal = p0.z === p1.z;
        const center = { x: (p0.x + p1.x) / 2, z: (p0.z + p1.z) / 2 };
        for (const side of [-1, 1]) {
          box(root, `${opening.id}-head-casing-${side}`,
            [center.x + (horizontal ? 0 : side * (wall.thicknessM / 2 + .009)), doorTop,
              center.z + (horizontal ? side * (wall.thicknessM / 2 + .009) : 0)],
            horizontal ? [opening.widthM, .055, .022] : [.022, .055, opening.widthM], trim, false, addObstacle);
        }
      }
      cursor = Math.max(cursor, end);
    }
    if (cursor < total - .001) wallPiece(root, `${wall.id}-solid-${cursor.toFixed(3)}`,
      segmentPoint(centerline, cursor), segmentPoint(centerline, total), wall.thicknessM, 0, WALL_HEIGHT, addObstacle);
  }

  // Both finished wall faces get visible baseboards/cornices, split at doors.
  for (const wall of apartment.wallSegments) {
    const line = getWallCenterline(wall.id);
    const length = Math.hypot(line.end.x - line.start.x, line.end.z - line.start.z);
    const interruptions = (openingByWall.get(wall.id) ?? [])
      .filter(opening => opening.kind !== 'window' && opening.kind !== 'glazing')
      .map(opening => ({ ...opening, along: openingDistance(line, opening) }))
      .sort((a, b) => a.along - b.along);
    for (const roomId of wall.adjacentRoomIds) {
      const side = wall.exterior ? -1 : wall.thicknessIntoRoomId === roomId ? 1 : -1;
      const nX = wall.thicknessDirection.x * side * (wall.thicknessM / 2 + .012);
      const nZ = wall.thicknessDirection.z * side * (wall.thicknessM / 2 + .012);
      const buildTrimRun = (prefix, y, height, faceDepth, material) => {
        let cursor = 0, piece = 0;
        for (const opening of interruptions) {
          const end = opening.along;
          if (end > cursor + .05) {
            const a = segmentPoint(line, cursor), b = segmentPoint(line, end);
            const along = Math.hypot(b.x - a.x, b.z - a.z);
            const centerX = (a.x + b.x) / 2 + nX, centerZ = (a.z + b.z) / 2 + nZ;
            box(root, `${wall.id}-${prefix}-${roomId}-${piece++}`, [centerX, y, centerZ],
              a.x === b.x ? [faceDepth, height, along] : [along, height, faceDepth],
              material, false, addObstacle, roomId);
          }
          cursor = opening.along + opening.widthM;
        }
        if (length > cursor + .05) {
          const a = segmentPoint(line, cursor), b = segmentPoint(line, length);
          const along = length - cursor;
          box(root, `${wall.id}-${prefix}-${roomId}-${piece}`, [
            (a.x + b.x) / 2 + nX, y, (a.z + b.z) / 2 + nZ
          ], a.x === b.x ? [faceDepth, height, along] : [along, height, faceDepth],
          material, false, addObstacle, roomId);
        }
      };
      buildTrimRun('baseboard', .055, .11, .018, skirting);
      buildTrimRun('cornice', 2.625, .09, .018, trim);
    }
  }

  // Existing kitchen glazing is now represented by the same facade schedule;
  // balcony slab, clear guard and restrained city view each appear once.
  const loggia = getRoomWorldBounds('loggia');
  if (loggia) {
    const midX = (loggia.minX + loggia.maxX) / 2;
    box(root, 'loggia-parapet', [midX, .07, loggia.maxZ - .025],
      [loggia.maxX - loggia.minX, .14, .12], frame, true, addObstacle);
    box(root, 'loggia-guard-rail', [midX, .58, loggia.maxZ - .025],
      [loggia.maxX - loggia.minX, .035, .045], trim, false, addObstacle);
    for (let index = 0; index < 4; index++) {
      const x = loggia.minX + .4 + index * .8;
      box(root, `loggia-guard-glass-${index + 1}`, [x, .34, loggia.maxZ - .025],
        [.8, .48, .018], glass, false, addObstacle);
    }
    for (const [index, x] of [loggia.minX, loggia.maxX].entries()) {
      box(root, `loggia-guard-end-post-${index + 1}`, [x, .34, loggia.maxZ - .025],
        [.035, .52, .045], trim, false, addObstacle);
    }
    // A continuous, all-direction exterior panorama replaces the detached
    // box skyline and its flat backing plane. It stays beyond the room bounds,
    // visible through front and side glazing, with a quiet daylight gradient.
    const panoramaCanvas = document.createElement('canvas');
    panoramaCanvas.width = 1536;
    panoramaCanvas.height = 2048;
    const ctx = panoramaCanvas.getContext('2d');
    const skyGradient = ctx.createLinearGradient(0, 0, 0, panoramaCanvas.height);
    skyGradient.addColorStop(0, '#b8d0d7');
    skyGradient.addColorStop(.43, '#d9e5e4');
    skyGradient.addColorStop(.51, '#e6e9e2');
    skyGradient.addColorStop(.69, '#e2e4dc');
    skyGradient.addColorStop(1, '#d2d7d1');
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, panoramaCanvas.width, panoramaCanvas.height);
    const skylineY = 1024;
    // Two distant facade layers use rectangles only, with each window painted
    // within its facade. Buildings continue below the horizon into a ground
    // haze instead of floating as a sharp-edged strip against blank blue.
    for (let layer = 0; layer < 2; layer++) {
      const step = layer === 0 ? 154 : 112;
      for (let index = 0, x = -step; x < panoramaCanvas.width + step; index++, x += step) {
        const width = (layer === 0 ? 92 : 72) + (index % 4) * (layer === 0 ? 9 : 8);
        const roofY = skylineY - (layer === 0 ? 34 : 58) - ((index * 37 + layer * 19) % (layer === 0 ? 54 : 86));
        const wallColor = layer === 0
          ? ['rgba(157,177,177,.28)', 'rgba(171,184,179,.25)', 'rgba(151,169,171,.27)'][index % 3]
          : ['rgba(125,149,152,.35)', 'rgba(143,160,159,.32)', 'rgba(132,151,154,.34)'][index % 3];
        ctx.fillStyle = wallColor;
        ctx.fillRect(x, roofY, width, panoramaCanvas.height - roofY);
        ctx.fillStyle = layer === 0 ? 'rgba(215,222,215,.18)' : 'rgba(221,224,215,.24)';
        ctx.fillRect(x + 5, roofY + 6, width - 10, 4);
        const windowColor = layer === 0 ? 'rgba(241,232,205,.27)' : 'rgba(241,229,199,.34)';
        const windowStepX = layer === 0 ? 18 : 15;
        const windowStepY = layer === 0 ? 32 : 27;
        ctx.fillStyle = windowColor;
        for (let wy = roofY + 22; wy < skylineY + 245; wy += windowStepY) {
          for (let wx = x + 12; wx + 5 < x + width - 7; wx += windowStepX) {
            if ((Math.floor(wx / windowStepX) + Math.floor(wy / windowStepY) + index) % 5 !== 0) {
              ctx.fillRect(wx, wy, layer === 0 ? 5 : 4, layer === 0 ? 9 : 8);
            }
          }
        }
      }
    }
    const groundHaze = ctx.createLinearGradient(0, skylineY + 12, 0, panoramaCanvas.height);
    groundHaze.addColorStop(0, 'rgba(222,226,218,.08)');
    groundHaze.addColorStop(.32, 'rgba(222,226,218,.28)');
    groundHaze.addColorStop(.72, 'rgba(216,222,215,.72)');
    groundHaze.addColorStop(1, 'rgba(210,215,209,.96)');
    ctx.fillStyle = groundHaze;
    ctx.fillRect(0, skylineY + 12, panoramaCanvas.width, panoramaCanvas.height - skylineY - 12);
    const panoramaTexture = new THREE.CanvasTexture(panoramaCanvas);
    panoramaTexture.colorSpace = THREE.SRGBColorSpace;
    panoramaTexture.wrapS = THREE.RepeatWrapping;
    panoramaTexture.needsUpdate = true;
    const panorama = new THREE.Mesh(
      new THREE.CylinderGeometry(11, 11, 50, 96, 1, true),
      new THREE.MeshBasicMaterial({ map: panoramaTexture, side: THREE.BackSide, depthWrite: false })
    );
    panorama.name = 'apartment-exterior-atmosphere';
    panorama.position.set(midX, 1.62, (loggia.minZ + loggia.maxZ) / 2);
    panorama.renderOrder = -1;
    panorama.castShadow = false;
    panorama.receiveShadow = false;
    root.add(panorama);
  }
  const definitions = apartment.openings.filter(opening => opening.interactive).map(opening => {
    const wall = apartment.wallSegments.find(candidate => candidate.id === opening.wallSegmentId);
    const line = getWallCenterline(wall.id);
    const hingeInset = .006;
    const openingWidth = opening.widthM - hingeInset * 2;
    if (openingWidth < .5) throw new RangeError(`Door opening ${opening.id} is too narrow after jamb reveal`);
    const alongStart = openingDistance(line, opening) + hingeInset;
    const start = segmentPoint(line, alongStart);
    const endHinge = hingeAtEnd(opening.id);
    const hinge = segmentPoint(line, alongStart + (endHinge ? openingWidth : 0));
    const { closed: closedAngle, open: openAngle } = doorAngles(line, opening.id);
    const normal = swingDirection(closedAngle, openAngle);
    const collisionThicknessM = .09;
    const pivotOffset = wall.thicknessM / 2 + collisionThicknessM / 2 + .004;
    hinge.x += normal.x * pivotOffset;
    hinge.z += normal.z * pivotOffset;
    const end = segmentPoint(line, alongStart + openingWidth);
    const sweep = { minX: Math.min(start.x, end.x, hinge.x) - openingWidth,
      maxX: Math.max(start.x, end.x, hinge.x) + openingWidth,
      minZ: Math.min(start.z, end.z, hinge.z) - openingWidth,
      maxZ: Math.max(start.z, end.z, hinge.z) + openingWidth };
    return {
      id: opening.id, kind: opening.kind === 'balcony-door' ? 'balcony' : 'interior',
      fromRoomId: opening.fromRoomId, toRoomId: opening.toRoomId,
      wallSegmentId: opening.wallSegmentId, hinge, widthM: openingWidth, thicknessM: .045,
      collisionThicknessM,
      baseY: opening.kind === 'balcony-door' ? .08 : .02,
      heightM: opening.kind === 'balcony-door' ? 2.42 : 2.04,
      closedAngle,
      openAngle,
      defaultState: opening.id === 'kitchen-door' ? 'open' : 'closed', sweep
    };
  });
  root.traverse(object => {
    if (!object.isMesh && !object.isLineSegments) return;
    if (object.name.endsWith('-finished-floor') || object.name.endsWith('-oak-board-seams')) return;
    const ids = new Set();
    for (const wall of apartment.wallSegments) {
      if (object.name.startsWith(`${wall.id}-`)) wall.adjacentRoomIds.forEach(id => ids.add(id));
    }
    for (const opening of apartment.openings) {
      if (object.name.startsWith(`${opening.id}-`)) {
        ids.add(opening.fromRoomId);
        if (opening.toRoomId) ids.add(opening.toRoomId);
      }
    }
    if (object.name.startsWith('city-') || object.name.startsWith('loggia-')) ids.add('loggia');
    if (object.name.startsWith('single-kitchen-radiator')) ids.add('kitchen');
    if (ids.size) object.userData.roomIds = [...ids];
  });
  return { bounds: Object.fromEntries(Object.keys(apartment.rooms).map(id => [id, getRoomWorldBounds(id)])), doorDefinitions: definitions };
}
