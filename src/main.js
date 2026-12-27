import * as THREE from 'three';
import { getLayout, getSofaCameraPosition, getSofaViewAngles, layouts, room } from './layout.js';
import './style.css';

const colors = {
  wall: 0xf1eee7, floor: 0xe9e5da, kitchen: 0x087f83, upper: 0x20a0a1,
  wood: 0xa96036, sofa: 0xc65f43, dark: 0x202827, glass: 0xb9d8df, accent: 0xcd795d
};
const material = Object.fromEntries(Object.entries(colors).map(([key, color]) => [
  key, new THREE.MeshStandardMaterial({ color, roughness: key === 'dark' ? 0.35 : 0.82 })
]));
const sceneEl = document.querySelector('#scene');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf0efea);
const perspective = new THREE.PerspectiveCamera(55, 1, 0.1, 40);
const plan = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.1, 40);
let camera = plan;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
sceneEl.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xfffaf1, 0x6d7470, 2.1));
const sun = new THREE.DirectionalLight(0xfff3df, 1.1);
sun.position.set(-3, 8, 1);
scene.add(sun);
const roomGroup = new THREE.Group();
scene.add(roomGroup);
let selected = 0, topMode = true, viewMode = 'top', yaw = 0, pitch = 0, dragging = false, pointer = null;

const box = (parent, x, y, z, w, h, d, mat, cast = true) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
};
const label = (parent, text, x, y, z, color = '#3e4742', width = 0.7) => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = 512; canvas.height = 128;
  ctx.font = '600 48px Arial'; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), new THREE.MeshBasicMaterial({
    map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false
  }));
  mesh.position.set(x, y, z);
  parent.add(mesh);
};
const rect = item => ({
  left: item.x, right: item.x + item.w, front: item.z, back: item.z + item.d
});

function buildKitchen(variant, model) {
  const main = model.items.find(item => item.kind === 'kitchen-base')
    ?? model.items.find(item => item.name === 'Основной ряд кухни');
  const x = main.x + main.w / 2, z = main.z + main.d / 2;
  const upperMaterial = variant.exploratory
    ? new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.72 })
    : material.upper;
  const upperBottom = variant.exploratory ? 1.52 : 0.96;
  const upperTop = 2.6;
  const upperHeight = upperTop - upperBottom;
  const upperCenterY = (upperTop + upperBottom) / 2;
  const upperSeamHeight = variant.exploratory ? upperHeight - 0.1 : 1.42;
  const mainTopOverhang = variant.exploratory ? 0 : 0.05;
  const mainTopDepthOverhang = variant.exploratory ? 0 : 0.04;
  box(roomGroup, x, 0.45, z, main.w, 0.9, main.d, material.kitchen);
  box(roomGroup, x, 0.92, z, main.w + mainTopOverhang, 0.06, main.d + mainTopDepthOverhang, material.wall);
  box(roomGroup, x - 0.11, upperCenterY, z, 0.38, upperHeight, main.d, upperMaterial);
  const modulePositions = [main.z + 0.32, main.z + 1.02, main.z + 1.72, main.z + 2.34];
  for (const pos of modulePositions) {
    if (pos > main.z + main.d) continue;
    box(roomGroup, x, 0.44, pos, 0.014, 0.72, 0.014, new THREE.MeshStandardMaterial({ color: 0x89958d }), false);
    box(roomGroup, x - 0.11, upperCenterY, pos, 0.014, upperSeamHeight, 0.014,
      new THREE.MeshStandardMaterial({ color: variant.exploratory ? 0xcac5bb : 0x98a49c }), false);
  }
  if (variant.exploratory) {
    const tallMaterials = {
      body: new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.72 }),
      front: new THREE.MeshStandardMaterial({ color: 0xf5f1e9, roughness: 0.68 }),
      seam: new THREE.MeshStandardMaterial({ color: 0xcac5bb, roughness: 0.8 }),
      vent: new THREE.MeshStandardMaterial({ color: 0xaaa99f, roughness: 0.85 })
    };
    for (const unit of model.tallUnits) {
      const cz = unit.z + unit.d / 2;
      const carcassWidth = unit.w - .028;
      const frontCenterX = unit.x + unit.w - .0155;
      const detailCenterX = unit.x + unit.w - .0015;
      box(roomGroup, unit.x + carcassWidth / 2, unit.height / 2, cz,
        carcassWidth, unit.height, unit.d, tallMaterials.body);
      if (unit.appliance === 'Холодильник') {
        box(roomGroup, frontCenterX, .96, cz, .025, 1.82, unit.d - .035, tallMaterials.front);
        box(roomGroup, frontCenterX, 2.29, cz, .025, .76, unit.d - .035, tallMaterials.front);
        box(roomGroup, detailCenterX, 1.15, unit.z + .08, .003, .22, .012, tallMaterials.seam, false);
      } else {
        box(roomGroup, frontCenterX, 1.35, cz, .025, unit.height - .06, unit.d - .035, tallMaterials.front);
        box(roomGroup, detailCenterX, 1.35, cz, .003, .004, .36, tallMaterials.seam, false);
        box(roomGroup, detailCenterX, 1.65, cz, .003, .004, .36, tallMaterials.seam, false);
        box(roomGroup, detailCenterX, 1.50, cz - .18, .003, .30, .004, tallMaterials.seam, false);
        box(roomGroup, detailCenterX, 1.50, cz + .18, .003, .30, .004, tallMaterials.seam, false);
        for (let vent = 0; vent < 6; vent++) {
          box(roomGroup, detailCenterX, 2.27 + vent * .035, cz, .003, .005, .34,
            tallMaterials.vent, false);
        }
        box(roomGroup, detailCenterX, 1.85, unit.z + .08, .003, .18, .012, tallMaterials.seam, false);
      }
    }
  }
  const entryWing = model.items.find(item => item.kind === 'kitchen-wing');
  if (entryWing) {
    box(roomGroup, entryWing.x + entryWing.w / 2, 0.45, entryWing.z + entryWing.d / 2,
      entryWing.w, 0.9, entryWing.d, material.kitchen);
    box(roomGroup, entryWing.x + entryWing.w / 2, 0.92, entryWing.z + entryWing.d / 2,
      entryWing.w, 0.06, entryWing.d, material.wall);
  }
  if (!variant.corner) return;
  const wing = model.items.find(item => item.name === 'Возврат кухни');
  const wingX = wing.x + wing.w / 2, wingZ = wing.z + wing.d / 2;
  box(roomGroup, wingX, 0.45, wingZ, wing.w, 0.9, wing.d, material.kitchen);
  const returnOverhang = variant.exploratory ? 0 : 0.04;
  box(roomGroup, wingX, 0.92, wingZ, wing.w + returnOverhang, 0.06, wing.d + returnOverhang, material.wall);
  box(roomGroup, wingX, upperCenterY, wingZ - 0.1, wing.w, upperHeight, 0.38, upperMaterial);
  box(roomGroup, wingX, 0.44, wingZ, 0.014, 0.72, 0.014, new THREE.MeshStandardMaterial({ color: 0x89958d }), false);
}

function buildRoom(variant) {
  roomGroup.clear();
  box(roomGroup, room.width / 2, -0.07, room.depth / 2, room.width, 0.14, room.depth, material.floor, false);
  const wallHeight = 2.7, wallT = 0.12;
  box(roomGroup, -wallT / 2, wallHeight / 2, room.depth / 2, wallT, wallHeight, room.depth, material.wall);
  box(roomGroup, room.width + wallT / 2, wallHeight / 2, room.depth / 2, wallT, wallHeight, room.depth, material.wall);

  // Fixed envelope: entrance opening at the top, balcony door and glazing at the bottom.
  box(roomGroup, room.entrance.x / 2, wallHeight / 2, 0, room.entrance.x, wallHeight, wallT, material.wall);
  box(roomGroup, (room.entrance.x + room.entrance.width + room.width) / 2, wallHeight / 2, 0,
    room.width - room.entrance.x - room.entrance.width, wallHeight, wallT, material.wall);
  box(roomGroup, 0.35, wallHeight / 2, room.depth, 0.7, wallHeight, wallT, material.wall);
  box(roomGroup, (2.15 + room.width) / 2, wallHeight / 2, room.depth, room.width - 2.15, wallHeight, wallT, material.wall);
  // Glazing beside the balcony doorway is shown as a translucent window, not a closed door.
  box(roomGroup, room.glazing.x + room.glazing.width / 2, 1.55, room.depth, room.glazing.width, 1.9, 0.035,
    new THREE.MeshStandardMaterial({ color: colors.glass, transparent: true, opacity: 0.42, roughness: 0.45 }), false);
  box(roomGroup, room.glazing.x, 1.55, room.depth, 0.025, 1.95, 0.045, material.wall, false);
  box(roomGroup, room.glazing.x + room.glazing.width, 1.55, room.depth, 0.025, 1.95, 0.045, material.wall, false);
  box(roomGroup, room.glazing.x + room.glazing.width / 2, 1.55, room.depth, 0.025, 1.95, 0.045, material.wall, false);

  // Hall door is a real opening. Short header/frame lines mark the opening without a blocking leaf.
  box(roomGroup, 3.05, 2.05, 0.015, 0.9, 0.06, 0.12, material.wall, false);

  const model = getLayout(variant);
  buildKitchen(variant, model);
  const media = model.items.find(item => item.kind === 'media-storage');
  if (media) {
  box(roomGroup, media.x + media.w / 2, 0.28, media.z + media.d / 2, media.w, 0.56, media.d,
      new THREE.MeshStandardMaterial({ color: 0x9b775e }));
    label(roomGroup, 'НИЗКАЯ МЕДИА', media.x + media.w / 2, 0.61, media.z + media.d / 2, '#fff', 0.58);
  }
  const boiler = model.items.find(item => item.kind === 'boiler');
  if (!variant.exploratory) {
    box(roomGroup, boiler.x + boiler.w / 2, 1.65, boiler.z + boiler.d / 2, boiler.w, 1.35, boiler.d,
      new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.55 }));
    box(roomGroup, boiler.x + boiler.w + 0.025, 1.65, boiler.z + boiler.d / 2, 0.035, 1.35, boiler.d,
      new THREE.MeshStandardMaterial({ color: 0xc6beb1, transparent: true, opacity: 0.72 }), false);
    label(roomGroup, 'КОТЁЛ', boiler.x + boiler.w + 0.07, 2.4, boiler.z + boiler.d / 2, '#a35f48', 0.5);
  }
  for (const appliance of model.items.filter(item => item.kind === 'appliance' || item.kind === 'worktop')) {
    const centerX = appliance.x + appliance.w / 2;
    const centerZ = appliance.z + appliance.d / 2;
    if (appliance.name === 'Холодильник' && variant.exploratory) {
      continue;
    } else if (appliance.name === 'Холодильник') {
      box(roomGroup, centerX, 0.91, centerZ, appliance.w * 0.92, 1.82, appliance.d * 0.94, material.dark);
      box(roomGroup, centerX, 1.15, centerZ + appliance.d * 0.43, appliance.w * 0.72, 0.025, 0.018, material.wall);
    } else if (appliance.renderAs === 'under-counter') {
      box(roomGroup, appliance.x + appliance.w * 0.9, 0.44, centerZ, 0.025, 0.72, appliance.d * 0.84, material.dark);
      box(roomGroup, appliance.x + appliance.w * 0.9 + 0.016, 0.81, centerZ, 0.012, 0.025, appliance.d * 0.55, material.wall);
    } else {
      const color = appliance.kind === 'worktop' ? material.wall : material.dark;
      box(roomGroup, centerX, 0.955, centerZ, appliance.w * 0.88, 0.045, appliance.d * 0.88, color);
      if (appliance.name === 'Мойка') {
        box(roomGroup, centerX, 0.97, centerZ, appliance.w * 0.5, 0.018, appliance.d * 0.48,
          new THREE.MeshStandardMaterial({ color: 0x6f9490 }));
      }
      if (appliance.name === 'Варочная панель') {
        box(roomGroup, centerX, 0.985, centerZ, appliance.w * 0.68, 0.018, appliance.d * 0.58,
          new THREE.MeshStandardMaterial({ color: 0x292d2c }));
      }
    }
  }
  const extraCounter = model.items.find(item => item.kind === 'worktop-extension');
  if (extraCounter) {
    const cx = extraCounter.x + extraCounter.w / 2, cz = extraCounter.z + extraCounter.d / 2;
    box(roomGroup, cx, 0.45, cz, extraCounter.w, 0.9, extraCounter.d, material.kitchen);
    box(roomGroup, cx, 0.94, cz, extraCounter.w + 0.04, 0.06, extraCounter.d + 0.04, material.wall);
    for (const x of [extraCounter.x + 0.45, extraCounter.x + 0.9]) {
      box(roomGroup, x, 0.45, cz, 0.014, 0.72, 0.014, new THREE.MeshStandardMaterial({ color: 0x89958d }), false);
    }
    label(roomGroup, 'ДОП. СТОЛЕШНИЦА · ЯЩИКИ', cx, 1.04, cz, '#263b39', 1.2);
  }

  const sofa = model.items.find(item => item.name === 'Диван');
  const crosswise = sofa.facing === '+z';
  const seatTop = sofa.seatHeight ?? 0.7;
  box(roomGroup, sofa.x + sofa.w / 2, seatTop / 2, sofa.z + sofa.d / 2, sofa.w, seatTop, sofa.d, material.sofa);
  if (crosswise) {
    box(roomGroup, sofa.x + sofa.w / 2, (seatTop + sofa.backHeight) / 2, sofa.z + 0.06,
      sofa.w, sofa.backHeight - seatTop, 0.12, new THREE.MeshStandardMaterial({ color: 0xc97860 }));
    if (variant.exploratory && sofa.chaise) {
      const chaise = sofa.chaise;
      box(roomGroup, chaise.x + chaise.w / 2, seatTop / 2, chaise.z + chaise.d / 2,
        chaise.w, seatTop, chaise.d, material.sofa);
      box(roomGroup, chaise.x + chaise.w / 2, seatTop + 0.025, chaise.z + chaise.d * 0.55,
        chaise.w - 0.04, 0.05, chaise.d * 0.8, new THREE.MeshStandardMaterial({ color: 0xd98972 }));
    } else for (const edge of [sofa.x + 0.06, sofa.x + sofa.w - 0.06]) {
      box(roomGroup, edge, 0.59, sofa.z + sofa.d / 2, 0.12, 0.26, sofa.d, material.sofa);
    }
    for (let index = 0; index < 3; index++) {
      box(roomGroup, sofa.x + sofa.w * (index + 0.5) / 3, seatTop + 0.025, sofa.z + sofa.d * 0.58,
        sofa.w / 3 - 0.035, 0.05, sofa.d * 0.72, new THREE.MeshStandardMaterial({ color: 0xd98972 }));
    }
  } else {
    const cushionDepth = sofa.d / 3;
    for (let index = 0; index < 3; index++) {
      const cushionZ = sofa.z + cushionDepth * (index + 0.5);
      box(roomGroup, sofa.x + sofa.w / 2, 0.78, cushionZ, sofa.w - 0.04, 0.2, cushionDepth - 0.04,
        new THREE.MeshStandardMaterial({ color: 0xd98972 }));
    }
    for (const edge of [sofa.x + 0.06, sofa.x + sofa.w - 0.06]) {
      box(roomGroup, edge, 0.72, sofa.z + sofa.d / 2, 0.12, 0.52, sofa.d, material.sofa);
    }
  }
  const tv = model.items.find(item => item.name === 'Телевизор');
  const tvPanel = model.items.find(item => item.kind === 'tv-panel');
  if (tvPanel) {
    box(roomGroup, tvPanel.x + tvPanel.w / 2, 1.35, tvPanel.z + tvPanel.d / 2,
      tvPanel.w, 2.7, tvPanel.d, material.kitchen);
  }
  const screenX = tv.facing === '-x' ? tv.x + tv.w / 2 : tvPanel ? tv.x + tv.w + 0.0275 : tv.x + tv.w / 2 + 0.04;
  const screenHeight = variant.prototype ? 0.82 : 0.68;
  if (tv.facing === '-z') {
    box(roomGroup, tv.x + tv.w / 2, 1.48, tv.z + tv.d / 2, tv.w, tv.housingHeight ?? screenHeight, tv.d,
      new THREE.MeshStandardMaterial({ color: 0x202827, roughness: 0.32 }), false);
    box(roomGroup, tv.x + tv.w / 2, 1.48, tv.z - 0.006, tv.screenWidth ?? tv.w - 0.12, tv.screenHeight ?? 0.61, 0.012,
      new THREE.MeshBasicMaterial({ color: 0x101b23 }), false);
    box(roomGroup, tv.x + tv.w / 2, 1.08, tv.z + 0.055, 0.16, 0.045, 0.12, material.dark);
    if (variant.exploratory) label(roomGroup, tv.label, tv.x + tv.w / 2, 1.98, tv.z - 0.06, '#142b34', 1.35);
  } else {
    box(roomGroup, screenX, 1.48, tv.z + tv.d / 2, 0.055, screenHeight, tv.d,
      new THREE.MeshStandardMaterial({ color: 0x202827, roughness: 0.32 }), false);
    box(roomGroup, screenX + (tv.facing === '-x' ? -0.033 : 0.033), 1.48, tv.z + tv.d / 2, 0.012, variant.prototype ? 0.78 : 0.61, tv.d - (variant.prototype ? 0.064 : 0.08),
      new THREE.MeshBasicMaterial({ color: 0x101b23 }), false);
    box(roomGroup, screenX + 0.04, 1.08, tv.z + tv.d / 2, 0.16, 0.045, 0.2, material.dark);
  }
  if (variant.prototype) label(roomGroup, '65″ · ЭКРАН 145 × 82 СМ', screenX + 0.12, 1.95, tv.z + tv.d / 2, '#142b34', 1.45);
  if (variant.exploratory) label(roomGroup, 'ДИВАН · 200 × 90 СМ', sofa.x + sofa.w / 2, 1.12, sofa.z + sofa.d / 2, '#fff', 1.2);

  const table = model.items.find(item => item.name === 'Обеденный стол');
  box(roomGroup, table.x + table.w / 2, 0.76, table.z + table.d / 2, table.w, 0.07, table.d, material.wood);
  box(roomGroup, table.x + table.w / 2, 0.38, table.z + table.d / 2, 0.09, 0.72, 0.09, new THREE.MeshStandardMaterial({ color: 0x8c715c }));
  for (const chair of model.items.filter(item => item.name.startsWith('Стул'))) {
    box(roomGroup, chair.x + chair.w / 2, 0.47, chair.z + chair.d / 2, chair.w, 0.08, chair.d, material.wood);
      const backX = chair.facing === '+x' ? chair.x + 0.035 : chair.facing === '-x' ? chair.x + chair.w - 0.035 : chair.x + chair.w / 2;
      const backZ = chair.facing === '+x' || chair.facing === '-x' ? chair.z + chair.d / 2 : chair.facing === '+z' ? chair.z + 0.035 : chair.z + chair.d - 0.035;
      box(roomGroup, backX, 0.73, backZ, chair.facing === '+x' || chair.facing === '-x' ? 0.07 : chair.w, 0.48,
      chair.facing === '+x' || chair.facing === '-x' ? chair.d : 0.07, material.wood);
    for (const dx of [0.04, chair.w - 0.04]) for (const dz of [0.04, chair.d - 0.04]) {
      box(roomGroup, chair.x + dx, 0.23, chair.z + dz, 0.035, 0.38, 0.035, material.wood);
    }
  }
  box(roomGroup, 2.6, 0.008, 2.15, 1.35, 0.016, 1.1, new THREE.MeshStandardMaterial({ color: 0xd0c8b9 }), false);
  return model;
}

function setCamera() {
  if (topMode) {
    const aspect = Math.max(0.1, sceneEl.clientWidth / Math.max(1, sceneEl.clientHeight));
    const halfH = Math.max(room.depth / 2 + 0.22, (room.width / 2 + 0.22) / aspect);
    plan.left = -halfH * aspect; plan.right = halfH * aspect;
    plan.top = halfH; plan.bottom = -halfH;
    plan.position.set(room.width / 2, 10, room.depth / 2);
    plan.up.set(0, 0, -1);
    plan.lookAt(room.width / 2, 0, room.depth / 2);
    plan.updateProjectionMatrix();
    camera = plan;
    return;
  }
  const items = getLayout(layouts[selected]).items;
  const sofa = items.find(item => item.name === 'Диван');
  const tv = items.find(item => item.name === 'Телевизор');
  if (viewMode === 'sofa') {
    const position = getSofaCameraPosition(sofa, tv);
    perspective.position.set(position.x, position.y, position.z);
  } else {
    perspective.position.set(
      layouts[selected].exploratory ? 1.25 : layouts[selected].counterAtWindow ? 1.1 : 2.12,
      1.6,
      layouts[selected].exploratory ? 2.15 : layouts[selected].counterAtWindow ? 1.05 : 2.93
    );
  }
  perspective.up.set(0, 1, 0);
  const direction = new THREE.Vector3(Math.sin(yaw), Math.tan(pitch), Math.cos(yaw)).normalize();
  perspective.lookAt(
    perspective.position.x + direction.x,
    perspective.position.y + direction.y,
    perspective.position.z + direction.z
  );
  camera = perspective;
}

function resize() {
  const { width, height } = sceneEl.getBoundingClientRect();
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  perspective.aspect = width / height;
  perspective.updateProjectionMatrix();
  setCamera();
}

function setMode(mode) {
  viewMode = mode;
  topMode = mode === 'top';
  if (mode === 'room') {
    yaw = 0;
    pitch = 0;
  } else if (mode === 'sofa') {
    const items = getLayout(layouts[selected]).items;
    const sofa = items.find(item => item.name === 'Диван');
    const tv = items.find(item => item.name === 'Телевизор');
    ({ yaw, pitch } = getSofaViewAngles(sofa, tv));
  }
  sceneEl.classList.toggle('room-mode', !topMode);
  document.querySelector('#topView').classList.toggle('active', topMode);
  document.querySelector('#roomView').classList.toggle('active', mode === 'room');
  document.querySelector('#sofaView').classList.toggle('active', mode === 'sofa');
  document.querySelector('#sceneSub').textContent = mode === 'top' ? ' · план в масштабе' : mode === 'sofa' ? ' · вид с дивана на ТВ' : ' · обзор комнаты';
  document.querySelector('#dragHint').textContent = topMode ? 'Планировка · ТВ и ось просмотра выделены' : '↔ Перетащите для вращения';
  setCamera();
}

function choose(index) {
  selected = index;
  const variant = layouts[index];
  const walkthroughLink = document.querySelector('#walkthroughLink');
  walkthroughLink.hidden = !variant.exploratory;
  document.querySelectorAll('.option').forEach((el, i) => {
    el.classList.toggle('active', i === index);
    el.setAttribute('aria-pressed', String(i === index));
  });
  const optionCode = String(variant.number).length === 1 ? `0${variant.number}` : variant.number;
  if (window.location.hash !== `#${optionCode}`) history.replaceState(null, '', `#${optionCode}`);
  document.querySelector('#projectIndex').textContent = optionCode;
  document.querySelector('#optionTitle').textContent = variant.title;
  document.querySelector('#optionNo').textContent = optionCode;
  document.querySelector('#summary').textContent = variant.description;
  const model = buildRoom(variant);
  const fmt = value => value.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const metrics = [
    ['Геометрическая площадь · 3,50 × 5,00', `${fmt(model.metrics.geometricArea)} <small>м²</small>`],
    ['Площадь по плану застройщика', `${fmt(model.metrics.area)} <small>м²</small>`],
    [variant.counterAtWindow ? 'Кухня · основная + добавка' : 'Кухонный гарнитур', `${fmt(model.metrics.kitchenLength)} м`],
    [variant.exploratory ? 'Глаза сидящего—экран' : 'Диван—экран · по модели', `${fmt(model.metrics.tvDistance)} м`]
  ];
  if (variant.counterAtWindow) metrics.push(
    ['Доп. рабочая поверхность', `${fmt(model.metrics.additionalWorktopLength)} м`],
    ['Рабочая поверхность всего', `${fmt(model.metrics.totalWorktopLength)} м`]
  );
  if (variant.exploratory) metrics.push(
    ['Диван—кухня', `${fmt(model.metrics.kitchenSofaGap)} м`],
    ['Слева от стола · стул убран / выдвинут', `${fmt(model.metrics.kitchenLeftChairClearance)} / ${fmt(model.metrics.kitchenLeftChairPulledClearance)} м`],
    ['Справа от стула до стены', `${fmt(model.metrics.rightChairWallClearance)} м`],
    ['Зазор стол—спинка дивана', `${fmt(model.metrics.tableSofaGap)} м`]
  );
  document.querySelector('#metrics').innerHTML = metrics.map(([labelText, value]) => `<div class="metric"><span>${labelText}</span><b>${value}</b></div>`).join('');
  const pros = ['Открытая прямоугольная планировка', `${variant.kitchen} кухня`, variant.prototype ? '65″ ТВ напротив дивана · ПММ 45 см' : variant.exploratory ? 'Экран напротив сидящего · стол касается спинки без зазора' : variant.floatingSofa ? 'Диван зонирует комнату' : variant.counterAtWindow ? 'Отдельная столешница с ящиками у окна' : 'Мебель оставляет ясный маршрут к лоджии'];
  const cons = variant.counterAtWindow
    ? [`Проход слева от стола до кухни: ${fmt(model.metrics.kitchenPassage)} м`, `Стол—столешница: ${fmt(model.metrics.counterAccess)} м; от стульев: ${fmt(model.metrics.counterChairClearance)} м`, 'Доступ к двери лоджии остаётся свободным; котёл сохранить доступным']
    : variant.exploratory
    ? [
      'Четыре стула: два со стороны входа и по одному с каждой стороны стола',
      `Слева: ${fmt(model.metrics.kitchenLeftChairClearance * 100)} см до кухни в убранном положении, ${fmt(model.metrics.kitchenLeftChairPulledClearance * 100)} см при выдвижении на 35 см — проход временно перекрывается`,
      `Справа от стула до стены только ${fmt(model.metrics.rightChairWallClearance * 100)} см — для полного выдвижения стула места недостаточно`,
      'Мойка и варочная панель — концептуальные; перенос коммуникаций не проверен',
      'Котёл и трубы сохранены в исходной зоне; вентиляцию и сервисный доступ проверить по документации изготовителя',
      'Открытая дверь лоджии перекрывает часть холодильника; доступ к фасадам — при закрытой двери'
    ]
    : ['Размеры мебели и проходов сверить обмером', 'Возможный конструктивный выступ не проверен и в геометрию не включён', 'Котёл сохранять доступным; фасад согласовать с инструкцией'];
  document.querySelector('#pros').innerHTML = pros.map(text => `<li>${text}</li>`).join('');
  document.querySelector('#cons').innerHTML = cons.map(text => `<li>${text}</li>`).join('');
  renderArchitecturalPlan(model);
  if (viewMode === 'sofa') setMode('sofa');
  else setCamera();
}

function renderArchitecturalPlan(model) {
  const root = document.querySelector('#architecturalPlan');
  const tv = model.items.find(item => item.kind === 'tv');
  const sofa = model.items.find(item => item.name === 'Диван');
  const table = model.items.find(item => item.name === 'Обеденный стол');
  const screenX = 65 + (tv.x + tv.w / 2) * 100;
  const screenY = 45 + (tv.z + tv.d / 2) * 100;
  const sofaX = 65 + (sofa.x + sofa.w / 2) * 100;
  const sofaY = 45 + (sofa.z + sofa.d / 2) * 100;
  const calloutX = screenX > 220 ? 285 : Math.min(195, screenX + 55);
  const tableX = 65 + (table.x + table.w / 2) * 100;
  const tableY = 45 + (table.z + table.d / 2) * 100;
  const balconyX = 65 + room.balcony.x * 100;
  const balconyWidth = room.balcony.width * 100;
  const balconyY = 45 + room.depth * 100;
  const axisLabelX = Math.min((screenX + sofaX) / 2, sofaX - 80);
  const axisLabelY = (screenY + sofaY) / 2 - 18;
  const tvCallout = layouts[selected].exploratory
    ? `<path d="M${screenX} ${screenY - 5} L${screenX} 490" fill="none" stroke="#142b34" stroke-width="2"/><rect x="${screenX - 40}" y="476" width="80" height="27" rx="5" fill="#152830"/><text x="${screenX}" y="494" class="tv-callout">ТВ · 55″</text>`
    : `<path d="M${calloutX - 25} 81 L${screenX} ${screenY - 5}" fill="none" stroke="#142b34" stroke-width="2"/><rect x="${calloutX - 40}" y="54" width="80" height="29" rx="5" fill="#152830"/><text x="${calloutX}" y="73" class="tv-callout">ТВ · ЭКРАН</text>`;
  const blocks = model.items.filter(item => item.kind !== 'boiler' && item.kind !== 'screen' && item.kind !== 'kitchen-run'
    && !(layouts[selected].exploratory && item.name === 'Холодильник'))
    .sort((a, b) => Number(a.kind === 'tv') - Number(b.kind === 'tv')).map(item => {
    const fill = item.kind === 'kitchen' || item.kind === 'kitchen-base' || item.kind === 'worktop-extension' ? '#087f83' : item.kind === 'worktop' ? '#f0d7b4'
      : item.kind === 'chair' ? '#a96036'
      : item.kind === 'tv' ? '#101b23' : item.kind === 'tv-panel' ? '#087f83'
        : item.kind === 'appliance' ? '#263b39' : item.name === 'Диван' ? '#c65f43' : '#b97a4e';
    const rx = item.kind === 'furniture' || item.kind === 'chair' ? 5 : 2;
    const extra = item.name === 'Диван'
      ? item.facing === '+z'
        ? `<line x1="${item.x * 100 + 6}" y1="${item.z * 100 + 6}" x2="${(item.x + item.w) * 100 - 6}" y2="${item.z * 100 + 6}" stroke="#8c3d2c" stroke-width="5"/>${item.chaise ? `<rect x="${item.chaise.x * 100}" y="${item.chaise.z * 100}" width="${item.chaise.w * 100}" height="${item.chaise.d * 100}" rx="5" fill="#c65f43" stroke="#34453c" stroke-width="2"/>` : ''}`
        : `<line x1="${item.x * 100 + 12}" y1="${item.z * 100 + 16}" x2="${item.x * 100 + 12}" y2="${(item.z + item.d) * 100 - 16}" stroke="#8c3d2c" stroke-width="3"/>`
        : item.kind === 'chair' ? item.facing === '+x'
          ? `<line x1="${item.x * 100 + 5}" y1="${item.z * 100 + 5}" x2="${item.x * 100 + 5}" y2="${(item.z + item.d) * 100 - 5}" stroke="#713e27" stroke-width="3"/>`
          : item.kind === 'chair' && item.facing === '-x'
            ? `<line x1="${(item.x + item.w) * 100 - 5}" y1="${item.z * 100 + 5}" x2="${(item.x + item.w) * 100 - 5}" y2="${(item.z + item.d) * 100 - 5}" stroke="#713e27" stroke-width="3"/>`
          : `<line x1="${item.x * 100 + 5}" y1="${(item.facing === '+z' ? item.z + 0.035 : item.z + item.d - 0.035) * 100}" x2="${(item.x + item.w) * 100 - 5}" y2="${(item.facing === '+z' ? item.z + 0.035 : item.z + item.d - 0.035) * 100}" stroke="#713e27" stroke-width="3"/>`
          : item.kind === 'kitchen' || item.kind === 'kitchen-wing' ? `<line x1="${(item.x + item.w / 2) * 100}" y1="${item.z * 100 + 7}" x2="${(item.x + item.w / 2) * 100}" y2="${(item.z + item.d) * 100 - 7}" stroke="#d4f1e8" stroke-width="1.5"/>`
        : item.kind === 'appliance' && item.name === 'Холодильник'
          ? `<line x1="${(item.x + item.w / 2) * 100}" y1="${item.z * 100 + 6}" x2="${(item.x + item.w / 2) * 100}" y2="${(item.z + item.d) * 100 - 6}" stroke="#b7c8c0" stroke-width="1"/><line x1="${item.x * 100 + 4}" y1="${(item.z + item.d * .62) * 100}" x2="${(item.x + item.w) * 100 - 4}" y2="${(item.z + item.d * .62) * 100}" stroke="#b7c8c0" stroke-width="1"/>`
          : item.name === 'Мойка'
            ? `<ellipse cx="${(item.x + item.w / 2) * 100}" cy="${(item.z + item.d / 2) * 100}" rx="${item.w * 28}" ry="${item.d * 28}" fill="none" stroke="#c3d9d4" stroke-width="2"/>`
            : item.name === 'Варочная панель'
              ? `<circle cx="${(item.x + item.w * .35) * 100}" cy="${(item.z + item.d / 2) * 100}" r="6" fill="none" stroke="#d9e3de" stroke-width="2"/><circle cx="${(item.x + item.w * .68) * 100}" cy="${(item.z + item.d / 2) * 100}" r="6" fill="none" stroke="#d9e3de" stroke-width="2"/>`
              : '';
    const blockFill = item.kind === 'media-storage' ? '#9b775e' : fill;
    return `<rect x="${item.x * 100}" y="${item.z * 100}" width="${item.w * 100}" height="${item.d * 100}" rx="${rx}" fill="${blockFill}" stroke="#34453c" stroke-width="2"/>${extra}${item.kind === 'media-storage' ? `<text x="${(item.x + item.w / 2) * 100}" y="${(item.z + item.d / 2) * 100}" class="plan-label" text-anchor="middle" fill="#fff">МЕДИА</text>` : item.kind === 'worktop-extension' ? `<text x="${(item.x + item.w / 2) * 100}" y="${(item.z + item.d / 2) * 100}" class="plan-small" text-anchor="middle" fill="#fff">РАБОЧАЯ ЗОНА · 135 × 60</text>` : ''}`;
  }).join('');
  const entranceStart = 65 + room.entrance.x * 100;
  const entranceEnd = entranceStart + room.entrance.width * 100;
  const balconyStart = 65 + room.balcony.x * 100;
  const balconyEnd = balconyStart + room.balcony.width * 100;
  const wallPath = `<path d="M65 45 H${entranceStart} M${entranceEnd} 45 H415 V545 H${balconyEnd} M${balconyStart} 545 H65 V45" fill="none" stroke="#263b39" stroke-width="9" stroke-linecap="square"/>`;
  const boiler = model.items.find(item => item.kind === 'boiler');
  const boilerMarkup = layouts[selected].exploratory ? '' : `<rect x="${boiler.x * 100}" y="${boiler.z * 100}" width="${boiler.w * 100}" height="${boiler.d * 100}" rx="3" fill="#f3eee6" stroke="#a86449" stroke-width="2"/><path d="M${boiler.x * 100 + 7} ${boiler.z * 100 + 8}h${boiler.w * 100 - 14}v${boiler.d * 100 - 16}h-${boiler.w * 100 - 14}" fill="none" stroke="#a86449" stroke-width="1"/><text x="68" y="${boiler.z * 100 + 28}" class="plan-small">КОТЁЛ</text>`;
  const tallUnitMarkup = (model.tallUnits ?? []).map(unit => {
    const x = unit.x * 100, y = unit.z * 100, width = unit.w * 100, depth = unit.d * 100;
    const labelText = unit.appliance === 'Холодильник' ? 'ХОЛОД.' : 'КОТЁЛ';
    const segments = unit.appliance === 'Холодильник'
      ? `<path d="M${x + 5} ${y + 16}h${width - 10} M${x + 5} ${y + 48}h${width - 10}" stroke="#c3bfb6" stroke-width="1"/>`
      : `<path d="M${x + 10} ${y + 10}h${width - 20} M${x + 10} ${y + 14}h${width - 20} M${x + 10} ${y + 18}h${width - 20} M${x + 8} ${y + 39}h${width - 16}" stroke="#a9a69d" stroke-width="1"/>`;
    const fullTitle = unit.appliance === 'Холодильник' ? 'Холодильник с антресолью' : 'Пенал с котлом';
    return `<g><title>${fullTitle}</title><rect x="${x}" y="${y}" width="${width}" height="${depth}" rx="2" fill="#f5f1e9" stroke="#777b72" stroke-width="1.5"/>${segments}<text x="${x + width / 2}" y="${y + depth / 2 + 3}" class="plan-small" text-anchor="middle" fill="#263b39">${labelText}</text></g>`;
  }).join('');
  const applianceLabels = model.items.filter(item => (item.kind === 'appliance' || item.kind === 'worktop')
    && !(layouts[selected].exploratory && item.name === 'Холодильник')).map(item => {
    const y = 45 + (item.z + item.d / 2) * 100;
    const text = layouts[selected].exploratory
      ? ({ 'Варочная панель': 'ПАНЕЛЬ', 'Мойка': 'МОЙКА', 'Рабочая поверхность': 'ПОДГОТОВКА' }[item.name] ?? item.name.toUpperCase())
      : item.name === 'Холодильник' && layouts[selected].prototype ? 'ХОЛОДИЛЬНИК · 65 СМ'
        : item.name === 'Посудомоечная машина 45 см' ? 'ПММ · 45 СМ' : item.name.toUpperCase();
    const labelWidth = layouts[selected].exploratory ? 78 : 112;
    return `<rect x="132" y="${y - 10}" width="${labelWidth}" height="19" rx="3" fill="#263b39"/><text x="138" y="${y + 3}" class="appliance-label">${text}</text>`;
  }).join('');
   const screenCallout = layouts[selected].exploratory
      ? `<rect x="255" y="505" width="154" height="31" rx="4" fill="#fbfaf7" stroke="#34453c"/><text x="332" y="518" class="plan-small" text-anchor="middle">55″ · ТВ 123 × 70 СМ</text><text x="332" y="530" class="plan-small" text-anchor="middle">${Math.round(model.metrics.tvWallClearance * 100)} СМ ДО ПРАВОЙ СТЕНЫ</text>`
     : layouts[selected].prototype ? `<rect x="73" y="185" width="166" height="38" rx="4" fill="#fbfaf7" stroke="#d7d4cb"/><text x="80" y="200" class="plan-small">65″ · ТВ 145 × 82 см</text><text x="80" y="215" class="plan-small">ДИВАН 145 × 84 см</text><text x="72" y="438" class="plan-small">КУХНЯ 275 см</text>` : '';
  root.innerHTML = `<svg viewBox="0 -60 500 710" role="img" aria-labelledby="planTitle planDesc">
    <title id="planTitle">План кухни-гостиной, вариант ${layouts[selected].number}</title>
    <desc id="planDesc">Прямоугольная комната 3,50 на 5,00 метра; вход сверху, лоджия снизу.</desc>
    <defs><pattern id="floorGrid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" fill="none" stroke="#e8e4da" stroke-width="0.7"/></pattern><marker id="viewArrow" markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto"><path d="M0 0L7 3.5L0 7Z" fill="#1b3640"/></marker></defs>
    <rect x="65" y="45" width="350" height="500" fill="#eee9dc"/><rect x="65" y="45" width="350" height="500" fill="url(#floorGrid)"/>
    ${wallPath}
    <path d="M${entranceStart} 45 v-90 M${entranceStart} -45 A90 90 0 0 1 ${entranceEnd} 45" fill="none" stroke="#708276" stroke-width="2"/>
    <path d="M${balconyX} ${balconyY} v-${balconyWidth} M${balconyX} ${balconyY - balconyWidth} a${balconyWidth} ${balconyWidth} 0 0 1 ${balconyWidth} ${balconyWidth}" fill="none" stroke="#708276" stroke-width="2"/>
    <rect x="220" y="548" width="60" height="8" fill="#a9d0d5"/><path d="M250 548V556" stroke="#fff" stroke-width="2"/>
    <g transform="translate(65 45)">${blocks}${tallUnitMarkup}</g>
    ${applianceLabels}
    <g transform="translate(65 45)">${boilerMarkup}</g>
    <line x1="${screenX}" y1="${screenY}" x2="${sofaX}" y2="${sofaY}" stroke="#1b3640" stroke-width="2" stroke-dasharray="6 5" marker-end="url(#viewArrow)"/>
    ${tvCallout}
    <text x="${axisLabelX}" y="${axisLabelY}" class="plan-small" text-anchor="middle">ось просмотра</text>
    <text x="${sofaX}" y="${sofaY + 4}" class="plan-label" text-anchor="middle">ДИВАН</text>
    ${screenCallout}
    <text x="${tableX}" y="${tableY + 4}" class="plan-label" text-anchor="middle">СТОЛ · ${model.items.filter(item => item.kind === 'chair').length} МЕСТА</text>
    <rect x="${entranceStart + 5}" y="86" width="80" height="18" rx="3" fill="#fbfaf6" stroke="#34453c"/>
    <text x="${entranceStart + 45}" y="98" class="plan-small" text-anchor="middle">ВХОД · 90 см</text>
    <text x="244" y="585" class="plan-small">ЛОДЖИЯ</text>
    <path d="M65 27H415 M65 23v8 M415 23v8" stroke="#34453c" stroke-width="1.5"/>
    <text x="240" y="20" class="dimension">350 см</text>
    <path d="M454 45V545 M450 45h8 M450 545h8" stroke="#34453c" stroke-width="1.5"/>
    <text x="474" y="300" class="dimension" transform="rotate(90 474 300)">500 см</text>
    <text x="65" y="610" class="plan-small">Геометрия 17,50 м² · по плану 17,35 м²</text>
    <text x="65" y="626" class="plan-small">Без учёта непроверенного выступа · требуется обмер</text>
  </svg>`;
}

layouts.forEach((variant, index) => {
  const button = document.createElement('button');
  button.className = 'option';
  button.setAttribute('aria-label', `Вариант ${variant.number}: ${variant.title}`);
  const code = String(variant.number).length === 1 ? `0${variant.number}` : variant.number;
  button.innerHTML = `<span class="option-count">${code}</span><span class="option-main">${variant.title}</span><span class="option-area">${variant.area.toLocaleString('ru-RU')} м²</span><span class="option-arrow">↗</span>`;
  button.addEventListener('click', () => choose(index));
  document.querySelector('#options').appendChild(button);
});
document.querySelector('#topView').addEventListener('click', () => setMode('top'));
document.querySelector('#roomView').addEventListener('click', () => setMode('room'));
document.querySelector('#sofaView').addEventListener('click', () => setMode('sofa'));
document.querySelector('#reset').addEventListener('click', () => { yaw = 0; pitch = 0; setMode('top'); });
renderer.domElement.addEventListener('pointerdown', event => {
  if (!topMode) {
    dragging = true; pointer = [event.clientX, event.clientY];
    renderer.domElement.setPointerCapture(event.pointerId);
  }
});
renderer.domElement.addEventListener('pointermove', event => {
  if (!dragging || !pointer) return;
  yaw -= (event.clientX - pointer[0]) * 0.008;
  pitch = THREE.MathUtils.clamp(pitch + (event.clientY - pointer[1]) * 0.006, -0.45, 0.45);
  pointer = [event.clientX, event.clientY];
  setCamera();
});
renderer.domElement.addEventListener('pointerup', () => { dragging = false; pointer = null; });
new ResizeObserver(resize).observe(sceneEl);
const initialHash = window.location.hash.match(/^#0?(\d+)$/)?.[1];
const legacyHash = { '6': '3', '7': '4' };
const resolvedHash = legacyHash[initialHash] ?? initialHash;
const initialIndex = resolvedHash === undefined ? 0 : layouts.findIndex(layout => String(layout.number) === resolvedHash);
choose(initialIndex >= 0 ? initialIndex : 0);
resize();
renderer.setAnimationLoop(() => renderer.render(scene, camera));
