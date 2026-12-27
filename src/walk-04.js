import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createContactShadowFactory, createGeometryFactories, createMaterials } from './walkthrough/materials.js';
import { buildKitchen } from './walkthrough/kitchen.js';
import { apartment, getRoomLabel, kitchenLayout, recordMeasuredBounds } from './walkthrough/apartment-layout.js';
import { buildArchitecture } from './walkthrough/architecture.js';
import { createDoors } from './walkthrough/doors.js';
import { createNavigation } from './walkthrough/navigation.js';
import { createTouchControls } from './walkthrough/touch-controls.js';
import { buildRooms } from './walkthrough/rooms.js';

const model = kitchenLayout;
const materials = createMaterials();
const scene = new THREE.Scene();
const sceneElement = document.querySelector('.walk-scene');
scene.background = new THREE.Color('#dce7e8');
scene.fog = new THREE.Fog('#dce7e8', 12, 25);
const camera = new THREE.PerspectiveCamera(72, 1, .05, 35);
camera.position.set(2.22, 1.62, -1.17);
const renderer = new THREE.WebGLRenderer({
  canvas: document.querySelector('#walkCanvas'), antialias: true, powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .72;
const pmrem = new THREE.PMREMGenerator(renderer);
const environment = new RoomEnvironment();
scene.environment = pmrem.fromScene(environment, .04).texture;
scene.environmentIntensity = .54;
environment.dispose();
pmrem.dispose();
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
scene.add(new THREE.HemisphereLight(0xfff8ef, 0x858d87, .92));
const sun = new THREE.DirectionalLight(0xfff0dc, 1.2);
sun.position.set(1.1, 5.8, 7);
sun.target.position.set(1.75, 0, 0);
scene.add(sun.target);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -5;
sun.shadow.camera.right = 5;
sun.shadow.camera.top = 6;
sun.shadow.camera.bottom = -5;
sun.shadow.bias = -.00025;
scene.add(sun);

/** @typedef {{centerX: number, centerZ: number, halfWidth: number, halfDepth: number, rotationY: number}} ObstacleOBB */
/** @typedef {{id: string, owner: string, kind: ('wall'|'furniture'|'fixture'|'door-leaf'|'other'), minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number, obb?: ObstacleOBB}} Obstacle */
/** @typedef {Pick<Obstacle, 'minX'|'maxX'|'minY'|'maxY'|'minZ'|'maxZ'> & {obb?: ObstacleOBB}} ObstacleBounds */
/** @type {Map<string, Obstacle>} */
const obstacles = new Map();
/** Register one obstacle under a stable ID; duplicate IDs are programming errors. */
function addObstacle(obstacle) {
  if (obstacles.has(obstacle.id)) throw new Error(`Duplicate obstacle id: ${obstacle.id}`);
  obstacles.set(obstacle.id, obstacle);
}
const contactShadowFactories = new WeakMap();
/**
 * @param {{group: THREE.Object3D, id: string, x: number, z: number,
 * width: number, depth: number, opacity?: number}} request
 * @returns {THREE.Mesh}
 */
function addContactShadow({ group, id, x, z, width, depth, opacity }) {
  let factory = contactShadowFactories.get(group);
  if (!factory) {
    factory = createContactShadowFactory({ group, materials });
    contactShadowFactories.set(group, factory);
  }
  return factory(id, x, z, width, depth, opacity);
}
const kitchen = buildKitchen({ scene, model, materials, addObstacle, addContactShadow });
for (const object of kitchen.objects) {
  object.traverse?.(child => {
    if (child.isMesh || child.isLineSegments) child.userData.roomIds = ['kitchen'];
  });
}
const architecture = buildArchitecture({ scene, apartment, materials, addObstacle });
const rooms = buildRooms({ scene, apartment, materials, addObstacle, addContactShadow });
createDoors({
  scene, definitions: architecture.doorDefinitions, addObstacle
});
const canvas = renderer.domElement;
const help = document.querySelector('#walkHelp');
const roomLabel = document.querySelector('#walkRoom');
const fullscreenButton = document.querySelector('#walkFullscreen');
const touchControls = createTouchControls({
  stick: document.querySelector('#touchStick'),
  lookSurface: document.querySelector('#touchLook')
});
const touchCapable = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
document.documentElement.classList.toggle('touch-capable', touchCapable);
if (touchCapable) {
  help.textContent = 'Слева — движение · справа — обзор';
}
const navigation = createNavigation({
  camera, canvas, obstacles, apartment, touchControls,
  onRoomChange: label => { roomLabel.textContent = label; },
  onHelpChange: text => { if (help.textContent !== text) help.textContent = text; }
});

const standardFullscreenRequest = typeof sceneElement.requestFullscreen === 'function'
  && document.fullscreenEnabled !== false;
const webkitFullscreenRequest = typeof sceneElement.webkitRequestFullscreen === 'function'
  && document.webkitFullscreenEnabled !== false;
const requestFullscreen = standardFullscreenRequest
  ? sceneElement.requestFullscreen.bind(sceneElement)
  : webkitFullscreenRequest ? sceneElement.webkitRequestFullscreen.bind(sceneElement) : null;
const standardFullscreenExit = document.exitFullscreen?.bind(document);
const webkitFullscreenExit = document.webkitExitFullscreen?.bind(document);
const exitFullscreen = standardFullscreenRequest
  ? standardFullscreenExit ?? webkitFullscreenExit
  : webkitFullscreenRequest ? webkitFullscreenExit ?? standardFullscreenExit : null;
const fullscreenSupported = Boolean(requestFullscreen && exitFullscreen);
fullscreenButton.hidden = !fullscreenSupported;
function isSceneFullscreen() {
  return document.fullscreenElement === sceneElement || document.webkitFullscreenElement === sceneElement;
}
function syncFullscreenButton() {
  const active = isSceneFullscreen();
  fullscreenButton.setAttribute('aria-pressed', String(active));
  fullscreenButton.setAttribute('aria-label', active ? 'Выйти из полноэкранного режима' : 'Развернуть сцену на весь экран');
  fullscreenButton.title = active ? 'Выйти из полноэкранного режима' : 'На весь экран';
}
async function toggleFullscreen() {
  if (!fullscreenSupported) return;
  try {
    if (isSceneFullscreen()) {
      await exitFullscreen();
    } else {
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      await requestFullscreen();
    }
  } catch {
    if (!isSceneFullscreen()) fullscreenButton.hidden = true;
  }
  syncFullscreenButton();
}
function handleFullscreenError() {
  if (!isSceneFullscreen()) fullscreenButton.hidden = true;
  syncFullscreenButton();
}
fullscreenButton.addEventListener('click', event => {
  event.preventDefault();
  event.stopPropagation();
  toggleFullscreen();
});
document.addEventListener('fullscreenchange', syncFullscreenButton);
document.addEventListener('webkitfullscreenchange', syncFullscreenButton);
document.addEventListener('fullscreenerror', handleFullscreenError);
document.addEventListener('webkitfullscreenerror', handleFullscreenError);

// Fixtures are built into their owning room before the canonical measurement
// pass. Only the ceiling pieces that have no existing room-model lamp are
// added here; bedside, task, mirror and loggia fixtures remain the models from
// rooms.js and receive light at their actual local positions.
function makeCeilingFixture(roomId, x, z, name) {
  const root = rooms.roomObjects.get(roomId)?.[0];
  if (!root) return;
  const fixture = new THREE.Mesh(
    new THREE.CylinderGeometry(.13, .13, .045, 20),
    new THREE.MeshStandardMaterial({
      color: '#f4eee2', emissive: '#ffddb3', emissiveIntensity: .16, roughness: .58
    })
  );
  fixture.name = name;
  fixture.position.set(x, 2.677, z);
  fixture.castShadow = false;
  fixture.receiveShadow = false;
  fixture.userData.roomIds = [roomId];
  root.add(fixture);
}
function makeWallGuide() {
  const root = rooms.roomObjects.get('hall')?.[0];
  if (!root) return;
  const guide = new THREE.Mesh(
    new THREE.BoxGeometry(.13, .045, .035),
    new THREE.MeshStandardMaterial({
      color: '#e5c494', emissive: '#ffbd75', emissiveIntensity: .34, roughness: .56
    })
  );
  guide.name = 'hall-low-wall-night-guide-fixture';
  guide.position.set(3.92, .25, -1.583);
  guide.castShadow = false;
  guide.receiveShadow = false;
  guide.userData.roomIds = ['hall'];
  root.add(guide);
}
makeCeilingFixture('hall', 1.7, -1.02, 'hall-flush-ceiling-fixture');
makeCeilingFixture('bedroom-main', -2.2, 3.0, 'main-bedroom-flush-ceiling-fixture');
makeCeilingFixture('bedroom-child', 5.15, 2.75, 'child-bedroom-flush-ceiling-fixture');
makeCeilingFixture('bathroom', -2.2, -.48, 'bathroom-flush-ceiling-fixture');
makeCeilingFixture('wc', 5.35, -.58, 'wc-flush-ceiling-fixture');
makeWallGuide();

const practicals = [
  { room: 'hall', name: 'hall-ceiling-warm-pool', color: 0xffe6c7, intensity: 4.2, range: 4.8, position: [1.7, 2.61, -1.02] },
  { room: 'hall', name: 'hall-mirror-task-wash', color: 0xffe8ce, intensity: 1.3, range: 2.1, position: [1.44, 2.15, -.23] },
  { room: 'hall', name: 'hall-low-night-guide', color: 0xffbd75, intensity: .28, range: 1.8, position: [3.92, .26, -1.51] },
  { room: 'bedroom-main', name: 'main-bedroom-overhead-soft', color: 0xffe8cf, intensity: 4.1, range: 5.0, position: [-2.2, 2.61, 3.0] },
  { room: 'bedroom-main', name: 'main-bedroom-bedside-near', color: 0xffdfbc, intensity: 1.1, range: 2.1, position: [-.50, .80, 1.92] },
  { room: 'bedroom-main', name: 'main-bedroom-bedside-far', color: 0xffdfbc, intensity: 1.1, range: 2.1, position: [-.50, .80, 4.14] },
  { room: 'bedroom-child', name: 'child-bedroom-overhead-soft', color: 0xffe8d0, intensity: 4.1, range: 4.8, position: [5.15, 2.61, 2.75] },
  { room: 'bedroom-child', name: 'child-bedroom-desk-task', color: 0xffe1bd, intensity: 1.5, range: 1.9, position: [6.40, 1.26, 3.98] },
  { room: 'bedroom-child', name: 'child-bedroom-night-light', color: 0xffc987, intensity: .3, range: 1.8, position: [5.15, .68, .89] },
  { room: 'bathroom', name: 'bathroom-ceiling-soft', color: 0xfff0dc, intensity: 2.8, range: 3.0, position: [-2.2, 2.61, -.48] },
   { room: 'bathroom', name: 'bathroom-mirror-even-wash', color: 0xfff0df, intensity: 1.1, range: 1.7, position: [-1.75, 1.92, .60] },
  { room: 'wc', name: 'wc-ceiling-soft', color: 0xfff0dc, intensity: 2.2, range: 2.6, position: [5.35, 2.61, -.58] },
  { room: 'wc', name: 'wc-mirror-soft', color: 0xfff0df, intensity: .95, range: 1.6, position: [5.24, 1.78, .15] },
  { room: 'loggia', name: 'loggia-weatherproof-ceiling', color: 0xffe8ce, intensity: 1.1, range: 2.4, position: [1.62, 2.59, 5.70] }
];
const roomLightPool = Array.from({ length: 5 }, (_, index) => {
  const light = new THREE.PointLight(0xffe6cf, 0, 5, 2);
  light.name = `localized-practical-pool-${index + 1}`;
  scene.add(light);
  return { light, source: null };
});
for (const source of practicals) {
  source.positionVector = new THREE.Vector3(...source.position);
  source.colorVector = new THREE.Color(source.color);
}
const rankedPracticals = practicals.map(source => ({ source, score: 0, fade: 0 }));

// One canonical pass records transformed object bounds and named composites.
// All values describe this conceptual scene, not an as-built survey.
scene.updateMatrixWorld(true);
function recordSceneMeasurements() {
const sceneObservations = new Map();
const composites = new Map();
const roomEnvelopes = new Map();
const logicalKitchenParts = new Map();
function boundsValues(bounds) {
  const values = {
    minX: bounds.min.x, maxX: bounds.max.x, minY: bounds.min.y, maxY: bounds.max.y,
    minZ: bounds.min.z, maxZ: bounds.max.z
  };
  for (const key of Object.keys(values)) if (Math.abs(values[key]) < 1e-8) values[key] = 0;
  return values;
}
function includeBounds(target, bounds) {
  if (target.isEmpty()) target.copy(bounds);
  else target.union(bounds);
}
function usesContactShadow(material) {
  return Array.isArray(material)
    ? material.some(usesContactShadow)
    : material?.map === materials.contactShadowTexture;
}
scene.traverse(object => {
  const ancestors = [];
  const inheritedRoomIds = new Set();
  for (let parent = object; parent; parent = parent.parent) {
    ancestors.push(parent);
    for (const roomId of parent.userData.roomIds ?? []) {
      if (apartment.rooms[roomId]) inheritedRoomIds.add(roomId);
    }
  }
  const roomIds = [...inheritedRoomIds];
  const isGeometry = object.isMesh || object.isLineSegments;
  if (isGeometry) {
    const bounds = new THREE.Box3().setFromObject(object, true);
    const physical = !/shadow|contact/i.test(object.name) && !usesContactShadow(object.material);
    for (const roomId of roomIds) {
      const byRoom = sceneObservations.get(roomId) ?? new Map();
      byRoom.set(object, bounds);
      sceneObservations.set(roomId, byRoom);
      if (object.name.endsWith('-finished-floor') || object.name.endsWith('-ceiling')) {
        const envelopeKey = `${roomId}:${object.name.endsWith('-finished-floor') ? 'floor' : 'ceiling'}`;
        roomEnvelopes.set(envelopeKey, bounds);
      }
      if (physical) {
        for (const ancestor of ancestors) {
          if (!ancestor.isGroup || ancestor.name === 'apartment-architecture' || !ancestor.name) continue;
          const compositeKey = `${roomId}:${ancestor.uuid}`;
          const entry = composites.get(compositeKey) ?? { roomId, name: ancestor.name, bounds: new THREE.Box3() };
          entry.bounds.union(bounds);
          composites.set(compositeKey, entry);
        }
      }
      if (roomId === 'kitchen' && physical) {
        const name = object.name;
        const chair = name.match(/^(?:chair|стул)[-_ ]?([1-4])(?:-|$)/i);
        let logicalName = chair ? `chair-${chair[1]}` : null;
        if (/^dining-table-/.test(name)) logicalName = 'dining-table';
        if (/^(?:sofa-|chaise-)/.test(name) && !name.startsWith('sofa-wall-sconce-')) {
          logicalName = name.startsWith('chaise-') ? 'sofa-chaise' : 'sofa';
        }
        if (/^television-(?:housing|screen)$/.test(name)) logicalName = 'television';
        if (name === 'television-console') logicalName = 'television-console';
        if (/^refrigerator-/.test(name)) logicalName = 'refrigerator';
        if (/^sink-(?:basin|rim-|bowl-)|^faucet-/.test(name)) logicalName = 'sink';
        if (/^boiler-(?:casing|control-|service-|valve-)/.test(name)) logicalName = 'boiler';
        if (/shadow/i.test(name)) logicalName = null;
        if (logicalName) {
          const composite = logicalKitchenParts.get(logicalName) ?? new THREE.Box3();
          includeBounds(composite, bounds);
          logicalKitchenParts.set(logicalName, composite);
        }
      }
    }
  }
});
const measurementSource = 'Task 5 assembled scene; transformed world-space Box3; conceptual observation, not an as-built survey';
for (const [roomId, byObject] of sceneObservations) {
  const nameCounts = new Map();
  for (const [object, bounds] of byObject) {
    const baseKey = `assembled-mesh-${object.name || 'unnamed'}`;
    const ordinal = (nameCounts.get(baseKey) ?? 0) + 1;
    nameCounts.set(baseKey, ordinal);
    recordMeasuredBounds(roomId, ordinal === 1 ? baseKey : `${baseKey}-${ordinal}`,
      boundsValues(bounds), measurementSource);
  }
  const floor = roomEnvelopes.get(`${roomId}:floor`);
  const ceiling = roomEnvelopes.get(`${roomId}:ceiling`);
  if (floor && ceiling) {
    const envelope = floor.clone().union(ceiling);
    recordMeasuredBounds(roomId, 'finished-floor-to-ceiling-underside-envelope',
      boundsValues(envelope), `${measurementSource}; actual finished floor and ceiling underside mesh bounds`);
  }
}
for (const [name, bounds] of logicalKitchenParts) {
  recordMeasuredBounds('kitchen', `kitchen-furniture-${name}`, boundsValues(bounds),
    `${measurementSource}; logical kitchen furniture composite from its named meshes`);
}
const compositeKeyCounts = new Map();
for (const composite of composites.values()) {
  const baseKey = `furniture-composite-${composite.name}`;
  const countKey = `${composite.roomId}:${baseKey}`;
  const ordinal = (compositeKeyCounts.get(countKey) ?? 0) + 1;
  compositeKeyCounts.set(countKey, ordinal);
  recordMeasuredBounds(composite.roomId, ordinal === 1 ? baseKey : `${baseKey}-${ordinal}`,
    boundsValues(composite.bounds),
    `${measurementSource}; named ancestor composite excluding shadow/contact geometry`);
}
}
recordSceneMeasurements();

renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

function smoothLightFade(distance, range) {
  const t = THREE.MathUtils.clamp((range - distance) / (range * .34), 0, 1);
  return t * t * (3 - 2 * t);
}
function updateRoomLightPool(delta) {
  for (const entry of rankedPracticals) {
    const source = entry.source;
    const dx = camera.position.x - source.positionVector.x;
    const dy = camera.position.y - source.positionVector.y;
    const dz = camera.position.z - source.positionVector.z;
    entry.fade = smoothLightFade(Math.sqrt(dx * dx + dy * dy + dz * dz), source.range);
    entry.score = source.intensity * entry.fade;
  }
  rankedPracticals.sort((a, b) => b.score - a.score);
  const alpha = 1 - Math.exp(-Math.max(0, delta) * 7);
  for (const slot of roomLightPool) {
    let target = null;
    for (let rank = 0; rank < roomLightPool.length; rank++) {
      if (rankedPracticals[rank].source === slot.source) {
        target = rankedPracticals[rank];
        break;
      }
    }
    if (!target && slot.light.intensity <= .008) {
      for (let rank = 0; rank < roomLightPool.length; rank++) {
        const candidate = rankedPracticals[rank];
        let alreadyAssigned = false;
        for (const other of roomLightPool) {
          if (other !== slot && other.source === candidate.source) {
            alreadyAssigned = true;
            break;
          }
        }
        if (!alreadyAssigned) {
          slot.source = candidate.source;
          slot.light.position.copy(candidate.source.positionVector);
          slot.light.color.copy(candidate.source.colorVector);
          slot.light.distance = candidate.source.range;
          slot.light.intensity = 0;
          target = candidate;
          break;
        }
      }
    }
    const targetIntensity = target ? target.source.intensity * target.fade : 0;
    slot.light.intensity += (targetIntensity - slot.light.intensity) * alpha;
  }
}

// Measurements have already captured stable world-space meshes. Batch opaque
// static box/cylinder primitives with matching geometry parameters, material,
// shadow flags and render order; dynamic door hierarchies and transparent
// surfaces stay as individual objects.
function batchRepeatedStaticPrimitives() {
  const candidates = [];
  scene.traverse(object => {
    const isRadiatorFin = /-fin-\d+$/.test(object.name);
    const excludedByName = /door|window|glaz|glass/i.test(object.name) && !isRadiatorFin;
    if (!object.isMesh || object.isInstancedMesh || object.isSkinnedMesh
      || !(object.geometry instanceof THREE.BoxGeometry || object.geometry instanceof THREE.CylinderGeometry)
      || !object.material?.isMaterial || object.material.transparent
      || object.morphTargetInfluences || excludedByName) return;
    for (let parent = object.parent; parent; parent = parent.parent) {
      if (parent.name.endsWith('-hinge')) return;
    }
    object.updateWorldMatrix(true, false);
    const key = [
      object.geometry.type, JSON.stringify(object.geometry.parameters), object.material.uuid,
      Number(object.castShadow), Number(object.receiveShadow), object.renderOrder
    ].join(':');
    candidates.push({ object, key });
  });
  const batches = new Map();
  for (const entry of candidates) {
    if (!batches.has(entry.key)) batches.set(entry.key, []);
    batches.get(entry.key).push(entry.object);
  }
  for (const [key, meshes] of batches) {
    if (meshes.length < 2) continue;
    const source = meshes[0];
    const instance = new THREE.InstancedMesh(source.geometry, source.material, meshes.length);
    instance.name = `batched-static-primitives-${meshes.length}`;
    instance.castShadow = source.castShadow;
    instance.receiveShadow = source.receiveShadow;
    instance.renderOrder = source.renderOrder;
    meshes.forEach((mesh, index) => {
      instance.setMatrixAt(index, mesh.matrixWorld);
      mesh.removeFromParent();
    });
    instance.instanceMatrix.needsUpdate = true;
    instance.computeBoundingSphere();
    scene.add(instance);
  }
}
updateRoomLightPool(1);
batchRepeatedStaticPrimitives();
let last = performance.now();
function frame(now) {
  const delta = Math.min(.05, (now - last) / 1000);
  last = now;
  navigation.update(delta);
  updateRoomLightPool(delta);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
function resize() {
  const width = Math.max(1, sceneElement.clientWidth);
  const height = Math.max(1, sceneElement.clientHeight);
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.6);
  if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
resizeObserver?.observe(sceneElement);
window.addEventListener('resize', resize, { passive: true });
window.visualViewport?.addEventListener('resize', resize, { passive: true });
document.addEventListener('fullscreenchange', resize);
document.addEventListener('webkitfullscreenchange', resize);
resize();
requestAnimationFrame(frame);
