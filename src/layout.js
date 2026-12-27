export const room = {
  width: 3.5,
  depth: 5,
  wallThickness: 0.12,
  entrance: { z: 0, x: 1.78, width: 0.9 },
  balcony: { z: 5, x: 0.7, width: 0.85 },
  glazing: { x: 1.55, width: 0.6 }
};

export const layouts = [
  { number: 1, default: true, title: 'Открытая · прямая кухня', short: 'Открытая', kitchen: 'Прямая', area: 17.35, corner: false, description: 'Основной сценарий: открытая прямоугольная комната, прямая кухня слева, гостиная напротив и стол у лоджии.' },
  { number: 2, title: 'Открытая · прямая кухня с доп. рабочей зоной', short: 'Открытая', kitchen: 'Прямая', area: 17.35, counterAtWindow: true, description: 'Та же основная кухня длиной 2,85 м плюс отдельная столешница 135 × 60 см с ящиками у окна. Стол и четыре стула сдвинуты вправо и вверх: свободен маршрут к лоджии и остаётся около 1 м перед новой рабочей зоной.' },
  { number: 3, title: 'Открытая · угловая кухня, диван-разделитель', short: 'Открытая', kitchen: 'Угловая', area: 17.35, corner: true, tvRight: true, floatingSofa: true, description: 'Угловая кухня и свободно стоящий диван-разделитель; проходы требуют проверки по обмеру.' },
  { number: 4, title: 'Открытая · ТВ у лоджии, диван и стол спиной к спине', short: 'Открытая', kitchen: 'Угловая', area: 17.35, corner: true, exploratory: true, description: 'От лоджии к входу: пенал с котлом, встроенный холодильник с антресолью, мойка, рабочая поверхность и варочная панель. 55″ ТВ у лоджии смотрит на диван 200 × 90 см: спинка вдоль верхнего края, правое шезлонговое крыло направлено к ТВ. Стол 105 × 65 см касается спинки; четыре стула.' }
];

const footprint = (name, x, z, w, d, kind = 'furniture', extra = {}) => ({ name, x, z, w, d, kind, ...extra });

export function getSofaCameraPosition(sofa, tv) {
  return {
    x: sofa.x + sofa.w / 2, y: 1.15,
    z: sofa.facing === '+z' ? sofa.z + sofa.d * 0.68 : sofa.z + sofa.d / 2
  };
}

export function getSofaViewAngles(sofa, tv) {
  const camera = getSofaCameraPosition(sofa, tv);
  const targetZ = tv.facing === '-z' ? tv.z : tv.z + tv.d / 2;
  return {
    yaw: Math.atan2(tv.x + tv.w / 2 - camera.x, targetZ - camera.z),
    pitch: Math.atan2(1.48 - camera.y, Math.hypot(tv.x + tv.w / 2 - camera.x, targetZ - camera.z))
  };
}

export function getLayout(option) {
  if (option.counterAtWindow) return getWindowCounterLayout(option);
  if (option.prototype) return getPrototypeLayout(option);
  if (option.exploratory) return getExploratoryLayout(option);
  const kitchenZ = option.corner ? 0 : 1.5;
  const kitchenDepth = option.corner ? 4.35 : 2.85;
  const applianceZ = option.corner ? 1.5 : kitchenZ;
  const items = [
    footprint('Котёл', 0, 4.4, 0.38, 0.6, 'boiler', { facing: '+x', removableFacade: true }),
    footprint('Основной ряд кухни', 0, kitchenZ, 0.62, kitchenDepth, 'kitchen', { length: kitchenDepth }),
    footprint('Холодильник', 0.02, applianceZ, 0.58, 0.55, 'appliance'),
    footprint('Рабочая поверхность', 0.02, applianceZ + 0.6, 0.58, 0.62, 'worktop'),
    footprint('Мойка', 0.02, applianceZ + 1.26, 0.58, 0.52, 'appliance'),
    footprint('Варочная панель', 0.02, applianceZ + 1.82, 0.58, 0.5, 'appliance')
  ];
  if (option.corner) items.push(footprint('Возврат кухни', 0.62, 0, 0.93, 0.62, 'kitchen', { length: 0.93 }));
  const sofa = option.floatingSofa
    ? footprint('Диван', 1.5, 1.05, 0.82, 1.4, 'furniture', { facing: '+x' })
    : option.tvRight
      ? footprint('Диван', 0.5, 0.05, 0.84, 1.4, 'furniture', { facing: '+x' })
      : footprint('Диван', 2.58, 0.1, 0.84, 1.65, 'furniture', { facing: '-x' });
  items.push(sofa);
  const tvDepth = option.corner && !option.tvRight ? 0.78 : 0.87;
  const tvZ = option.floatingSofa ? sofa.z + sofa.d / 2 - tvDepth / 2 : option.corner && !option.tvRight ? 0.68 : 0.43;
  const tv = footprint('Телевизор', option.tvRight ? 3.43 : option.corner ? 0.64 : 0, tvZ,
    0.07, tvDepth, 'tv', { facing: option.tvRight ? '-x' : '+x' });
  items.push(tv);
  if (option.corner && !option.tvRight) {
    items.push(footprint('TV panel', 0.62, 0.68, 0.02, 0.78, 'tv-panel'));
  }
  const table = footprint('Обеденный стол', 2.04, 3.63, 1.05, 0.72, 'furniture');
  items.push(table);
  items.push(footprint('Стул 1', 2.38, 3.2, 0.36, 0.34, 'chair'));
  items.push(footprint('Стул 2', 2.38, 4.44, 0.36, 0.34, 'chair'));
  items.push(footprint('Стул 3', 1.62, 3.82, 0.36, 0.34, 'chair'));
  items.push(footprint('Стул 4', 3.12, 3.82, 0.34, 0.34, 'chair'));
  const kitchenLength = items.filter(item => item.kind === 'kitchen' || item.kind === 'kitchen-run').reduce((sum, item) => sum + item.length, 0);
  return {
    items,
    metrics: {
      kitchenLength, worktopLength: 0.62, area: option.area, geometricArea: room.width * room.depth,
      tvDistance: Math.hypot(sofa.x + sofa.w / 2 - tv.x - tv.w / 2, sofa.z + sofa.d / 2 - tv.z - tv.d / 2)
    }
  };
}

function getWindowCounterLayout(option) {
  const model = getLayout({ ...option, counterAtWindow: false });
  const counter = footprint('Дополнительная рабочая поверхность · ящики', 2.15, 4.4, 1.35, 0.6, 'worktop-extension', { length: 1.35 });
  model.items.push(counter);
  const table = model.items.find(item => item.name === 'Обеденный стол');
  Object.assign(table, { x: 2.08, z: 2.25, w: 0.7, d: 1.15, rotated: true });
  const chairs = model.items.filter(item => item.kind === 'chair');
  [[1.65, 2.34], [1.65, 2.9], [2.83, 2.34], [2.83, 2.9]].forEach(([x, z], index) => {
    Object.assign(chairs[index], { x, z, w: 0.38, d: 0.4, facing: index < 2 ? '+x' : '-x' });
  });
  model.metrics.additionalWorktopLength = counter.length;
  model.metrics.totalWorktopLength = model.metrics.worktopLength + counter.length;
  model.metrics.kitchenLength = model.metrics.kitchenLength + counter.length;
  model.metrics.kitchenPassage = chairs[0].x - 0.62;
  model.metrics.counterAccess = counter.z - (table.z + table.d);
  model.metrics.counterChairClearance = counter.z - Math.max(...chairs.map(chair => chair.z + chair.d));
  return model;
}

function getExploratoryLayout(option) {
  const tallUnits = [
    { appliance: 'Холодильник', x: 0, z: 3.8, w: 0.62, d: 0.6, height: 2.7 },
    { appliance: 'Котёл', x: 0, z: 4.4, w: 0.62, d: 0.6, height: 2.7 }
  ];
  const fridgeUnit = tallUnits.find(unit => unit.appliance === 'Холодильник');
  const mainRunStart = 0;
  const mainRunLength = fridgeUnit.z - mainRunStart;
  const returnRun = footprint('Возврат кухни', 0.62, 0, 0.93, 0.62, 'kitchen', { length: 0.93 });
  const items = [
    footprint('Котёл', 0, 4.4, 0.38, 0.6, 'boiler', { facing: '+x', removableFacade: true }),
    footprint('Основной ряд кухни', mainRunStart, mainRunStart, 0.62, mainRunLength, 'kitchen', { length: mainRunLength }),
    footprint('Холодильник', fridgeUnit.x, fridgeUnit.z, fridgeUnit.w, fridgeUnit.d, 'appliance', { builtIn: true }),
    footprint('Мойка', 0.02, 2.85, 0.58, 0.52, 'appliance'),
    footprint('Рабочая поверхность', 0.02, 2.19, 0.58, 0.62, 'worktop'),
    footprint('Варочная панель', 0.02, 1.65, 0.58, 0.5, 'appliance'),
    returnRun,
    footprint('Диван', 1.5, 2.65, 2, 0.9, 'furniture', { facing: '+z', size: '200×90 см', seatHeight: 0.46, backHeight: 0.90, chaise: { x: 2.8, z: 3.55, w: 0.7, d: 0.55 } }),
    footprint('Телевизор', room.glazing.x + room.glazing.width
      + (room.width - room.glazing.x - room.glazing.width - 1.23) / 2, room.depth - room.wallThickness,
      1.23, 0.06, 'tv', { facing: '-z', sizeInches: 55, label: 'ТВ · 123 × 70 см', housingHeight: 0.70, screenWidth: 1.218, screenHeight: 0.685 }),
    footprint('Обеденный стол', 1.91, 2.0, 1.05, 0.65, 'furniture', { size: '105×65 см' }),
    footprint('Стул 1', 1.93, 1.58, 0.36, 0.36, 'chair', { facing: '+z', pulledOut: 0.35 }),
    footprint('Стул 2', 2.57, 1.58, 0.36, 0.36, 'chair', { facing: '+z', pulledOut: 0.35 }),
    footprint('Стул 3', 1.5, 2.145, 0.36, 0.36, 'chair', { facing: '+x', pulledOut: 0.35 }),
    footprint('Стул 4', 2.96, 2.145, 0.36, 0.36, 'chair', { facing: '-x', pulledOut: 0.35 })
  ];
  const sofa = items.find(item => item.name === 'Диван');
  const tv = items.find(item => item.kind === 'tv');
  const seated = getSofaCameraPosition(sofa, tv);
  const tvFront = tv.z;
  const table = items.find(item => item.name === 'Обеденный стол');
  const topChairPullout = 0.35;
  const kitchenLength = items
    .filter(item => item.kind === 'kitchen' || item.kind === 'kitchen-run')
    .reduce((sum, item) => sum + item.length, 0)
    + tallUnits.reduce((sum, unit) => sum + unit.d, 0);
  return {
    items,
    tallUnits,
    metrics: {
      kitchenLength, worktopLength: 0.62, area: option.area, geometricArea: room.width * room.depth,
      tvDistance: Math.hypot((tv.x + tv.w / 2) - seated.x, 1.48 - seated.y, tvFront - seated.z),
      screenWidth: tv.screenWidth, screenHeight: tv.screenHeight,
      tvWallClearance: room.width - (tv.x + tv.w),
        kitchenSofaGap: sofa.x - 0.62,
        kitchenLeftChairClearance: items.find(item => item.name === 'Стул 3').x - 0.62,
        kitchenLeftChairPulledClearance: items.find(item => item.name === 'Стул 3').x - 0.62 - 0.35,
        rightChairWallClearance: room.width - (items.find(item => item.name === 'Стул 4').x + items.find(item => item.name === 'Стул 4').w),
       sofaTableContact: Math.max(0, table.z + table.d - sofa.z),
       tablePulloutDepth: topChairPullout,
        tableSofaGap: Math.max(0, sofa.z - (table.z + table.d))
    }
  };
}

function getPrototypeLayout(option) {
  const items = [
    footprint('Котёл', 0, 4.4, 0.38, 0.6, 'boiler', { facing: '+x', removableFacade: true }),
    footprint('Основной ряд кухни', 0, 1.6, 0.62, 2.75, 'kitchen-run', { length: 2.75 }),
    footprint('Кухонные шкафы', 0, option.fridgeAtEntry ? 1.6 : 2.25, 0.62, option.fridgeAtEntry ? 2.75 : 2.1, 'kitchen-base'),
    footprint('Холодильник', option.fridgeAtEntry ? 1.1 : 0.02, option.fridgeAtEntry ? 0 : 1.6, 0.58, 0.65, 'appliance', { freestanding: true, floorStanding: true }),
    ...(option.fridgeAtEntry ? [footprint('Рабочая поверхность', 0.02, 1.6, 0.58, 0.65, 'worktop')] : []),
    footprint('Мойка', 0.02, 2.25, 0.58, 0.6, 'appliance'),
    footprint('Посудомоечная машина 45 см', 0.02, 2.85, 0.58, 0.45, 'appliance', { renderAs: 'under-counter' }),
    footprint('Ящики', 0.02, 3.3, 0.58, 0.45, 'appliance'),
    footprint('Варочная панель', 0.02, 3.75, 0.58, 0.6, 'appliance'),
  ];
  if (option.fridgeAtEntry) {
    items.push(footprint('Кухонное крыло у входа', 0, 0, 1.1, 0.62, 'kitchen-wing', { length: 1.1 }));
    items.push(footprint('Низкая медиатумба · не кухня', 0.12, 0.62, 0.5, 0.98, 'media-storage'));
  }
  const sofa = footprint('Диван', 2.58, 1.135, 0.84, 1.45, 'furniture', { facing: '-x', size: '145×84 см' });
  items.push(sofa);
  const tv = footprint('Телевизор', 0, 0.075, 0.07, 1.45, 'tv', { facing: '+x', sizeInches: 65 });
  items.push(tv);
  items.push(footprint('Экран · 65″', 0, 0.32, 0.07, 1.45, 'screen', { screenWidth: 1.45, h: 0.82 }));
  items.push(footprint('Обеденный стол', 2.04, 3.63, 1.05, 0.72, 'furniture'));
  items.push(footprint('Стул 1', 2.38, 3.2, 0.36, 0.34, 'chair'));
  items.push(footprint('Стул 2', 2.38, 4.44, 0.36, 0.34, 'chair'));
  items.push(footprint('Стул 3', 1.62, 3.82, 0.36, 0.34, 'chair'));
  items.push(footprint('Стул 4', 3.12, 3.82, 0.34, 0.34, 'chair'));
  const screen = items.find(item => item.kind === 'screen');
  return {
    items,
    metrics: {
      kitchenLength: 2.75, worktopLength: option.fridgeAtEntry ? 0.65 : 0, area: option.area, geometricArea: room.width * room.depth,
      tvDistance: Math.hypot(sofa.x + sofa.w / 2 - tv.x - tv.w / 2, sofa.z + sofa.d / 2 - tv.z - tv.d / 2),
      screenWidth: screen.screenWidth, screenHeight: screen.h
    }
  };
}
