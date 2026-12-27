import * as THREE from 'three';

/**
 * Materials shared by the walkthrough room builders. Textures are generated
 * locally so the scene has no external asset/runtime dependency.
 */
export function createMaterials() {
  const make = (color, roughness = .78, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const wall = make('#eeeae1');
  const floor = make('#fffaf0');
  const ivory = make('#ede9e0');
  const sage = make('#879487');
  const oak = make('#fffaf0');
  const textile = make('#f5f0e7');
  const terracotta = make('#bd765e');
  const charcoal = make('#292a28', .25);
  const glass = make('#dce9e9', .22, { transparent: true, opacity: .19, metalness: 0, depthWrite: false });
  const brass = make('#a69778', .52, { metalness: .28 });
  const stone = make('#e5dfd3', .48, { metalness: 0 });

  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = grainCanvas.height = 256;
  const context = grainCanvas.getContext('2d');
  context.fillStyle = '#d8c49c';
  context.fillRect(0, 0, 256, 256);
  let seed = 23;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let index = 0; index < 130; index++) {
    const y = random() * 256;
    context.strokeStyle = `rgba(72,54,35,${.04 + random() * .1})`;
    context.lineWidth = .5 + random();
    context.beginPath();
    context.moveTo(0, y);
    for (let x = 0; x <= 256; x += 8) {
      context.lineTo(x, y + Math.sin(x * .025 + seed) * (1 + random() * 2));
    }
    context.stroke();
  }
  const grain = new THREE.CanvasTexture(grainCanvas);
  grain.colorSpace = THREE.SRGBColorSpace;
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.repeat.set(1, 1.8);
  floor.map = grain;
  floor.needsUpdate = true;
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 128;
  const shadowContext = shadowCanvas.getContext('2d');
  const gradient = shadowContext.createRadialGradient(64, 64, 5, 64, 64, 63);
  gradient.addColorStop(0, 'rgba(30,27,23,.32)');
  gradient.addColorStop(.48, 'rgba(30,27,23,.17)');
  gradient.addColorStop(1, 'rgba(30,27,23,0)');
  shadowContext.fillStyle = gradient;
  shadowContext.fillRect(0, 0, 128, 128);
  const contactShadowTexture = new THREE.CanvasTexture(shadowCanvas);
  const finishTexture = (base, line, fabric = false) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    let textureSeed = fabric ? 47 : 83;
    const randomFinish = () => {
      textureSeed = (textureSeed * 1664525 + 1013904223) >>> 0;
      return textureSeed / 4294967296;
    };
    if (fabric) {
      for (let index = 0; index < 850; index++) {
        ctx.strokeStyle = `rgba(55,43,32,${.025 + randomFinish() * .07})`;
        ctx.lineWidth = .5 + randomFinish();
        const x = randomFinish() * 256, y = randomFinish() * 256;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 2 + randomFinish() * 5, y + randomFinish() * 2);
        ctx.stroke();
      }
    } else {
      for (let index = 0; index < 65; index++) {
        const y = randomFinish() * 256, phase = randomFinish() * Math.PI * 2;
        ctx.strokeStyle = line;
        ctx.globalAlpha = .05 + randomFinish() * .12;
        ctx.lineWidth = .5 + randomFinish();
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= 256; x += 8) {
          ctx.lineTo(x, y + Math.sin(x * .02 + phase) * (1 + randomFinish() * 3));
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    result.wrapS = result.wrapT = THREE.RepeatWrapping;
    return result;
  };
  const wood = finishTexture('#d7c095', '#8c7752');
  const fabric = finishTexture('#f3eee5', '#b9b1a3', true);
  const stoneColorCanvas = document.createElement('canvas');
  stoneColorCanvas.width = stoneColorCanvas.height = 512;
  const stoneColorContext = stoneColorCanvas.getContext('2d');
  stoneColorContext.fillStyle = '#e5dfd3';
  stoneColorContext.fillRect(0, 0, 512, 512);
  const stoneBumpCanvas = document.createElement('canvas');
  stoneBumpCanvas.width = stoneBumpCanvas.height = 512;
  const stoneBumpContext = stoneBumpCanvas.getContext('2d');
  stoneBumpContext.fillStyle = '#808080';
  stoneBumpContext.fillRect(0, 0, 512, 512);
  let stoneSeed = 109;
  const randomStone = () => {
    stoneSeed = (stoneSeed * 1664525 + 1013904223) >>> 0;
    return stoneSeed / 4294967296;
  };
  for (let fleck = 0; fleck < 2400; fleck++) {
    const x = randomStone() * 512, y = randomStone() * 512, radius = .6 + randomStone() * 2.4;
    const dark = randomStone() > .53;
    stoneColorContext.fillStyle = dark ? 'rgba(105,96,83,.17)' : 'rgba(255,250,239,.34)';
    stoneColorContext.beginPath();
    stoneColorContext.ellipse(x, y, radius * 1.5, radius, randomStone() * Math.PI, 0, Math.PI * 2);
    stoneColorContext.fill();
    stoneBumpContext.fillStyle = dark ? '#686868' : '#989898';
    stoneBumpContext.beginPath();
    stoneBumpContext.ellipse(x, y, radius * 1.5, radius, 0, 0, Math.PI * 2);
    stoneBumpContext.fill();
  }
  for (let vein = 0; vein < 9; vein++) {
    const baseY = randomStone() * 512, phase = randomStone() * Math.PI * 2;
    stoneColorContext.beginPath();
    stoneBumpContext.beginPath();
    for (let x = 0; x <= 512; x += 6) {
      const y = baseY + Math.sin(x * .011 + phase) * 9 + Math.sin(x * .027 + phase) * 3;
      if (x === 0) {
        stoneColorContext.moveTo(x, y);
        stoneBumpContext.moveTo(x, y);
      } else {
        stoneColorContext.lineTo(x, y);
        stoneBumpContext.lineTo(x, y);
      }
    }
    stoneColorContext.strokeStyle = vein % 3 === 0 ? 'rgba(130,108,83,.28)' : 'rgba(255,250,238,.5)';
    stoneColorContext.lineWidth = vein % 3 === 0 ? 1.4 : 1;
    stoneColorContext.stroke();
    stoneBumpContext.strokeStyle = vein % 3 === 0 ? '#686868' : '#999999';
    stoneBumpContext.lineWidth = vein % 3 === 0 ? 2 : 1;
    stoneBumpContext.stroke();
  }
  const stoneColor = new THREE.CanvasTexture(stoneColorCanvas);
  stoneColor.colorSpace = THREE.SRGBColorSpace;
  stoneColor.wrapS = stoneColor.wrapT = THREE.RepeatWrapping;
  stoneColor.repeat.set(1, 1.8);
  const stoneBump = new THREE.CanvasTexture(stoneBumpCanvas);
  stoneBump.colorSpace = THREE.NoColorSpace;
  stoneBump.wrapS = stoneBump.wrapT = THREE.RepeatWrapping;
  stoneBump.repeat.set(1, 1.8);
  stone.map = stoneColor;
  stone.bumpMap = stoneBump;
  stone.bumpScale = .007;
  oak.map = wood;
  textile.map = fabric;

  return {
    wall, floor, ivory, sage, oak, textile, terracotta, charcoal, glass, brass,
    stone, contactShadowTexture,
    dispose() {
      for (const material of [wall, floor, ivory, sage, oak, textile, terracotta, charcoal, glass, brass, stone]) {
        material.dispose();
      }
      grain.dispose();
      wood.dispose();
      fabric.dispose();
      stoneColor.dispose();
      stoneBump.dispose();
      contactShadowTexture.dispose();
    }
  };
}

/** Register the actual transformed world AABB for one scene obstacle. */
export function registerObstacle(mesh, { owner = 'kitchen', id = mesh.name, kind = 'other', addObstacle }) {
  if (!addObstacle) throw new TypeError('registerObstacle requires addObstacle');
  mesh.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3().setFromObject(mesh, true);
  addObstacle({
    id: `${owner}:${id}`, owner, kind,
    minX: bounds.min.x, maxX: bounds.max.x, minY: bounds.min.y, maxY: bounds.max.y,
    minZ: bounds.min.z, maxZ: bounds.max.z
  });
  return bounds;
}

/** Create the shared contact-shadow API for the supplied named scene group. */
export function createContactShadowFactory({ group, materials }) {
  return (id, x, z, width, depth, opacity = .6) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshBasicMaterial({
      map: materials.contactShadowTexture, transparent: true, opacity, depthWrite: false, toneMapped: false
    }));
    mesh.name = id;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, .03, z);
    mesh.renderOrder = 1;
    group.add(mesh);
    return mesh;
  };
}

/**
 * Create practical scene geometry factories scoped to a named owner group.
 * Obstacle bounds come from the transformed mesh AABB, never nominal input
 * dimensions, so bevels and rotations are included.
 */
export function createGeometryFactories({ scene, group, materials, addObstacle, owner = 'kitchen' }) {
  const box = (id, x, y, z, width, height, depth, material, kind = 'other', radius = 0) => {
    let geometry;
    if (radius) {
      const bevel = Math.min(.018, width / 4, height / 4, depth / 4);
      const innerWidth = width - bevel * 2, innerDepth = depth - bevel * 2;
      const innerRadius = Math.min(Math.max(0, radius - bevel), innerWidth / 2, innerDepth / 2);
      const shape = new THREE.Shape();
      shape.moveTo(-innerWidth / 2 + innerRadius, -innerDepth / 2);
      shape.lineTo(innerWidth / 2 - innerRadius, -innerDepth / 2);
      shape.quadraticCurveTo(innerWidth / 2, -innerDepth / 2, innerWidth / 2, -innerDepth / 2 + innerRadius);
      shape.lineTo(innerWidth / 2, innerDepth / 2 - innerRadius);
      shape.quadraticCurveTo(innerWidth / 2, innerDepth / 2, innerWidth / 2 - innerRadius, innerDepth / 2);
      shape.lineTo(-innerWidth / 2 + innerRadius, innerDepth / 2);
      shape.quadraticCurveTo(-innerWidth / 2, innerDepth / 2, -innerWidth / 2, innerDepth / 2 - innerRadius);
      shape.lineTo(-innerWidth / 2, -innerDepth / 2 + innerRadius);
      shape.quadraticCurveTo(-innerWidth / 2, -innerDepth / 2, -innerWidth / 2 + innerRadius, -innerDepth / 2);
      geometry = new THREE.ExtrudeGeometry(shape, {
        depth: height - bevel * 2, bevelEnabled: true, bevelSegments: 2,
        steps: 1, bevelSize: bevel, bevelThickness: bevel
      });
      geometry.rotateX(-Math.PI / 2);
      geometry.translate(0, -(height - bevel * 2) / 2, 0);
    } else {
      geometry = new THREE.BoxGeometry(width, height, depth);
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = id;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (kind !== 'other') registerObstacle(mesh, { owner, id, kind, addObstacle });
    return mesh;
  };
  const cylinder = (id, x, y, z, radius, height, material, kind = 'other', topRadius = radius) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(topRadius, radius, height, 20), material);
    mesh.name = id;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (kind !== 'other') registerObstacle(mesh, { owner, id, kind, addObstacle });
    return mesh;
  };
  const contactShadow = createContactShadowFactory({ group, materials });
  return { box, cylinder, contactShadow };
}
