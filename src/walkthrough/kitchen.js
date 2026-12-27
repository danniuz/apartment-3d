import * as THREE from 'three';
import { room } from '../layout.js';
import { createGeometryFactories, registerObstacle } from './materials.js';

/**
 * @typedef {{group: THREE.Object3D, id: string, x: number, z: number,
 * width: number, depth: number, opacity?: number}} ContactShadowRequest
 */
/**
 * Assemble the existing #04 kitchen/living layout exactly once. Intentional
 * named groups make later room-level Box3 observations straightforward.
 * @param {{scene: THREE.Scene, model: object, materials: object,
 * addObstacle: (obstacle: object) => void,
 * addContactShadow: (request: ContactShadowRequest) => THREE.Mesh}} options
 * @returns {{objects: THREE.Object3D[]}}
 */
export function buildKitchen({ scene, model, materials, addObstacle, addContactShadow }) {
  const root = new THREE.Group();
  root.name = 'walkthrough-kitchen-04';
  const groups = Object.fromEntries(['cabinetry', 'appliances', 'living', 'dining', 'decor']
    .map(name => {
      const group = new THREE.Group();
      group.name = `kitchen-${name}`;
      root.add(group);
      return [name, group];
    }));
  scene.add(root);
  const objects = [root];
  const find = name => {
    const item = model.items.find(candidate => candidate.name === name);
    if (!item) throw new Error(`Kitchen #04 layout is missing "${name}"`);
    return item;
  };
  const mainRun = find('Основной ряд кухни');
  const returnRun = find('Возврат кухни');
  const sink = find('Мойка');
  const hob = find('Варочная панель');
  const boiler = model.items.find(item => item.kind === 'boiler');
  const tallUnits = model.tallUnits;
  if (!Array.isArray(tallUnits) || tallUnits.length !== 2) throw new Error('Kitchen #04 requires two shared tall-unit bounds');
  const fridgeUnit = tallUnits.find(unit => unit.appliance === 'Холодильник');
  if (!fridgeUnit || !tallUnits.some(unit => unit.appliance === 'Котёл')) {
    throw new Error('Kitchen #04 requires shared bounds for both tall appliances');
  }
  const { box } = createGeometryFactories({
    scene, group: groups.cabinetry, materials, addObstacle
  });
  const appliance = createGeometryFactories({
    scene, group: groups.appliances, materials, addObstacle
  });
  const living = createGeometryFactories({
    scene, group: groups.living, materials, addObstacle
  });
  const dining = createGeometryFactories({
    scene, group: groups.dining, materials, addObstacle
  });
  const addShadow = (group, id, x, z, width, depth, opacity) =>
    addContactShadow({ group, id, x, z, width, depth, opacity });

  const counterTop = .945;
  const stoneThickness = .07;
  const stoneBottomY = counterTop - stoneThickness;
  const counterCenterY = counterTop - stoneThickness / 2;
  const stoneRevealHeight = .014;
  const underCabinetLedMaterial = new THREE.MeshStandardMaterial({
    color: '#f7d8a2', emissive: '#d39a4d', emissiveIntensity: .42, roughness: .3
  });
  const hobRingMaterial = new THREE.MeshStandardMaterial({ color: '#444a47' });
  const gasPipeMaterial = new THREE.MeshStandardMaterial({ color: '#bd8b45', roughness: .32 });
  const heatingPipeMaterial = new THREE.MeshStandardMaterial({ color: '#a9aaa3', roughness: .32 });
  const bowlWidth = .355;
  const rowCenterX = mainRun.x + mainRun.w / 2;
  const sinkCenterX = sink.x + sink.w / 2;
  const carcassWidth = mainRun.w - .028;
  const carcassCenterX = mainRun.x + carcassWidth / 2;
  const frontCenterX = mainRun.x + mainRun.w - .0155;
  const detailCenterX = mainRun.x + mainRun.w - .0015;
  const mainCounterSpans = [
    { start: mainRun.z, end: sink.z, sinkCutout: false },
    { start: sink.z, end: sink.z + sink.d, sinkCutout: true },
    { start: sink.z + sink.d, end: mainRun.z + mainRun.d, sinkCutout: false }
  ];
  for (const [index, { start, end, sinkCutout }] of mainCounterSpans.entries()) {
    const length = end - start, mid = (start + end) / 2;
    addShadow(groups.cabinetry, `kitchen-run-shadow-${index + 1}`, rowCenterX, mid, .94, length + .12, .52);
    if (sinkCutout) {
      box(`kitchen-base-run-${index + 1}-under-sink-lowered`, sinkCenterX, .815 / 2, mid,
        bowlWidth, .815, length, materials.sage, 'furniture', .018);
      const leftWidth = sinkCenterX - bowlWidth / 2 - mainRun.x;
      const rightWidth = mainRun.x + carcassWidth - (sinkCenterX + bowlWidth / 2);
      const sidePanels = [
        ['left', mainRun.x + leftWidth / 2, leftWidth],
        ['right', sinkCenterX + bowlWidth / 2 + rightWidth / 2, rightWidth]
      ];
      for (const [side, panelX, panelWidth] of sidePanels) {
        box(`kitchen-base-run-${index + 1}-sink-side-riser-${side}`,
          panelX, .44, mid, panelWidth, .88, length, materials.sage, 'furniture', .018);
      }
    } else {
      box(`kitchen-base-run-${index + 1}`, carcassCenterX, .44, mid,
        carcassWidth, .88, length, materials.sage, 'furniture', .035);
    }
    for (let z = start + .015, panel = 0; z < end - .02; z += .52, panel++) {
      const panelLength = Math.min(.50, end - z - .015);
      if (panelLength <= .02) break;
      box(`kitchen-front-${index + 1}-${panel + 1}`, frontCenterX, .44, z + panelLength / 2,
        .025, .76, panelLength, materials.sage, 'furniture', .012);
      box(`kitchen-pull-${index + 1}-${panel + 1}`, detailCenterX, .48, z + .075,
        .003, .025, .075, materials.brass, 'furniture');
    }
    if (sinkCutout) {
      const sideWidth = (mainRun.w - bowlWidth) / 2;
      for (const [side, x] of [['left', mainRun.x + sideWidth / 2], ['right', mainRun.x + mainRun.w - sideWidth / 2]]) {
        box(`sink-counter-${side}`, x, counterCenterY, mid, sideWidth, .07, length, materials.stone, 'furniture', .018);
      }
    } else {
      box(`stone-counter-${index + 1}`, rowCenterX, counterCenterY, mid,
        mainRun.w, .07, length, materials.stone, 'furniture', .025);
    }
    const revealStart = Math.max(start, returnRun.z + returnRun.d);
    if (end > revealStart) {
      const revealId = `brass-counter-reveal-${index + 1}`;
      const revealY = stoneBottomY - stoneRevealHeight / 2;
      box(revealId, mainRun.x + mainRun.w - .011, revealY, (revealStart + end) / 2,
        .022, stoneRevealHeight, end - revealStart, materials.brass);
      // The visible trim widens inward to meet the stone's flat underside;
      // retain the prior trim obstacle exactly (x=.608..620, y=.861..875).
      addObstacle({
        id: `kitchen:${revealId}`, owner: 'kitchen', kind: 'furniture',
        minX: mainRun.x + mainRun.w - .012, maxX: mainRun.x + mainRun.w,
        minY: revealY - stoneRevealHeight / 2, maxY: stoneBottomY,
        minZ: revealStart, maxZ: end
      });
    }
  }
  addShadow(groups.cabinetry, 'kitchen-return-shadow', returnRun.x + returnRun.w / 2, returnRun.z + returnRun.d / 2,
    returnRun.w + .18, returnRun.d + .16, .5);
  box('kitchen-return-cabinet', returnRun.x + returnRun.w / 2, .44,
    returnRun.z + returnRun.d / 2, returnRun.w, .88, returnRun.d, materials.sage, 'furniture', .035);
  box('kitchen-return-stone', returnRun.x + returnRun.w / 2, counterCenterY,
    returnRun.z + returnRun.d / 2, returnRun.w, .07, returnRun.d, materials.stone, 'furniture', .025);

  for (const unit of tallUnits) {
    const centerZ = unit.z + unit.d / 2;
    const prefix = unit.appliance === 'Холодильник' ? 'refrigerator' : 'boiler';
    const bodyWidth = unit.w - .028;
    const bodyCenterX = unit.x + bodyWidth / 2;
    const frontX = unit.x + unit.w - .0155;
    const detailX = unit.x + unit.w - .0015;
    box(`${prefix}-tall-cabinet-body`, bodyCenterX, unit.height / 2, centerZ,
      bodyWidth, unit.height, unit.d, materials.ivory, 'furniture');
    if (unit.appliance === 'Холодильник') {
      box('refrigerator-built-in-door', frontX, .96, centerZ, .025, 1.82, unit.d - .035,
        materials.ivory, 'furniture', .01);
      box('refrigerator-overhead-front', frontX, 2.29, centerZ, .025, .76, unit.d - .035,
        materials.ivory, 'furniture', .01);
      box('refrigerator-flush-pull-recess', detailX, 1.15, unit.z + .08,
        .003, .22, .012, materials.sage, 'furniture');
    } else {
      box('boiler-closed-service-front', frontX, 1.35, centerZ, .025, unit.height - .06, unit.d - .035,
        materials.ivory, 'furniture', .01);
      box('boiler-service-panel-top-seam', detailX, 1.35, centerZ, .003, .004, .36, materials.sage, 'furniture');
      box('boiler-service-panel-bottom-seam', detailX, 1.65, centerZ, .003, .004, .36, materials.sage, 'furniture');
      box('boiler-service-panel-left-seam', detailX, 1.50, centerZ - .18, .003, .30, .004, materials.sage, 'furniture');
      box('boiler-service-panel-right-seam', detailX, 1.50, centerZ + .18, .003, .30, .004, materials.sage, 'furniture');
      for (let vent = 0; vent < 6; vent++) {
        box(`boiler-front-vent-${vent + 1}`, detailX, 2.27 + vent * .035, centerZ,
          .003, .005, .34, materials.sage, 'furniture');
      }
      box('boiler-flush-pull-recess', detailX, 1.85, unit.z + .08,
        .003, .18, .012, materials.sage, 'furniture');
    }
  }

  const upperStart = Math.max(mainRun.z, returnRun.z + returnRun.d);
  const upperEnd = mainRun.z + mainRun.d;
  if (upperEnd > upperStart) {
    const length = upperEnd - upperStart;
    box('upper-cabinet-main', .21, 1.97, (upperStart + upperEnd) / 2,
      .42, .9, length, materials.ivory, 'furniture', .035);
    for (let z = upperStart + .015, panel = 0; z < upperEnd - .02; z += .62, panel++) {
      const panelLength = Math.min(.60, upperEnd - z - .015);
      if (panelLength <= .02) break;
      box(`upper-front-${panel + 1}`, .42, 1.97, z + panelLength / 2,
        .025, .82, panelLength, materials.ivory, 'furniture', .012);
    }
    box('under-cabinet-warm-led-main', .405, 1.505, (upperStart + upperEnd) / 2,
      .018, .012, length, underCabinetLedMaterial);
    const wash = new THREE.PointLight(0xffdfb5, 1.25, Math.min(3.2, length + .5), 2);
    wash.name = 'under-cabinet-light-wash-main';
    wash.position.set(.56, 1.47, (upperStart + upperEnd) / 2);
    groups.decor.add(wash);
  }
  const splashStart = mainRun.z + .125;
  const splashEnd = mainRun.z + mainRun.d;
  box('stone-splashback-main', .045, 1.27, (splashStart + splashEnd) / 2,
    .055, .50, splashEnd - splashStart, materials.stone);
  box('stone-splashback-return', 1.085, 1.28, .045, .93, .52, .055, materials.stone);

  const basinX = sinkCenterX, basinZ = sink.z + sink.d / 2;
  const sinkRim = new THREE.MeshStandardMaterial({ color: '#c4cbc6', roughness: .38, metalness: .08 });
  const sinkInterior = new THREE.MeshStandardMaterial({ color: '#aeb9b3', roughness: .42, metalness: .05 });
  const bowlDepth = .50, wallThickness = .018;
  const bowlBottomY = .815, bowlTopY = .936, bowlWallHeight = bowlTopY - bowlBottomY;
  appliance.box('sink-bowl-bottom', basinX, bowlBottomY + wallThickness / 2, basinZ,
    bowlWidth - wallThickness * 2, wallThickness, bowlDepth - wallThickness * 2, sinkInterior);
  for (const [side, sign] of [['left', -1], ['right', 1]]) {
    appliance.box(`sink-bowl-${side}-lined-wall`, basinX + sign * (bowlWidth / 2 - wallThickness / 2),
      (bowlBottomY + bowlTopY) / 2, basinZ, wallThickness, bowlWallHeight, bowlDepth, sinkInterior);
  }
  for (const [side, sign] of [['front', -1], ['back', 1]]) {
    appliance.box(`sink-bowl-${side}-lined-wall`, basinX, (bowlBottomY + bowlTopY) / 2,
      basinZ + sign * (bowlDepth / 2 - wallThickness / 2),
      bowlWidth - wallThickness * 2, bowlWallHeight, wallThickness, sinkInterior);
  }
  const drain = new THREE.Mesh(new THREE.TorusGeometry(.025, .004, 8, 24), sinkRim);
  drain.name = 'sink-bowl-drain-ring';
  drain.rotation.x = Math.PI / 2;
  drain.position.set(basinX, bowlBottomY + wallThickness + .002, basinZ);
  groups.appliances.add(drain);
  appliance.cylinder('sink-bowl-drain-opening', basinX, bowlBottomY + wallThickness + .001,
    basinZ, .016, .003, materials.charcoal);
  for (const [index, [x, z, width, depth]] of [
    [basinX - .19, basinZ, .035, .52], [basinX + .19, basinZ, .035, .52],
    [basinX, basinZ - .26, .34, .035], [basinX, basinZ + .26, .34, .035]
  ].entries()) appliance.box(`sink-rim-${index + 1}`, x, counterTop - .010, z, width, .024, depth, sinkRim, 'fixture');
  const faucetX = .56, faucetZ = sink.z + sink.d * .18;
  appliance.cylinder('faucet-base', faucetX, counterTop + .008, faucetZ, .035, .016, materials.charcoal);
  appliance.cylinder('faucet-upright', faucetX, counterTop + .11, faucetZ, .014, .22, materials.charcoal);
  const spoutTipX = faucetX - .20;
  const spout = appliance.cylinder('faucet-spout', faucetX - .10, counterTop + .215, faucetZ,
    .012, .20, materials.charcoal);
  spout.rotation.z = Math.PI / 2;
  appliance.cylinder('faucet-aerator', spoutTipX, counterTop + .18, faucetZ,
    .010, .035, materials.charcoal);
  appliance.cylinder('faucet-lever-pivot', faucetX, counterTop + .115, faucetZ - .025,
    .017, .02, materials.brass);
  appliance.box('faucet-lever', faucetX + .035, counterTop + .125, faucetZ - .025,
    .07, .012, .014, materials.brass);
  appliance.box('induction-hob', hob.x + hob.w / 2, counterTop + .0125, hob.z + hob.d / 2,
    hob.w, .025, hob.d, materials.charcoal, 'fixture');
  for (const [index, z] of [hob.z + .15, hob.z + .35].entries()) {
    appliance.cylinder(`hob-ring-${index + 1}`, rowCenterX - .01, counterTop + .0305, z, .055, .012, hobRingMaterial);
  }

  if (boiler) {
    // Keep service pipes at their existing coordinates inside the closed cabinet zone.
    for (const [index, [x, z, pipeMaterial]] of [
      [.11, 4.48, gasPipeMaterial], [.18, 4.65, heatingPipeMaterial],
      [.25, 4.82, heatingPipeMaterial], [.32, 4.96, heatingPipeMaterial]
    ].entries()) {
      appliance.cylinder(`boiler-service-pipe-${index + 1}`, x, .505, z, .018, 1.01,
        pipeMaterial, 'fixture');
      appliance.cylinder(`boiler-valve-${index + 1}`, x, .23, z, .028, .055, materials.brass, 'fixture');
    }
  }

  const tv = model.items.find(item => item.kind === 'tv');
  if (tv) {
    const centerX = tv.x + tv.w / 2, centerZ = tv.z + tv.d / 2;
    living.box('television-housing', centerX, 1.48, centerZ, tv.w, tv.housingHeight, tv.d,
      materials.charcoal, 'fixture', .012);
    living.box('television-screen', centerX, 1.48, tv.z - .004, tv.screenWidth, tv.screenHeight, .008,
      new THREE.MeshStandardMaterial({ color: '#16252a', roughness: .18 }));
    living.box('television-console', tv.x + tv.w / 2, .68, tv.z - .04,
      1.05, .35, .32, materials.oak, 'furniture', .055);
  }

  living.box('entry-wall-art-frame', .9, 1.8, .045, .58, .48, .035, materials.oak, 'other', .012);
  living.box('entry-wall-art-print', .9, 1.8, .067, .51, .41, .012,
    new THREE.MeshStandardMaterial({ color: '#d8d0c0', roughness: .9 }));
  const artInk = new THREE.MeshStandardMaterial({ color: '#718078', roughness: .92 });
  const artClay = new THREE.MeshStandardMaterial({ color: '#c88d74', roughness: .9 });
  living.box('entry-art-sage-arc', .82, 1.82, .075, .19, .23, .004, artInk, 'other', .085);
  living.box('entry-art-terracotta-sun', .99, 1.88, .076, .105, .105, .004, artClay, 'other', .052);

  // A folded sheer shades a narrow part of the window glass; it starts above
  // the sill and stays clear of the balcony door, radiator and TV.
  const sheer = new THREE.Mesh(
    new THREE.PlaneGeometry(room.glazing.width * .2, 1.4, 16, 1),
    new THREE.MeshStandardMaterial({
      color: '#f4f0e8', roughness: .95, transparent: true, opacity: .58,
      side: THREE.DoubleSide, depthWrite: false
    })
  );
  const sheerPositions = sheer.geometry.attributes.position;
  for (let index = 0; index < sheerPositions.count; index++) {
    const across = (sheerPositions.getX(index) + room.glazing.width * .1) / (room.glazing.width * .2);
    sheerPositions.setZ(index, Math.sin(across * Math.PI * 8) * .012);
  }
  sheer.geometry.computeVertexNormals();
  sheer.name = 'window-side-light-sheer';
  const sheerX = room.glazing.x + room.glazing.width * .72;
  const windowWallZ = room.depth;
  sheer.position.set(sheerX, 1.78, windowWallZ - .05);
  groups.decor.add(sheer);
  const sheerRail = new THREE.Mesh(new THREE.CylinderGeometry(.005, .005, .18, 10), materials.brass);
  sheerRail.name = 'window-sheer-brass-rail';
  sheerRail.rotation.z = Math.PI / 2;
  sheerRail.position.set(sheerX, 2.55, windowWallZ - .05);
  groups.decor.add(sheerRail);
  for (const [index, x] of [sheerX - .07, sheerX + .07].entries()) {
    const mount = living.box(`window-sheer-rail-mount-${index + 1}`, x, 2.51, windowWallZ - .05,
      .012, .08, .02, materials.brass);
    mount.castShadow = false;
  }

  const sofa = find('Диван');
  const seatHeight = sofa.seatHeight, baseHeight = seatHeight - .07;
  addShadow(groups.living, 'sofa-shadow', sofa.x + sofa.w / 2, sofa.z + sofa.d / 2, sofa.w + .2, sofa.d + .2, .66);
  living.box('sofa-base', sofa.x + sofa.w / 2, baseHeight / 2, sofa.z + sofa.d / 2,
    sofa.w, baseHeight, sofa.d, materials.textile, 'furniture', .11);
  living.box('sofa-back-frame', sofa.x + sofa.w / 2, (baseHeight + sofa.backHeight) / 2, sofa.z + .08,
    sofa.w, sofa.backHeight - baseHeight, .16, materials.textile, 'furniture', .055);
  const seatDepth = sofa.d - .16;
  for (let index = 0; index < 3; index++) {
    living.box(`sofa-seat-cushion-${index + 1}`, sofa.x + (index + .5) * sofa.w / 3,
      seatHeight - .035, sofa.z + .16 + seatDepth / 2, sofa.w / 3 - .04, .07, seatDepth,
      index === 1 ? materials.terracotta : materials.ivory, 'furniture', .07);
    living.box(`sofa-back-cushion-${index + 1}`, sofa.x + (index + .5) * sofa.w / 3,
      .68, sofa.z + .17, sofa.w / 3 - .055, .38, .105,
      index === 1 ? materials.ivory : materials.textile, 'furniture', .045);
  }
  for (const [index, [x, z, rotation]] of [
    [sofa.x + .26, sofa.z + .23, -.28], [sofa.x + sofa.w - .26, sofa.z + .24, .24]
  ].entries()) {
    const pillow = living.box(`sofa-throw-pillow-${index + 1}`, x, .702, z, .36, .34, .13,
      index ? materials.terracotta : materials.ivory, 'other', .09);
    pillow.rotation.y = rotation;
    // Rotation changes the projected bounds; refresh the obstacle from the
    // final transformed mesh rather than retaining its pre-rotation box.
    groups.living.updateWorldMatrix(true, true);
    registerObstacle(pillow, { id: pillow.name, owner: 'kitchen', kind: 'furniture', addObstacle });
  }
  for (const [index, x] of [sofa.x + .08, sofa.x + sofa.w - .08].entries()) {
    living.box(`sofa-arm-${index + 1}`, x, .28, sofa.z + .48, .16, .56, .76,
      materials.textile, 'furniture', .07);
  }
  const chaise = sofa.chaise;
  addShadow(groups.living, 'chaise-shadow', chaise.x + chaise.w / 2, chaise.z + chaise.d / 2,
    chaise.w + .18, chaise.d + .16, .64);
  living.box('chaise-base', chaise.x + chaise.w / 2, baseHeight / 2, chaise.z + chaise.d / 2,
    chaise.w, baseHeight, chaise.d, materials.textile, 'furniture', .1);
  living.box('chaise-seat-cushion', chaise.x + chaise.w / 2, seatHeight - .035,
    chaise.z + chaise.d / 2, chaise.w - .04, .07, chaise.d - .04, materials.terracotta, 'furniture', .06);

  const table = find('Обеденный стол');
  const tableX = table.x + table.w / 2, tableZ = table.z + table.d / 2;
  addShadow(groups.dining, 'dining-table-shadow', tableX, tableZ, table.w + .35, table.d + .28, .6);
  const oval = new THREE.Shape();
  oval.absellipse(0, 0, table.w / 2 - .018, table.d / 2 - .018, 0, Math.PI * 2, false, 0);
  const top = new THREE.ExtrudeGeometry(oval, {
    depth: .065 - .036, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: .018, bevelThickness: .018
  });
  top.rotateX(-Math.PI / 2);
  top.translate(0, -(.065 - .036) / 2, 0);
  const tableMesh = new THREE.Mesh(top, materials.stone);
  tableMesh.name = 'dining-table-oval-stone-top';
  tableMesh.position.set(tableX, .82 - .065 / 2, tableZ);
  tableMesh.castShadow = tableMesh.receiveShadow = true;
  groups.dining.add(tableMesh);
  registerObstacle(tableMesh, {
    id: tableMesh.name, owner: 'kitchen', kind: 'furniture', addObstacle
  });
  dining.cylinder('dining-table-pedestal', tableX, .3775, tableZ, .14, .755, materials.ivory, 'furniture');
  const fluteMaterial = new THREE.MeshStandardMaterial({ color: '#a99f91', roughness: .52 });
  const chairMaterial = new THREE.MeshStandardMaterial({ color: '#d7cebf', roughness: .66 });
  for (let rib = 0; rib < 22; rib++) {
    const angle = rib * Math.PI * 2 / 22;
    dining.cylinder(`dining-table-flute-${rib + 1}`,
      tableX + Math.cos(angle) * .14, .3775, tableZ + Math.sin(angle) * .14,
      .006, .755, fluteMaterial, 'furniture');
  }
  for (const chair of model.items.filter(item => item.kind === 'chair')) {
    const cx = chair.x + chair.w / 2, cz = chair.z + chair.d / 2;
    addShadow(groups.dining, `${chair.name}-shadow`, cx, cz, chair.w + .22, chair.d + .2, .52);
    dining.box(`${chair.name}-seat`, cx, .43, cz, chair.w, .12, chair.d, chairMaterial, 'furniture', .09);
    const forward = chair.facing === '+x' ? new THREE.Vector3(1, 0, 0)
      : chair.facing === '-x' ? new THREE.Vector3(-1, 0, 0)
        : chair.facing === '+z' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 0, -1);
    const right = new THREE.Vector3(forward.z, 0, -forward.x), backward = forward.clone().negate();
    const half = chair.w / 2 - .015, outer = chair.d * .48, inner = outer - .055, front = -chair.d * .38;
    const wrap = new THREE.Shape();
    wrap.moveTo(-half, front); wrap.lineTo(-half, outer * .42);
    wrap.quadraticCurveTo(-half, outer, 0, outer);
    wrap.quadraticCurveTo(half, outer, half, outer * .42);
    wrap.lineTo(half, front); wrap.lineTo(half - .055, front);
    wrap.lineTo(half - .055, outer * .4); wrap.quadraticCurveTo(half - .055, inner, 0, inner);
    wrap.quadraticCurveTo(-half + .055, inner, -half + .055, outer * .4);
    wrap.lineTo(-half + .055, front); wrap.closePath();
    const backGeometry = new THREE.ExtrudeGeometry(wrap, {
      depth: .42, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: .014, bevelThickness: .014
    });
    backGeometry.applyMatrix4(new THREE.Matrix4().makeBasis(right, backward, new THREE.Vector3(0, 1, 0)));
    const back = new THREE.Mesh(backGeometry, materials.textile);
    back.name = `${chair.name}-curved-back`;
    back.position.set(cx, .47, cz);
    back.castShadow = back.receiveShadow = true;
    groups.dining.add(back);
    registerObstacle(back, { id: back.name, owner: 'kitchen', kind: 'furniture', addObstacle });
    for (const [legIndex, [dx, dz]] of [
      [-.13, -.12], [.13, -.12], [-.13, .12], [.13, .12]
    ].entries()) {
      dining.cylinder(`${chair.name}-leg-${legIndex + 1}`, cx + dx, .195, cz + dz,
        .025, .39, materials.charcoal, 'furniture', .014);
      dining.cylinder(`${chair.name}-foot-cap-${legIndex + 1}`, cx + dx, .035, cz + dz,
        .025, .07, materials.brass);
    }
  }

  // Soft rug is under the sofa zone and stops before the dining chair/table row.
  living.box('living-area-rug', 2.25, .015, 3.31, 1.65, .025, 1.30,
    new THREE.MeshStandardMaterial({ color: '#d6cdbd', roughness: .95 }), 'other', .12);
  const sconcePlate = living.box('sofa-wall-sconce-plate', 3.475, 1.95, 3.18,
    .05, .18, .12, materials.brass);
  sconcePlate.castShadow = false;
  living.box('sofa-wall-sconce-shade', 3.425, 1.95, 3.18, .08, .09, .12, materials.ivory);
  const sconceGlow = new THREE.PointLight(0xffdfb5, .65, 1.8, 2);
  sconceGlow.name = 'sofa-wall-sconce-light';
  sconceGlow.position.set(3.38, 1.95, 3.18);
  groups.decor.add(sconceGlow);

  // Keep the decorative grouping explicit for Task 4/5 scene-level bounds.
  const vase = dining.cylinder('table-vase', tableX - .1, .93, tableZ, .055, .22, materials.ivory);
  vase.name = 'table-vase';
  dining.cylinder('table-vase-neck', tableX - .1, 1.055, tableZ, .027, .035, materials.ivory);
  const flowerStemMaterial = new THREE.MeshStandardMaterial({ color: '#756c5b', roughness: .8 });
  const petalMaterials = [
    new THREE.MeshStandardMaterial({ color: '#e4d8cf', roughness: .8 }),
    new THREE.MeshStandardMaterial({ color: '#eee8df', roughness: .8 })
  ];
  const flowerHeartMaterial = new THREE.MeshStandardMaterial({ color: '#b9a16f', roughness: .55 });
  const leafMaterial = new THREE.MeshStandardMaterial({ color: '#8e9482', roughness: .82 });
  for (let branch = 0; branch < 5; branch++) {
    const angle = branch * 2.4, reach = .16 + (branch % 2) * .07;
    const start = new THREE.Vector3(tableX - .1, 1.07, tableZ);
    const end = new THREE.Vector3(tableX - .1 + Math.cos(angle) * reach,
      1.36 + (branch % 3) * .06, tableZ + Math.sin(angle) * reach);
    const delta = end.clone().sub(start);
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(.0025, .004, delta.length(), 6), flowerStemMaterial);
    twig.name = `vase-flower-twig-${branch + 1}`;
    twig.position.copy(start.clone().add(end).multiplyScalar(.5));
    twig.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    groups.decor.add(twig);
    for (const t of [.72, 1]) {
      const center = new THREE.Vector3().lerpVectors(start, end, t);
      const petalMaterial = petalMaterials[branch % 2];
      for (let petal = 0; petal < 5; petal++) {
        const petalAngle = petal * Math.PI * 2 / 5;
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 6), petalMaterial);
        bloom.name = `vase-bloom-${branch + 1}-${Math.round(t * 10)}-${petal + 1}`;
        bloom.scale.set(.7, 1.45, .65);
        bloom.position.set(center.x + Math.cos(petalAngle) * .014,
          center.y + Math.sin(petalAngle) * .009, center.z + Math.sin(petalAngle) * .014);
        groups.decor.add(bloom);
      }
      const heart = new THREE.Mesh(new THREE.SphereGeometry(.006, 6, 5), flowerHeartMaterial);
      heart.name = `vase-bloom-heart-${branch + 1}-${Math.round(t * 10)}`;
      heart.position.copy(center);
      groups.decor.add(heart);
    }
    const leafCenter = new THREE.Vector3().lerpVectors(start, end, .42);
    for (const direction of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 6), leafMaterial);
      leaf.name = `vase-leaf-${branch + 1}-${direction}`;
      leaf.scale.set(.55, 1.8, .65);
      leaf.position.set(leafCenter.x + direction * .025, leafCenter.y + .01, leafCenter.z - direction * .018);
      leaf.rotation.z = direction * .65;
      groups.decor.add(leaf);
    }
  }
  const pendant = new THREE.Group();
  pendant.name = 'dining-pendant';
  const brassRod = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .34, 8), materials.brass);
  brassRod.position.set(tableX, 2.53, tableZ);
  pendant.add(brassRod);
  const chandelierBar = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1.02, 10), materials.brass);
  chandelierBar.name = 'dining-pendant-crossbar';
  chandelierBar.rotation.z = Math.PI / 2;
  chandelierBar.position.set(tableX, 2.36, tableZ);
  pendant.add(chandelierBar);
  const pendantBranch = (from, to, index) => {
    const delta = to.clone().sub(from);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.003, .005, delta.length(), 7), materials.brass);
    stem.name = `dining-pendant-branch-${index}`;
    stem.position.copy(from.clone().add(to).multiplyScalar(.5));
    stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.clone().normalize());
    pendant.add(stem);
  };
  const crystal = new THREE.MeshStandardMaterial({
    color: '#f2eee5', roughness: .12, metalness: .22, transparent: true, opacity: .8
  });
  for (let index = 0; index < 9; index++) {
    const along = (index / 8 - .5) * .88, side = index % 2 ? 1 : -1;
    const start = new THREE.Vector3(tableX + along, 2.36, tableZ);
    const tip = new THREE.Vector3(tableX + along * 1.12,
      2.36 + side * (.06 + (index % 3) * .035), tableZ + side * (.12 + (index % 2) * .05));
    pendantBranch(start, tip, index + 1);
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(.035 + (index % 3) * .007, 0), crystal);
    shard.name = `dining-pendant-crystal-${index + 1}`;
    shard.position.copy(tip);
    shard.scale.set(.72, 1.45, .72);
    pendant.add(shard);
    if (index % 2 === 0) {
      const dropPosition = new THREE.Vector3(tip.x, tip.y - .08, tip.z + .04);
      const suspensionVector = dropPosition.clone().sub(tip);
      const suspension = new THREE.Mesh(
        new THREE.CylinderGeometry(.0025, .0025, suspensionVector.length(), 6), materials.brass
      );
      suspension.name = `dining-pendant-drop-suspension-${index + 1}`;
      suspension.position.copy(tip.clone().add(dropPosition).multiplyScalar(.5));
      suspension.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0), suspensionVector.clone().normalize()
      );
      pendant.add(suspension);
      const drop = new THREE.Mesh(new THREE.OctahedronGeometry(.025, 0), crystal);
      drop.name = `dining-pendant-drop-${index + 1}`;
      drop.position.copy(dropPosition);
      pendant.add(drop);
    }
  }
  const lamp = new THREE.PointLight(0xffe3bf, 3.2, 3.2, 2);
  lamp.position.set(tableX, 2.23, tableZ);
  pendant.add(lamp);
  groups.decor.add(pendant);

  root.updateMatrixWorld(true);
  return { objects };
}
