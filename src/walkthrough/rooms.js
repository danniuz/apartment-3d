import * as THREE from 'three';
import { getRoomLabel } from './apartment-layout.js';
import { createGeometryFactories } from './materials.js';

/**
 * Detailed furniture for the six rooms outside the existing kitchen builder.
 * All coordinates are apartment world metres (x grows right, z grows down).
 * Solid footprints are registered from transformed mesh bounds; soft goods,
 * rugs and contact shadows never become movement obstacles.
 */
export function buildRooms({ scene, apartment, materials, addObstacle, addContactShadow }) {
  const roomObjects = new Map();
  for (const id of Object.keys(apartment.rooms)) {
    if (!getRoomLabel(id)) throw new Error(`Missing apartment room label: ${id}`);
  }

  const silver = new THREE.MeshStandardMaterial({ color: '#b8c2c3', metalness: .78, roughness: .19 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#c4ccce', metalness: .68, roughness: .16 });
  const mirrorSurface = new THREE.MeshStandardMaterial({ color: '#dce2e1', metalness: .24, roughness: .14 });
  const ceramic = new THREE.MeshStandardMaterial({ color: '#f0eee8', roughness: .2, metalness: .015 });
  const water = new THREE.MeshStandardMaterial({ color: '#d8e6e5', roughness: .2, metalness: .08 });
  const glow = new THREE.MeshStandardMaterial({
    color: '#fff0d3', emissive: '#dcae6c', emissiveIntensity: .58, roughness: .34
  });

  function makeRoom(roomId) {
    const root = new THREE.Group();
    root.name = `room-furniture-${roomId}`;
    root.userData.roomIds = [roomId];
    scene.add(root);
    roomObjects.set(roomId, [root]);
    return root;
  }
  function makeItem(root, roomId, name) {
    const group = new THREE.Group();
    group.name = name;
    group.userData.roomIds = [roomId];
    group.userData.ownerRoomId = roomId;
    root.add(group);
    return { group, ...createGeometryFactories({ scene, group, materials, addObstacle, owner: roomId }) };
  }
  function box(api, name, x, y, z, w, h, d, mat, kind = 'other', radius = 0) {
    return api.box(name, x, y, z, w, h, d, mat, kind, radius);
  }
  function shadow(api, id, x, z, w, d, opacity = .42) {
    const contact = addContactShadow({ group: api.group, id, x, z, width: w, depth: d, opacity });
    if (id.includes('bed-contact')) contact.position.y = .035;
    return contact;
  }
  function mesh(api, id, geometry, material, position, kind = 'other') {
    const object = new THREE.Mesh(geometry, material);
    object.name = id;
    object.position.set(...position);
    object.castShadow = true;
    object.receiveShadow = true;
    api.group.add(object);
    if (kind !== 'other') {
      object.updateWorldMatrix(true, true);
      const bounds = new THREE.Box3().setFromObject(object, true);
      addObstacle({
        id: `${api.group.userData.ownerRoomId}:${id}`, owner: api.group.userData.ownerRoomId, kind,
        minX: bounds.min.x, maxX: bounds.max.x, minY: bounds.min.y, maxY: bounds.max.y,
        minZ: bounds.min.z, maxZ: bounds.max.z
      });
    }
    return object;
  }
  function between(api, id, a, b, radius, material) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const delta = end.clone().sub(start);
    const object = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 12), material);
    object.name = id;
    object.position.copy(start.add(end).multiplyScalar(.5));
    object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    object.castShadow = true;
    api.group.add(object);
    return object;
  }
  function cabinet(api, id, x, z, width, depth, height, material = materials.oak, front = 'south') {
    box(api, `${id}-carcass`, x, height / 2, z, width, height, depth, material, 'furniture', .025);
    const alongX = front === 'east' || front === 'west';
    const outward = front === 'south' || front === 'east' ? 1 : -1;
    const face = alongX ? x + outward * width / 2 : z + outward * depth / 2;
    box(api, `${id}-toe-reveal`, alongX ? face : x, .065, alongX ? z : face,
      alongX ? .035 : width - .06, .12, alongX ? depth - .06 : .035, materials.charcoal);
    box(api, `${id}-top`, x, height + .022, z, width + .02, .044, depth + .02, materials.ivory, 'other', .014);
    const panelSpan = alongX ? depth : width;
    const count = Math.max(1, Math.round(panelSpan / .48));
    for (let i = 0; i < count; i++) {
      const panelWidth = panelSpan / count - .012;
      const along = -panelSpan / 2 + panelSpan * (i + .5) / count;
      const panelX = alongX ? face + outward * .012 : x + along;
      const panelZ = alongX ? z + along : face + outward * .012;
      box(api, `${id}-door-${i + 1}`, panelX, height * .52, panelZ,
        alongX ? .02 : panelWidth, height * .82, alongX ? panelWidth : .02, material, 'other', .01);
      box(api, `${id}-pull-${i + 1}`,
        alongX ? face + outward * .031 : x + along + panelWidth * .28,
        height * .52,
        alongX ? z + along + panelWidth * .28 : face + outward * .031,
        alongX ? .018 : .012, .075, alongX ? .012 : .018, materials.brass, 'other', .006);
    }
  }
  function rug(api, id, x, z, width, depth) {
    box(api, `${id}-body`, x, .017, z, width, .022, depth, materials.textile, 'other', .055);
    box(api, `${id}-woven-inset`, x, .029, z, width - .09, .005, depth - .09, materials.ivory);
    for (let i = 0; i < 13; i++) {
      const offset = (i / 12 - .5) * (depth - .16);
      box(api, `${id}-weft-${i + 1}`, x, .032, z + offset, width - .14, .002, .003, materials.ivory);
    }
    for (let i = 0; i < 17; i++) {
      const offset = (i / 16 - .5) * (width - .16);
      box(api, `${id}-warp-${i + 1}`, x + offset, .033, z, .003, .002, depth - .14, materials.textile);
    }
  }
  const clothMaterials = new Map();
  function loftSurface(centerX, centerZ, baseY, width, depth, height, round) {
    return (worldX, worldZ) => {
      const nx = Math.abs((worldX - centerX) / (width / 2));
      const nz = Math.abs((worldZ - centerZ) / (depth / 2));
      const radius = Math.min(1, (nx ** (2 / round) + nz ** (2 / round)) ** (round / 2));
      return baseY + .012 * radius + height * Math.max(0, 1 - radius * radius) ** .7;
    };
  }
  function softCloth(api, id, x, y, z, width, depth, height, material, options = {}) {
    const segments = 64, rings = 10, positions = [], uvs = [], indices = [];
    const wave = options.wave ?? .012, round = options.round ?? .72;
    const boundary = [];
    for (let i = 0; i < segments; i++) {
      const angle = i / segments * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle);
      boundary.push([Math.sign(c) * Math.abs(c) ** round, Math.sign(s) * Math.abs(s) ** round]);
    }
    const point = (r, i, upper) => {
      const [px, pz] = boundary[i % segments], ripple = Math.sin(i / segments * Math.PI * 16) * Math.sin(Math.PI * r) * wave;
      const radial = Math.max(0, 1 - r * r) ** .7;
      const worldX = x + px * r * width / 2, worldZ = z + pz * r * depth / 2;
      const surfaceY = (options.surface ? options.surface(worldX, worldZ) : y) + (upper ? .012 * r : 0);
      const underside = options.surface ? .002 * radial : -height * .14 * radial;
      return [worldX, surfaceY + ripple + (upper ? height * radial : underside), worldZ];
    };
    // Radial top and bottom close to single center vertices, avoiding collapsed grid edges.
    const centerSurface = options.surface ? options.surface(x, z) : y;
    positions.push(x, centerSurface + height, z);
    for (let side = 0; side < 2; side++) {
      const upper = side === 0;
      if (!upper) positions.push(x, centerSurface + (options.surface ? .002 : -height * .14), z);
      for (let ring = 1; ring <= rings; ring++) for (let i = 0; i < segments; i++) {
        const [px, py, pz] = point(ring / rings, i, upper);
        positions.push(px, py, pz);
      }
      const center = upper ? 0 : 1 + rings * segments, firstRing = center + 1;
      if (upper) for (let i = 0; i < segments; i++) indices.push(0, firstRing + (i + 1) % segments, firstRing + i);
      for (let ring = 0; ring < rings - 1; ring++) for (let i = 0; i < segments; i++) {
        const a = firstRing + ring * segments + i, b = firstRing + ring * segments + (i + 1) % segments;
        const c = b + segments, d = a + segments;
        if (upper) indices.push(a, b, d, b, c, d);
        else indices.push(a, d, b, b, d, c);
      }
      if (!upper) for (let i = 0; i < segments; i++) {
        indices.push(center, firstRing + i, firstRing + (i + 1) % segments);
      }
    }
    const topStart = 1, bottomStart = 2 + rings * segments;
    const sideStart = positions.length / 3;
    for (const [px, pz] of boundary) {
      const midX = x + px * width * .506, midZ = z + pz * depth * .506;
      const surfaceY = options.surface ? options.surface(midX, midZ) : y;
      positions.push(midX, surfaceY + .006, midZ);
    }
    for (let i = 0; i < segments; i++) {
      const n = (i + 1) % segments;
      const topA = topStart + (rings - 1) * segments + i, topB = topStart + (rings - 1) * segments + n;
      const midA = sideStart + i, midB = sideStart + n;
      const bottomA = bottomStart + (rings - 1) * segments + i, bottomB = bottomStart + (rings - 1) * segments + n;
      indices.push(topA, topB, midA, topB, midB, midA);
      indices.push(midA, midB, bottomA, midB, bottomB, bottomA);
    }
    for (let i = 0; i < positions.length; i += 3) uvs.push(positions[i] / width, positions[i + 2] / depth);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    if (!clothMaterials.has(material)) {
      const fabric = material.clone(); fabric.side = THREE.DoubleSide;
      fabric.roughness = Math.max(fabric.roughness ?? .8, .72);
      clothMaterials.set(material, fabric);
    }
    const fabric = clothMaterials.get(material);
    mesh(api, id, geometry, fabric, [0, 0, 0]);
    const points = boundary.map(([px, pz]) => {
      const seamX = x + px * width * .503, seamZ = z + pz * depth * .503;
      const surfaceY = options.surface ? options.surface(seamX, seamZ) : y;
      return new THREE.Vector3(seamX, surfaceY + .006, seamZ);
    });
    const seam = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), segments, .0035, 5, true), materials.ivory);
    seam.name = `${id}-fine-piped-edge`; seam.castShadow = false; api.group.add(seam);
  }
  function ellipsePoint(rx, rz, angle, scale = 1) {
    const c = Math.cos(angle), s = Math.sin(angle), exponent = .74;
    return [rx * scale * Math.sign(c) * Math.abs(c) ** exponent,
      rz * scale * Math.sign(s) * Math.abs(s) ** exponent];
  }
  /** Open ceramic vessel with formed exterior, thick rolled rim, sloping well and open drain. */
  function vessel(api, id, x, z, width, depth, bottomY, topY, material = ceramic, kind = 'fixture') {
    const segments = 48;
    const rings = [
      { y: bottomY, rx: width * .38, rz: depth * .38 },
      { y: topY - .025, rx: width / 2, rz: depth / 2 },
      { y: topY, rx: width * .49, rz: depth * .49 },
      { y: topY, rx: width * .40, rz: depth * .40 },
      { y: bottomY + .20, rx: width * .29, rz: depth * .29 },
      { y: bottomY + .11, rx: width * .19, rz: depth * .19 },
      { y: bottomY + .11, rx: .019, rz: .019 }
    ];
    const positions = [], indices = [];
    for (const ring of rings) for (let i = 0; i < segments; i++) {
      const [px, pz] = ellipsePoint(ring.rx, ring.rz, i / segments * Math.PI * 2);
      positions.push(x + px, ring.y, z + pz);
    }
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < segments; i++) {
      const a = r * segments + i, b = r * segments + (i + 1) % segments;
      const c = (r + 1) * segments + (i + 1) % segments, d = (r + 1) * segments + i;
      indices.push(a, d, b, b, d, c);
    }
    // Close the underside with an annular ceramic base, retaining the 19 mm
    // drain aperture instead of a bowl-sized open hole.
    const baseStart = positions.length / 3;
    for (const [rx, rz] of [[width * .38, depth * .38], [.019, .019]]) {
      for (let i = 0; i < segments; i++) {
        const [px, pz] = ellipsePoint(rx, rz, i / segments * Math.PI * 2);
        positions.push(x + px, bottomY, z + pz);
      }
    }
    for (let i = 0; i < segments; i++) {
      const n = (i + 1) % segments, outer = baseStart + i, nextOuter = baseStart + n;
      const inner = baseStart + segments + i, nextInner = baseStart + segments + n;
      indices.push(outer, nextOuter, inner, nextOuter, nextInner, inner);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    mesh(api, `${id}-sculpted-open-shell`, geometry, material, [0, 0, 0], kind);
    const drain = new THREE.Mesh(new THREE.TorusGeometry(.019, .003, 8, 24), materials.charcoal);
    drain.name = `${id}-drain-ring`;
    drain.rotation.x = Math.PI / 2;
    drain.position.set(x, bottomY + .112, z);
    api.group.add(drain);
  }
  function annulus(api, id, x, y, z, outerX, outerZ, innerX, innerZ, thickness, material) {
    const segments = 48, positions = [], indices = [];
    const loops = [
      [outerX / 2, outerZ / 2, y], [innerX / 2, innerZ / 2, y],
      [outerX / 2, outerZ / 2, y - thickness], [innerX / 2, innerZ / 2, y - thickness]
    ];
    for (const [rx, rz, level] of loops) for (let i = 0; i < segments; i++) {
      const [px, pz] = ellipsePoint(rx, rz, i / segments * Math.PI * 2);
      positions.push(x + px, level, z + pz);
    }
    for (let i = 0; i < segments; i++) {
      const n = (i + 1) % segments;
      // Top (up), outer wall (out), inner wall (into aperture), underside (down).
      indices.push(i, segments + n, n, i, segments + i, segments + n);
      indices.push(i, n, 2 * segments + i, n, 2 * segments + n, 2 * segments + i);
      indices.push(segments + i, 3 * segments + i, segments + n,
        segments + n, 3 * segments + i, 3 * segments + n);
      indices.push(2 * segments + i, 2 * segments + n, 3 * segments + n,
        2 * segments + i, 3 * segments + n, 3 * segments + i);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return mesh(api, id, geometry, material, [0, 0, 0]);
  }
  function faucet(api, id, x, y, z, face = 'south', metal = chrome) {
    const inward = face === 'south' ? 1 : -1;
    api.cylinder(`${id}-escutcheon`, x, y + .018, z, .035, .036, metal);
    between(api, `${id}-riser`, [x, y + .03, z], [x, y + .22, z], .012, metal);
    between(api, `${id}-swing-spout`, [x, y + .22, z], [x, y + .22, z + inward * .14], .012, metal);
    between(api, `${id}-aerator`, [x, y + .22, z + inward * .14], [x, y + .14, z + inward * .14], .012, metal);
    between(api, `${id}-single-lever`, [x, y + .14, z], [x + .07, y + .19, z], .009, metal);
  }
  function mirror(api, id, x, y, z, width, height, facing = 'south') {
    // Metallic silver back and reflective face: never opaque wall colour or tinted see-through glass.
    const towardRoom = facing === 'south' ? -1 : facing === 'north' ? 1 : facing === 'east' ? -1 : 1;
    const alongX = facing === 'south' || facing === 'north';
    const frameMaterial = chrome;
    box(api, `${id}-metallic-silver-frame`, x, y, z, alongX ? width + .045 : .045, height + .045,
      alongX ? .035 : width + .045, frameMaterial, 'other', .014);
    box(api, `${id}-opaque-silver-mirror`, x, y,
      z + (alongX ? towardRoom * .021 : 0), alongX ? width : .018, height, alongX ? .018 : width,
      mirrorSurface);
  }
  function wallLamp(api, id, x, y, z, alongX = true, orientation = 'vertical') {
    box(api, `${id}-mounting-plate`, x, y, z, alongX ? .30 : .045, .045, alongX ? .045 : .30, materials.brass, 'other', .02);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(.025, .045, .30, 20, 1, true), materials.ivory);
    shade.name = `${id}-opal-shade`;
    shade.position.set(x, y + (orientation === 'horizontal' ? 0 : -.12), z);
    if (orientation === 'horizontal') shade.rotation.z = Math.PI / 2;
    api.group.add(shade);
    const source = api.cylinder(`${id}-warm-light-source`, x, y + (orientation === 'horizontal' ? 0 : -.12),
      z, .022, .14, glow);
    if (orientation === 'horizontal') source.rotation.z = Math.PI / 2;
  }
  function tableLamp(api, id, x, y, z, scale = 1) {
    api.cylinder(`${id}-weighted-base`, x, y + .018 * scale, z, .078 * scale, .036 * scale, materials.brass);
    api.cylinder(`${id}-stem`, x, y + .16 * scale, z, .012 * scale, .25 * scale, materials.charcoal);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(.12 * scale, .17 * scale, .17 * scale, 24, 1, true), materials.ivory);
    shade.name = `${id}-pleated-shade`;
    shade.position.set(x, y + .35 * scale, z);
    api.group.add(shade);
    api.cylinder(`${id}-bulb`, x, y + .29 * scale, z, .042 * scale, .045 * scale, glow);
  }
  function curtainPanel(api, id, x1, x2, y, z, height, material, phase = 0) {
    const columns = 48, rows = 12, positions = [], uvs = [], indices = [];
    for (let row = 0; row <= rows; row++) for (let col = 0; col <= columns; col++) {
      const u = col / columns, v = row / rows, x = x1 + (x2 - x1) * u;
      const wave = Math.sin(u * Math.PI * 12 + phase) * .026;
      positions.push(x, y + v * height, z + wave);
      uvs.push(u * 3, v);
    }
    for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
      const a = row * (columns + 1) + col, b = a + 1, c = b + columns + 1, d = a + columns + 1;
      indices.push(a, d, b, b, d, c);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const fabric = material.clone();
    fabric.side = THREE.DoubleSide;
    fabric.transparent = true;
    fabric.opacity = material === materials.glass ? .27 : .82;
    fabric.depthWrite = false;
    const curtain = mesh(api, id, geometry, fabric, [0, 0, 0]);
    curtain.castShadow = false;
  }
  function curtainSet(api, id, x1, x2, y, z, height) {
    const rodY = y + height + .035, outerWidth = .12;
    box(api, `${id}-oak-brass-rod`, (x1 + x2) / 2, rodY, z,
      x2 - x1 + outerWidth * 2, .018, .018, materials.brass);
    // Wall plates and short returns carry the extended rod into the wall.
    for (const [side, x] of [['left', x1 - outerWidth], ['right', x2 + outerWidth]]) {
      box(api, `${id}-${side}-rod-wall-plate`, x, rodY, z + .045, .045, .075, .035, materials.brass, 'other', .012);
      between(api, `${id}-${side}-rod-support`, [x, rodY, z + .027], [x, rodY, z], .012, materials.brass);
    }
    // Full-height outer panels stack outside each glazing span; the sheer only
    // covers the clear upper window, above the radiator/sill line.
    for (let i = 0; i < 9; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.016, .003, 5, 10), materials.brass);
      ring.name = `${id}-rod-ring-${i + 1}`;
      ring.position.set(x1 - outerWidth + (x2 - x1 + outerWidth * 2) * i / 8, rodY, z);
      ring.rotation.y = Math.PI / 2;
      api.group.add(ring);
    }
    curtainPanel(api, `${id}-left-drape-outside-frame`, x1 - outerWidth, x1,
      y, z - .035, height, materials.textile, .2);
    curtainPanel(api, `${id}-right-drape-outside-frame`, x2, x2 + outerWidth,
      y, z - .035, height, materials.textile, 1.1);
    curtainPanel(api, `${id}-upper-translucent-sheer`, x1, x2,
      1.10, z - .045, 1.39, materials.glass, .65);
  }
  function planterLeaves(api, id, x, z) {
    box(api, `${id}-ceramic-planter`, x, .19, z, .36, .36, .38, materials.ivory, 'fixture', .055);
    box(api, `${id}-dark-potting-medium`, x, .375, z, .29, .025, .30, materials.charcoal);
    const leafMaterial = materials.sage;
    for (let i = 0; i < 9; i++) {
      const angle = i * Math.PI * 2 / 9 + .2;
      const reach = .11 + (i % 3) * .035;
      const tip = new THREE.Vector3(x + Math.cos(angle) * reach, .52 + (i % 4) * .065, z + Math.sin(angle) * reach);
      between(api, `${id}-stem-${i + 1}`, [x, .38, z], tip.toArray(), .006, materials.oak);
      const points = [];
      const side = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
      const base = new THREE.Vector3(x, .41, z);
      const mid = base.clone().lerp(tip, .54).add(new THREE.Vector3(0, .055, 0));
      const half = .042 + (i % 3) * .006;
      points.push(...base.toArray(), ...mid.clone().addScaledVector(side, half).toArray(), ...tip.toArray());
      points.push(...base.toArray(), ...tip.toArray(), ...mid.clone().addScaledVector(side, -half).toArray());
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
      geometry.setIndex([0, 1, 2, 3, 4, 5]);
      geometry.computeVertexNormals();
      mesh(api, `${id}-lance-leaf-${i + 1}`, geometry, leafMaterial, [0, 0, 0]);
    }
  }

  // Hall: wardrobe runs on the north wall, beyond the full bathroom-door arc.
  {
    const id = 'hall', root = makeRoom(id);
    let api = makeItem(root, id, 'hall-north-wall-wardrobe');
    shadow(api, 'hall-wardrobe-contact', .75, -1.35, 1.76, .46);
    cabinet(api, 'hall-long-closed-storage', .75, -1.365, 1.74, .45, 2.18);
    // Finished mirror and four hooks sit visibly on the kitchen-side face (z=-.12).
    api = makeItem(root, id, 'hall-mirror-hooks-on-kitchen-face');
    mirror(api, 'hall-full-height-silver-mirror', 1.44, 1.17, -.14, .48, 1.85, 'south');
    for (let i = 0; i < 4; i++) {
      const x = .63 + i * .17;
      box(api, `hall-hook-${i + 1}-round-backplate`, x, 1.64, -.132, .075, .075, .025, materials.oak, 'other', .028);
      between(api, `hall-hook-${i + 1}-metal-peg`, [x, 1.62, -.14], [x, 1.59, -.20], .012, materials.brass);
      between(api, `hall-hook-${i + 1}-upturned-end`, [x, 1.59, -.20], [x, 1.64, -.22], .012, materials.brass);
    }
    api = makeItem(root, id, 'hall-shoe-bench');
    cabinet(api, 'hall-shoe-bench-storage', 3.22, -1.41, .82, .36, .43, materials.sage);
    box(api, 'hall-bench-upholstered-seat', 3.22, .49, -1.41, .80, .075, .34, materials.textile, 'other', .035);
    api = makeItem(root, id, 'hall-key-shelf-outside-entry');
    box(api, 'hall-entry-key-shelf', 3.26, 1.39, -1.50, .64, .065, .18, materials.oak, 'other', .018);
    box(api, 'hall-key-tray', 3.26, 1.43, -1.50, .22, .02, .12, materials.brass, 'other', .025);
    for (let i = 0; i < 3; i++) box(api, `hall-key-shelf-bracket-${i + 1}`,
      3.02 + i * .24, 1.31, -1.45, .025, .12, .06, materials.charcoal);
    api = makeItem(root, id, 'hall-mirror-wall-light');
    wallLamp(api, 'hall-mirror-sconce', 1.44, 2.15, -.14, true, 'horizontal');
  }

  // Bathroom. The square near the upper wall is intentionally data-only.
  {
    const id = 'bathroom', root = makeRoom(id);
    let api = makeItem(root, id, 'bathroom-sculpted-bathtub');
    shadow(api, 'bathroom-tub-contact', -2.81, -.71, .72, 1.64);
    vessel(api, 'bathroom-bath', -2.81, -.71, .70, 1.62, .18, .64, ceramic);
    box(api, 'bathroom-tub-underframe-plinth', -2.81, .09, -.71, .56, .18, 1.43, materials.ivory, 'fixture', .055);
    api.cylinder('bathroom-tub-overflow-escutcheon', -2.81, .50, -.16, .025, .012, silver);
    faucet(api, 'bathroom-bath-mixer', -2.81, .64, .02, 'north');
    // Flexible hose is a sampled curved spline rather than a straight primitive.
    const hosePoints = [
      new THREE.Vector3(-2.81, .78, -.12), new THREE.Vector3(-2.72, .72, -.05),
      new THREE.Vector3(-2.63, .78, -.015), new THREE.Vector3(-2.62, .90, -.025),
      new THREE.Vector3(-2.68, 1.00, -.045), new THREE.Vector3(-2.75, 1.04, -.04)
    ];
    const hoseCurve = new THREE.CatmullRomCurve3(hosePoints);
    mesh(api, 'bathroom-flexible-hand-shower-hose', new THREE.TubeGeometry(hoseCurve, 28, .009, 8, false), materials.charcoal, [0, 0, 0]);
    api.cylinder('bathroom-hand-shower-hose-coupling', -2.81, .79, -.12, .018, .045, materials.brass);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(.027, .045, .16, 20), chrome);
    head.name = 'bathroom-hand-shower-head';
    head.position.set(-2.75, 1.11, -.04);
    head.rotation.z = -.26;
    api.group.add(head);
    // A metal saddle is fixed to the tub's end rim and carries the handheld.
    box(api, 'bathroom-hand-shower-rim-mounted-base', -2.75, .66, .065,
      .13, .04, .07, chrome, 'other', .016);
    between(api, 'bathroom-hand-shower-holder-stem', [-2.75, .68, .055], [-2.75, 1.035, -.04],
      .012, chrome);
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(.045, .009, 8, 24), chrome);
    cradle.name = 'bathroom-hand-shower-handle-cradle';
    cradle.rotation.x = Math.PI / 2;
    cradle.position.set(-2.75, 1.08, -.04);
    api.group.add(cradle);
    api = makeItem(root, id, 'bathroom-back-wall-wc');
    const toiletX = -1.80, toiletZ = -1.27;
    vessel(api, 'bathroom-wc-porcelain-bowl', toiletX, toiletZ, .47, .60, .18, .43, ceramic);
    // Open ceramic seat ring faces upward at a realistic sitting height.
    annulus(api, 'bathroom-wc-open-seat-ring', toiletX, .455, toiletZ, .48, .62, .31, .44, .035, ceramic);
    box(api, 'bathroom-wc-wall-carrier-shroud-to-floor', toiletX, .295, -1.50, .37, .59, .14,
      materials.ivory, 'fixture', .035);
    box(api, 'bathroom-wc-back-cistern', toiletX, .85, -1.46, .45, .52, .20, ceramic, 'fixture', .055);
    api.cylinder('bathroom-wc-flush-button', toiletX, 1.125, -1.54, .026, .016, silver);
    api = makeItem(root, id, 'bathroom-lower-wall-vanity');
    for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) {
      box(api, `bathroom-vanity-splash-tile-${row + 1}-${col + 1}`, -2.55 + col * .16, 1.12 + row * .16, .714,
        .154, .154, .012, ceramic);
    }
    cabinet(api, 'bathroom-protected-oak-vanity', -2.23, .51, .84, .42, .78, materials.oak, 'north');
    vessel(api, 'bathroom-vanity-formed-basin', -2.23, .51, .62, .35, .78, .98, ceramic, 'other');
    faucet(api, 'bathroom-basin-single-lever-mixer', -2.23, .98, .64, 'north');
    mirror(api, 'bathroom-silver-mirror', -2.23, 1.48, .695, .70, .72, 'south');
    wallLamp(api, 'bathroom-mirror-light', -2.23, 1.92, .695, true, 'horizontal');
    api = makeItem(root, id, 'bathroom-mounted-accessories');
    box(api, 'bathroom-towel-rail-wall-plates', -1.58, 1.22, .70, .38, .045, .035, materials.brass);
    between(api, 'bathroom-towel-rail-bar', [-1.76, 1.19, .67], [-1.40, 1.19, .67], .012, materials.brass);
    box(api, 'bathroom-robe-hook-base', -1.53, 1.62, .70, .065, .065, .035, materials.oak, 'other', .02);
    between(api, 'bathroom-robe-hook', [-1.53, 1.60, .67], [-1.53, 1.58, .61], .012, materials.brass);
  }

  // Main bedroom: horizontal bed axis X, head at x=-.16, foot at -2.28.
  {
    const id = 'bedroom-main', root = makeRoom(id);
    const bedX = -1.22, bedZ = 3.03, bedLength = 2.12, bedWidth = 1.48;
    let api = makeItem(root, id, 'bedroom-main-east-headboard-bed');
    shadow(api, 'bedroom-main-bed-contact', bedX, bedZ, 2.25, 1.65);
    box(api, 'bedroom-main-solid-bed-frame', bedX, .25, bedZ, bedLength, .39, bedWidth, materials.oak, 'furniture', .07);
    box(api, 'bedroom-main-grounded-plinth', bedX, .075, bedZ, bedLength - .12, .15, bedWidth - .12,
      materials.charcoal, 'other', .035);
    box(api, 'bedroom-main-east-headboard-wood-shell', -.205, .77, bedZ, .15, 1.08, 1.62, materials.oak, 'other', .065);
    box(api, 'bedroom-main-soft-channel-headboard', -.285, .79, bedZ, .10, .91, 1.52, materials.sage, 'other', .045);
    for (let i = 0; i < 7; i++) box(api, `bedroom-main-headboard-channel-${i + 1}`,
      -.342, .79, bedZ + (i - 3) * .205, .012, .72, .008, materials.ivory);
    box(api, 'bedroom-main-mattress', bedX, .54, bedZ, 1.99, .28, 1.39, materials.ivory, 'other', .13);
    box(api, 'bedroom-main-fitted-linen', bedX - .02, .69, bedZ, 2.02, .045, 1.40, materials.textile, 'other', .09);
    softCloth(api, 'bedroom-main-duvet-main-loft', -1.35, .713, bedZ, 1.64, 1.43, .105, materials.ivory, { wave: .018, round: .22 });
    softCloth(api, 'bedroom-main-sage-folded-throw', -1.94, .775, bedZ, .30, 1.25, .052, materials.sage, {
      wave: .009, round: .22, surface: loftSurface(-1.35, bedZ, .713, 1.64, 1.43, .105, .22)
    });
    softCloth(api, 'bedroom-main-pillow-near', -.49, .713, 2.66, .40, .55, .085, materials.textile, { wave: .006, round: .44 });
    softCloth(api, 'bedroom-main-pillow-far', -.49, .713, 3.40, .40, .55, .085, materials.textile, { wave: .006, round: .44 });
    softCloth(api, 'bedroom-main-sage-accent-cushion', -.79, .789, 3.03, .32, .38, .065, materials.sage, {
      round: .44, surface: loftSurface(-1.35, bedZ, .713, 1.64, 1.43, .105, .22)
    });
    rug(api, 'bedroom-main-large-underbed-rug', -1.54, 3.03, 2.66, 2.45);
    // Nightstands flank the mattress across Z, each with its own floor plinth.
    for (const [side, z] of [['near', 1.92], ['far', 4.14]]) {
      api = makeItem(root, id, `bedroom-main-${side}-nightstand`);
      cabinet(api, `bedroom-main-${side}-bedside-cabinet`, -.50, z, .48, .42, .54, materials.oak, 'east');
      box(api, `bedroom-main-${side}-grounded-toe-plinth`, -.50, .055, z, .40, .11, .33, materials.charcoal);
      tableLamp(api, `bedroom-main-${side}-bedside-lamp`, -.50, .58, z, .76);
    }
    api = makeItem(root, id, 'bedroom-main-wardrobe-on-bath-wall');
    cabinet(api, 'bedroom-main-long-wardrobe', -2.25, 1.14, 1.56, .56, 2.25, materials.sage);
    box(api, 'bedroom-main-wardrobe-ground-plinth', -2.25, .06, 1.14, 1.45, .12, .45, materials.charcoal);
    api = makeItem(root, id, 'bedroom-main-wall-mounted-tv');
    box(api, 'bedroom-main-tv-wall-anchor-plate', -3.18, 1.33, 2.92, .04, .16, .40, materials.charcoal);
    between(api, 'bedroom-main-tv-wall-mount-arm-upper', [-3.16, 1.39, 2.78], [-3.08, 1.39, 2.78], .012, materials.brass);
    between(api, 'bedroom-main-tv-wall-mount-arm-lower', [-3.16, 1.27, 3.06], [-3.08, 1.27, 3.06], .012, materials.brass);
    box(api, 'bedroom-main-proposed-tv-screen', -3.045, 1.35, 2.92, .07, .72, 1.18, materials.charcoal, 'other', .035);
    box(api, 'bedroom-main-soundbar-wall-anchors', -3.17, .91, 2.92, .06, .10, .62, materials.charcoal);
    box(api, 'bedroom-main-tv-soundbar', -3.105, .91, 2.92, .07, .06, .56, materials.charcoal, 'other', .015);
    api = makeItem(root, id, 'bedroom-main-window-dressing');
    curtainSet(api, 'bedroom-main-window-a-drapery', -2.95, -2.50, .18, 4.94, 2.30);
    curtainSet(api, 'bedroom-main-window-b-drapery', -1.75, -.85, .18, 4.94, 2.30);
  }

  // Child room: swing-clear left cupboard; east-wall study and headboard by z=.55.
  {
    const id = 'bedroom-child', root = makeRoom(id);
    const bedX = 6.14, bedZ = 1.56;
    let api = makeItem(root, id, 'bedroom-child-bed');
    shadow(api, 'bedroom-child-bed-contact', bedX, bedZ, 1.38, 2.40);
    box(api, 'bedroom-child-bed-frame', bedX, .22, bedZ, 1.27, .35, 2.36, materials.oak, 'furniture', .075);
    box(api, 'bedroom-child-floor-plinth', bedX, .06, bedZ, 1.13, .12, 2.20, materials.charcoal, 'other', .035);
    box(api, 'bedroom-child-headboard-shell', bedX, .62, .45, 1.32, .82, .14, materials.oak, 'other', .065);
    box(api, 'bedroom-child-sage-headboard-pad', bedX, .66, .53, 1.22, .69, .09, materials.sage, 'other', .05);
    box(api, 'bedroom-child-mattress', bedX, .48, 1.60, 1.14, .26, 2.08, materials.ivory, 'other', .13);
    box(api, 'bedroom-child-fitted-sheet', bedX, .62, 1.60, 1.13, .04, 2.06, materials.textile, 'other', .10);
    softCloth(api, 'bedroom-child-duvet-loft', bedX, .641, 1.86, 1.10, 1.55, .09, materials.ivory, { wave: .016, round: .22 });
    softCloth(api, 'bedroom-child-turned-back-duvet', bedX, .690, 2.39, .80, .40, .055, materials.terracotta, {
      round: .22, surface: loftSurface(bedX, 1.86, .641, 1.10, 1.55, .09, .22)
    });
    softCloth(api, 'bedroom-child-soft-pillow', bedX, .641, .75, .68, .40, .075, materials.textile, { wave: .006, round: .44 });
    rug(api, 'bedroom-child-woven-play-rug', 5.12, 2.70, 1.62, 1.75);
    api = makeItem(root, id, 'bedroom-child-bedside-table');
    cabinet(api, 'bedroom-child-rounded-nightstand', 5.15, .89, .42, .40, .45, materials.sage, 'north');
    box(api, 'bedroom-child-nightstand-plinth', 5.15, .055, .89, .35, .11, .32, materials.charcoal);
    tableLamp(api, 'bedroom-child-night-lamp', 5.15, .49, .89, .66);
    api = makeItem(root, id, 'bedroom-child-low-entry-storage');
    cabinet(api, 'bedroom-child-long-closed-cupboard', 3.85, 2.62, .46, 1.84, 1.06, materials.oak, 'east');
    box(api, 'bedroom-child-cupboard-base-plinth', 3.85, .055, 2.62, .37, .11, 1.69, materials.charcoal);
    api = makeItem(root, id, 'bedroom-child-tv-and-low-shelf');
    box(api, 'bedroom-child-tv-wall-bracket', 3.67, 1.62, 2.56, .10, .12, .38, materials.charcoal);
    box(api, 'bedroom-child-proposed-tv-screen', 3.72, 1.65, 2.56, .045, .62, .98, materials.charcoal, 'other', .025);
    // Open low bookcase continues the left-wall storage run beyond its doors.
    box(api, 'bedroom-child-open-shelf-back', 3.6325, .39, 4.11, .025, .76, .94, materials.oak, 'furniture');
    box(api, 'bedroom-child-open-shelf-base', 3.81, .055, 4.11, .38, .045, .94, materials.ivory, 'furniture');
    box(api, 'bedroom-child-open-shelf-middle', 3.81, .39, 4.11, .38, .035, .94, materials.ivory, 'furniture');
    box(api, 'bedroom-child-open-shelf-top', 3.81, .755, 4.11, .38, .045, .98, materials.oak, 'furniture');
    box(api, 'bedroom-child-open-shelf-end-near', 3.81, .40, 3.64, .38, .72, .035, materials.oak, 'furniture');
    box(api, 'bedroom-child-open-shelf-end-far', 3.81, .40, 4.58, .38, .72, .035, materials.oak, 'furniture');
    for (let i = 0; i < 8; i++) {
      const z = 3.72 + i * .105, height = .17 + (i % 3) * .025;
      box(api, `bedroom-child-supported-book-${i + 1}`, 3.81, .408 + height / 2, z,
        .22, height, .082, i % 2 ? materials.terracotta : materials.sage, 'other', .008);
      box(api, `bedroom-child-book-spine-${i + 1}`, 3.927, .43 + height / 2, z,
        .008, height * .75, .052, materials.ivory);
    }
    for (let i = 0; i < 2; i++) {
      const z = 3.86 + i * .42;
      box(api, `bedroom-child-woven-toy-basket-${i + 1}`, 3.82, .235, z,
        .25, .31, .30, materials.textile, 'other', .035);
      box(api, `bedroom-child-basket-woven-band-${i + 1}`, 3.82, .34, z,
        .26, .035, .31, materials.oak, 'other', .02);
    }
    // Small crafted wooden toys are recognizable objects, not generic spheres.
    box(api, 'bedroom-child-wooden-pull-toy-body', 4.77, .12, 2.26, .22, .10, .11, materials.oak, 'other', .035);
    for (let i = 0; i < 2; i++) api.cylinder(`bedroom-child-pull-toy-wheel-${i + 1}`,
      4.77 + (i ? .07 : -.07), .055, 2.32, .045, .022, materials.charcoal);
    box(api, 'bedroom-child-wooden-stacking-block-square', 4.77, .12, 2.65, .14, .14, .14, materials.terracotta, 'other', .018);
    const roof = new THREE.ConeGeometry(.10, .16, 4);
    roof.rotateY(Math.PI / 4);
    mesh(api, 'bedroom-child-wooden-stacking-block-roof', roof, materials.sage, [4.77, .26, 2.65]);
    api = makeItem(root, id, 'bedroom-child-east-wall-adjustable-desk');
    box(api, 'bedroom-child-desk-top', 6.43, .76, 4.12, .62, .065, 1.12, materials.oak, 'furniture', .045);
    box(api, 'bedroom-child-desk-wall-cleat', 6.73, .70, 4.12, .08, .11, .96, materials.charcoal);
    // Telescoping lifting legs are physically joined from top to grounded feet.
    for (const z of [3.70, 4.54]) {
      api.cylinder(`bedroom-child-adjustable-leg-outer-${z}`, 6.28, .38, z, .035, .70, materials.charcoal);
      api.cylinder(`bedroom-child-adjustable-leg-inner-${z}`, 6.28, .69, z, .022, .20, silver);
      box(api, `bedroom-child-adjustable-foot-${z}`, 6.28, .055, z, .42, .06, .085, materials.charcoal, 'other', .02);
    }
    box(api, 'bedroom-child-desk-drawer', 6.40, .63, 4.12, .44, .15, .54, materials.ivory, 'other', .025);
    box(api, 'bedroom-child-study-lamp-base', 6.40, .81, 3.72, .16, .035, .16, materials.charcoal, 'other', .035);
    between(api, 'bedroom-child-study-lamp-arm-lower', [6.40, .83, 3.72], [6.40, 1.15, 3.76], .012, materials.brass);
    between(api, 'bedroom-child-study-lamp-arm-upper', [6.40, 1.15, 3.76], [6.40, 1.27, 3.96], .012, materials.brass);
    const deskShade = new THREE.Mesh(new THREE.ConeGeometry(.095, .14, 20, 1, true), materials.ivory);
    deskShade.name = 'bedroom-child-study-lamp-shade'; deskShade.position.set(6.40, 1.26, 3.98); api.group.add(deskShade);
    // One adjustable swivel chair, oriented toward +X, with a telescoping column and star base.
    box(api, 'bedroom-child-adjustable-chair-seat', 5.76, .47, 4.12, .46, .085, .48, materials.sage, 'furniture', .06);
    box(api, 'bedroom-child-adjustable-chair-back', 5.55, .76, 4.12, .08, .50, .45, materials.sage, 'other', .045);
    api.cylinder('bedroom-child-chair-telescopic-column', 5.76, .25, 4.12, .035, .39, materials.charcoal);
    api.cylinder('bedroom-child-chair-five-star-hub', 5.76, .075, 4.12, .10, .07, materials.charcoal);
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 2 / 5;
      const endX = 5.76 + Math.cos(angle) * .23, endZ = 4.12 + Math.sin(angle) * .23;
      between(api, `bedroom-child-chair-star-base-${i + 1}`,
        [5.76, .075, 4.12], [endX, .055, endZ], .018, materials.charcoal);
      api.cylinder(`bedroom-child-chair-caster-${i + 1}`, endX, .035, endZ, .026, .035, materials.charcoal);
    }
  }

  // Separate WC: wall-backed pan and small vanity below; entry approach remains open.
  {
    const id = 'wc', root = makeRoom(id);
    let api = makeItem(root, id, 'wc-back-wall-toilet');
    const x = 5.62, z = -1.12;
    vessel(api, 'wc-open-porcelain-pan', x, z, .44, .58, .18, .43, ceramic);
    annulus(api, 'wc-open-seat-ring', x, .455, z, .46, .60, .30, .43, .035, ceramic);
    box(api, 'wc-wall-carrier-shroud-to-floor', x, .295, -1.475, .36, .59, .19,
      materials.ivory, 'fixture', .035);
    box(api, 'wc-cistern', x, .84, -1.46, .43, .50, .20, ceramic, 'fixture', .05);
    api.cylinder('wc-flush-button', x, 1.105, -1.54, .025, .016, silver);
    api = makeItem(root, id, 'wc-lower-wall-mini-vanity');
    cabinet(api, 'wc-compact-closed-vanity', 5.24, .08, .46, .36, .68, materials.oak, 'north');
    vessel(api, 'wc-formed-hand-basin', 5.24, .08, .46, .32, .68, .86, ceramic, 'other');
    faucet(api, 'wc-compact-basin-mixer', 5.24, .86, .20, 'north');
    mirror(api, 'wc-opaque-silver-mirror', 5.24, 1.42, .235, .38, .57, 'south');
    wallLamp(api, 'wc-mirror-light', 5.24, 1.78, .235, true, 'horizontal');
    api = makeItem(root, id, 'wc-wall-accessories');
    box(api, 'wc-paper-holder-bracket', 5.02, .83, .24, .06, .12, .035, materials.brass);
    api.cylinder('wc-paper-roll', 5.02, .82, .19, .047, .13, materials.ivory);
    box(api, 'wc-spare-roll-wall-cabinet', 5.52, 1.18, .24, .20, .34, .04, materials.ivory, 'other', .025);
    box(api, 'wc-wall-hook-backplate', 4.89, 1.58, .01, .035, .08, .08, materials.oak, 'other', .018);
    between(api, 'wc-wall-hook-peg', [4.91, 1.57, .01], [4.98, 1.54, .01], .012, materials.brass);
    between(api, 'wc-wall-hook-upturned-end', [4.98, 1.54, .01], [5.00, 1.59, .01], .012, materials.brass);
  }

  // Loggia furnishings only; architecture, door, radiator and equipment stay upstream.
  {
    const id = 'loggia', root = makeRoom(id);
    let api = makeItem(root, id, 'loggia-left-wall-planters');
    planterLeaves(api, 'loggia-planter-near-entry', .27, 5.45);
    planterLeaves(api, 'loggia-planter-far-entry', .27, 5.96);
    api = makeItem(root, id, 'loggia-round-table');
    api.cylinder('loggia-table-grounded-foot', 2.80, .04, 5.70, .14, .08, materials.charcoal, 'furniture');
    api.cylinder('loggia-table-pedestal', 2.80, .33, 5.70, .028, .62, materials.oak, 'furniture');
    api.cylinder('loggia-round-oak-top', 2.80, .63, 5.70, .22, .045, materials.oak, 'furniture');
    api = makeItem(root, id, 'loggia-lightweight-chair');
    box(api, 'loggia-chair-seat-cushion', 2.03, .43, 5.82, .48, .11, .48, materials.textile, 'furniture', .065);
    box(api, 'loggia-chair-back-cushion', 2.03, .73, 6.02, .48, .55, .09, materials.sage, 'other', .055);
    for (const [i, dx] of [-.18, .18].entries()) for (const [j, dz] of [-.17, .17].entries()) {
      box(api, `loggia-chair-grounded-leg-${i * 2 + j + 1}`, 2.03 + dx, .21, 5.82 + dz,
        .035, .42, .035, materials.oak, 'furniture');
    }
    for (const [i, dx] of [-.27, .27].entries()) {
      box(api, `loggia-chair-arm-post-${i + 1}`, 2.03 + dx, .56, 5.82, .045, .25, .045,
        materials.oak, 'furniture', .015);
      box(api, `loggia-chair-arm-rail-${i + 1}`, 2.03 + dx, .68, 5.82, .065, .065, .42,
        materials.oak, 'furniture', .025);
    }
    api = makeItem(root, id, 'loggia-fixed-ceiling-light');
    api.cylinder('loggia-ceiling-mount', 1.62, 2.665, 5.70, .075, .07, materials.charcoal);
    api.cylinder('loggia-ceiling-diffuser', 1.62, 2.615, 5.70, .09, .035, glow);
  }

  for (const [roomId, [root]] of roomObjects) {
    root.traverse(object => {
      if (object.isMesh || object.isLineSegments) object.userData.roomIds = [roomId];
    });
  }
  return { roomObjects };
}
