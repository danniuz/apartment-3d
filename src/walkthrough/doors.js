import * as THREE from 'three';

const WOOD = new THREE.MeshStandardMaterial({ color: '#b99870', roughness: .48 });
const EDGE = new THREE.MeshStandardMaterial({ color: '#d8c49f', metalness: .42, roughness: .32 });
const HANDLE = new THREE.MeshStandardMaterial({ color: '#8e8067', metalness: .72, roughness: .24 });
const PVC = new THREE.MeshStandardMaterial({ color: '#f0eee7', roughness: .38 });
const GLAZING = new THREE.MeshStandardMaterial({
  color: '#dce8e7', roughness: .22, transparent: true, opacity: .18,
  depthWrite: false, side: THREE.DoubleSide
});

function boundsFor(door, angle) {
  const c = Math.cos(angle), s = Math.sin(angle), half = door.collisionThicknessM / 2;
  const points = [
    { x: 0, z: -half }, { x: door.widthM, z: -half },
    { x: 0, z: half }, { x: door.widthM, z: half }
  ].map(point => ({
    x: door.hinge.x + point.x * c + point.z * s,
    z: door.hinge.z - point.x * s + point.z * c
  }));
  return {
    minX: Math.min(...points.map(point => point.x)), maxX: Math.max(...points.map(point => point.x)),
    minY: door.baseY, maxY: door.baseY + door.heightM,
    minZ: Math.min(...points.map(point => point.z)), maxZ: Math.max(...points.map(point => point.z)),
    obb: {
      centerX: door.hinge.x + Math.cos(angle) * door.widthM / 2,
      centerZ: door.hinge.z - Math.sin(angle) * door.widthM / 2,
      halfWidth: door.widthM / 2, halfDepth: half, rotationY: angle
    }
  };
}

/** Build the permanently open leaves and register matching collision bounds. */
export function createDoors({ scene, definitions, addObstacle }) {
  for (const definition of definitions) {
    const pivot = new THREE.Group();
    pivot.name = `${definition.id}-hinge`;
    pivot.position.set(definition.hinge.x, definition.baseY, definition.hinge.z);
    pivot.rotation.y = definition.openAngle;
    scene.add(pivot);
    const height = definition.heightM;
    const rooms = [definition.fromRoomId, definition.toRoomId];
    const addPanel = (name, geometry, material, position) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `${definition.id}-${name}`;
      mesh.userData.roomIds = rooms;
      mesh.position.set(...position);
      mesh.castShadow = !material.transparent;
      mesh.receiveShadow = true;
      pivot.add(mesh);
    };
    if (definition.kind === 'balcony') {
      const stileWidth = .065, railHeight = .075;
      for (const x of [stileWidth / 2, definition.widthM - stileWidth / 2]) {
        addPanel('pvc-stile', new THREE.BoxGeometry(stileWidth, height, definition.thicknessM),
          PVC, [x, height / 2, 0]);
      }
      for (const [name, y, h] of [
        ['pvc-bottom-rail', railHeight / 2, railHeight],
        ['pvc-transom', 1.02 - definition.baseY, .065],
        ['pvc-top-rail', height - railHeight / 2, railHeight]
      ]) {
        addPanel(name, new THREE.BoxGeometry(definition.widthM, h, definition.thicknessM),
          PVC, [definition.widthM / 2, y, 0]);
      }
      const glassWidth = definition.widthM - stileWidth * 2 - .006;
      const transomY = 1.02 - definition.baseY;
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
    const handleX = definition.widthM - .12, handleY = 1.02 - definition.baseY;
    for (const side of [-1, 1]) {
      const handleZ = side * (definition.thicknessM / 2 + .004);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .035, 8), HANDLE);
      stem.name = `${definition.id}-handle-stem`;
      stem.position.set(handleX, handleY, handleZ);
      stem.rotation.x = side * Math.PI / 2;
      stem.userData.roomIds = rooms;
      pivot.add(stem);
      addPanel('handle-lever', new THREE.BoxGeometry(.065, .012, .012), HANDLE,
        [handleX - .028, handleY, handleZ]);
    }
    addObstacle({
      id: definition.id, owner: definition.id, kind: 'door-leaf',
      ...boundsFor(definition, definition.openAngle)
    });
  }
}
