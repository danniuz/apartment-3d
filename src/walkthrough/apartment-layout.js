import { getLayout, layouts, room } from '../layout.js';

/**
 * Conceptual apartment plan for walkthrough #04.
 *
 * Room vertices are nominal boundary/partition centerlines in metres. Walls
 * outside the kitchen extend away from its clear x=0..3.5, z=0..5 faces; all
 * exterior walls extend outward. Therefore non-kitchen clear dimensions are
 * smaller than nominal contour spans by the wall thickness where a wall
 * extends into that room. These are not surveyed dimensions.
 *
 * @typedef {{x: number, z: number}} Point2
 * @typedef {{minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number}} Bounds3
 * @typedef {{previousRoomId: string, crossedOpeningId: (string|null)}} DoorwayState
 * @typedef {{roomId: string, measurementKey: string, source: string, status: ('unmeasured'|'observed'|'approximate'), specified: (Bounds3|null), worldActual: (Bounds3|null), delta: (Bounds3|null), unresolved: string[]}} MeasurementRecord
 */

const WALL_THICKNESS_M = room.wallThickness;
const FLOOR_TO_CEILING_M = 2.7;
const layout04Option = layouts.find(candidate => candidate.number === 4);
if (!layout04Option) throw new Error('Apartment walkthrough requires kitchen layout #04');
export const kitchenLayout = getLayout(layout04Option);

const planSource = 'docs/01-layout.md (original-plan areas; linear dimensions estimated from photo proportions, stated 5–10% error)';
const kitchenModelSource = 'src/layout.js room/getLayout(layouts.find(layout => layout.number === 4)); authored model, not an as-built survey';

function freezeBounds(bounds) {
  return bounds ? Object.freeze({ ...bounds }) : null;
}

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
}

/** @type {Record<string, {id: string, label: string, vertices: Point2[], source: string}>} */
const rooms = deepFreeze({
  hall: {
    id: 'hall', label: 'Прихожая / коридор',
    vertices: [
      { x: -1.2, z: -1.6 }, { x: 4.75, z: -1.6 }, { x: 4.75, z: 0.38 },
      { x: 3.5, z: 0.38 }, { x: 3.5, z: 0 }, { x: -1.2, z: 0 }
    ],
    source: 'conceptual tiling from plan.jpg; not surveyed'
  },
  bathroom: {
    id: 'bathroom', label: 'Ванная',
    vertices: [
      { x: -3.2, z: -1.6 }, { x: -1.2, z: -1.6 },
      { x: -1.2, z: 0.72 }, { x: -3.2, z: 0.72 }
    ],
    source: 'conceptual tiling from plan.jpg; not surveyed'
  },
  'bedroom-main': {
    id: 'bedroom-main', label: 'Главная спальня',
    // The recess is on the former-wardrobe side; no old room or partition remains.
    vertices: [
      { x: -3.2, z: 0.72 }, { x: -1.2, z: 0.72 }, { x: -1.2, z: 0 },
      { x: 0, z: 0 }, { x: 0, z: 5 }, { x: -3.2, z: 5 }
    ],
    source: 'conceptual tiling from plan.jpg; not surveyed'
  },
  kitchen: {
    id: 'kitchen', label: 'Кухня-гостиная · #04',
    vertices: [
      { x: 0, z: 0 }, { x: 3.5, z: 0 }, { x: 3.5, z: 5 }, { x: 0, z: 5 }
    ],
    source: kitchenModelSource
  },
  'bedroom-child': {
    id: 'bedroom-child', label: 'Детская',
    vertices: [
      { x: 3.5, z: 0.38 }, { x: 6.84, z: 0.38 },
      { x: 6.84, z: 5 }, { x: 3.5, z: 5 }
    ],
    source: 'conceptual tiling from plan.jpg; not surveyed'
  },
  wc: {
    id: 'wc', label: 'Отдельный санузел',
    vertices: [
      { x: 4.75, z: -1.6 }, { x: 5.99, z: -1.6 },
      { x: 5.99, z: 0.38 }, { x: 4.75, z: 0.38 }
    ],
    source: 'conceptual tiling from plan.jpg; not surveyed'
  },
  loggia: {
    id: 'loggia', label: 'Лоджия',
    vertices: [
      { x: 0, z: 5 }, { x: 3.2, z: 5 }, { x: 3.2, z: 6.29 }, { x: 0, z: 6.29 }
    ],
    source: 'conceptual tiling from plan.jpg; not surveyed'
  }
});

export const referenceAreas = deepFreeze({
  hall: { areaSqM: 10.41, dimensionsM: 'about 6.20 × 1.60 with expansions', source: planSource },
  bathroom: { areaSqM: 4.22, dimensionsM: 'about 1.82 × 2.32', source: planSource },
  'bedroom-main': { areaSqM: 13.53, dimensionsM: 'about 3.05 × 4.10 plus niche', source: planSource },
  kitchen: {
    areaSqM: 15.36,
    dimensionsM: 'about 3.65 × 5.10 with cutout; open #04 area adds former wardrobe 1.99 m²',
    source: planSource,
    openKitchenAndFormerWardrobeAreaSqM: 17.35
  },
  'bedroom-child': { areaSqM: 15, dimensionsM: 'about 3.20 × 4.70', source: planSource },
  wc: { areaSqM: 2.14, dimensionsM: 'about 1.18 × 1.81', source: planSource },
  loggia: { areaSqM: 3.76, dimensionsM: 'about 3.20 × 1.17', source: planSource },
  formerWardrobe: {
    areaSqM: 1.99,
    dimensionsM: 'about 1.40 × 1.55 with a step',
    source: planSource,
    status: 'removed in #04; reference only, not a room, partition, doorway or footprint'
  }
});

const kitchenModelBounds = freezeBounds({
  minX: 0, maxX: room.width, minY: 0, maxY: FLOOR_TO_CEILING_M, minZ: 0, maxZ: room.depth
});
const kitchenObservedFloorFinishBounds = freezeBounds({
  minX: 0, maxX: room.width, minY: 0.008, maxY: FLOOR_TO_CEILING_M, minZ: 0, maxZ: room.depth
});
const kitchenAuditNotes = Object.freeze([
  'The configured layout bounds use y=0 as the floor datum. Observed floor-board tops begin at y=0.008 m; the modeled clear floor-surface-to-ceiling-underside height is 2.692 m, not 2.700 m.',
  'The model is 3.50 × 5.00 × 2.70 m and its rectangular area is 17.50 m². docs/01-layout.md gives approximately 3.65 × 5.10 m with a cutout and labels 15.36 + former wardrobe 1.99 = 17.35 m². The nominal +0.15 m² area and +0.15/+0.10 m extents are not surveyed deltas.',
  'Chair 3 nominal clearance: 1.50 − 0.62 = 0.88 m; a conditional 0.35 m pullout leaves 0.53 m nominally, not a guaranteed camera-center passage.',
  'Chair 4 nominal wall clearance: 3.50 − (2.96 + 0.36) = 0.18 m; a 0.35 m pullout toward the wall cannot fit.',
  'Task 1 transformed bounds: chair 3 to nearest kitchen detail 0.8307 m, conditional pullout gap 0.4807 m; after 0.45 m two-sided camera radius/padding, only 0.0307 m remains in that simplified slice. Chair 4 AABB-to-wall gap is 0.1732 m, below 0.225 m radius+padding.'
]);

const measurementDefinitions = {
  hall: { dimensions: 'about 6.20 × 1.60 m with expansions', areaSqM: 10.41, comparableToWorld: false },
  bathroom: { dimensions: 'about 1.82 × 2.32 m', areaSqM: 4.22, comparableToWorld: false },
  'bedroom-main': { dimensions: 'about 3.05 × 4.10 m plus niche', areaSqM: 13.53, comparableToWorld: false },
  kitchen: { dimensions: '3.50 × 5.00 × 2.70 m, layout #04', areaSqM: 17.5, comparableToWorld: true },
  'bedroom-child': { dimensions: 'about 3.20 × 4.70 m', areaSqM: 15, comparableToWorld: false },
  wc: { dimensions: 'about 1.18 × 1.81 m', areaSqM: 2.14, comparableToWorld: false },
  loggia: { dimensions: 'about 3.20 × 1.17 m', areaSqM: 3.76, comparableToWorld: false }
};

function roomRelativeBounds(width, depth) {
  return freezeBounds({
    minX: 0, maxX: width, minY: 0, maxY: FLOOR_TO_CEILING_M, minZ: 0, maxZ: depth
  });
}

const measurements = Object.entries(measurementDefinitions).map(([roomId, definition]) => {
  if (roomId === 'kitchen') {
    return {
      roomId,
      measurementKey: 'kitchen-layout-04',
      source: kitchenModelSource,
      sourceCoordinateSpace: 'world, kitchen origin x=0,z=0; layout y=0 floor datum',
      status: 'observed',
      specified: kitchenModelBounds,
      worldActual: kitchenObservedFloorFinishBounds,
      observedSource: 'src/layout.js #04 model / Task 1 DevTools transformed bounds',
      delta: freezeBounds({ minX: 0, maxX: 0, minY: 0.008, maxY: 0, minZ: 0, maxZ: 0 }),
      comparableToWorld: true,
      comparableSourceIdentities: Object.freeze([
        kitchenModelSource,
        'src/layout.js #04 model / Task 1 DevTools transformed bounds'
      ]),
      referenceAreaSqM: definition.areaSqM,
      referenceDimensions: definition.dimensions,
      unresolved: [...kitchenAuditNotes]
    };
  }
  const [width, depth] = definition.dimensions.match(/[\d.]+/g).map(Number);
  return {
    roomId,
    measurementKey: `${roomId}-plan-reference`,
    source: planSource,
    sourceCoordinateSpace: 'room-relative approximate dimensions; not anchored to apartment world coordinates',
    status: 'approximate',
    specified: roomRelativeBounds(width, depth),
    worldActual: null,
    observedSource: null,
    delta: null,
    comparableToWorld: false,
    comparableSourceIdentities: Object.freeze([]),
    referenceAreaSqM: definition.areaSqM,
    referenceDimensions: definition.dimensions,
    unresolved: ['Reference dimensions are approximate and must not be subtracted from origin-relative/world scene bounds.', 'Nominal contour spans and clear finished dimensions differ by wall thickness; no as-built survey is available.']
  };
});
measurements.push({
  roomId: 'bathroom',
  measurementKey: 'bathroom-unknown-square',
  source: 'plan.jpg; unidentified square marked on the upper side between the bathtub and toilet',
  sourceCoordinateSpace: 'unlocated plan annotation; no world extents supplied',
  status: 'unmeasured',
  specified: null,
  worldActual: null,
  observedSource: null,
  delta: null,
  comparableToWorld: false,
  comparableSourceIdentities: Object.freeze([]),
  referenceAreaSqM: null,
  referenceDimensions: null,
  unresolved: ['Unknown square is reserved as data only; identity and precise extents are unconfirmed.']
});
const measurementSpecs = Object.freeze(measurements.map(record => deepFreeze({ ...record })));

function isBounds3(value) {
  return value && ['minX', 'maxX', 'minY', 'maxY', 'minZ', 'maxZ']
    .every(key => Number.isFinite(value[key]));
}

function boundsForVertices(vertices, maxY = FLOOR_TO_CEILING_M) {
  return {
    minX: Math.min(...vertices.map(point => point.x)),
    maxX: Math.max(...vertices.map(point => point.x)),
    minY: 0,
    maxY,
    minZ: Math.min(...vertices.map(point => point.z)),
    maxZ: Math.max(...vertices.map(point => point.z))
  };
}

function pointInPolygon(point, vertices) {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const a = vertices[i], b = vertices[j];
    if ((a.z > point.z) !== (b.z > point.z)
      && point.x < ((b.x - a.x) * (point.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

function edgeRoomDirection(roomId, start, end) {
  const polygon = rooms[roomId].vertices;
  const midpoint = { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 };
  const normal = start.x === end.x ? { x: 1, z: 0 } : { x: 0, z: 1 };
  const epsilon = 1e-5;
  for (const sign of [1, -1]) {
    if (pointInPolygon({
      x: midpoint.x + normal.x * epsilon * sign,
      z: midpoint.z + normal.z * epsilon * sign
    }, polygon)) return { x: normal.x * sign, z: normal.z * sign };
  }
  throw new Error(`Could not determine which side of wall is room ${roomId}`);
}

function buildWallSegments() {
  const edges = [];
  for (const roomData of Object.values(rooms)) {
    roomData.vertices.forEach((start, index) => {
      const end = roomData.vertices[(index + 1) % roomData.vertices.length];
      if (start.x !== end.x && start.z !== end.z) {
        throw new Error(`Non-orthogonal room edge in ${roomData.id}`);
      }
      if (start.x !== end.x || start.z !== end.z) edges.push({ roomId: roomData.id, start, end });
    });
  }
  const pointsByLine = new Map();
  for (const edge of edges) {
    const vertical = edge.start.x === edge.end.x;
    const constant = vertical ? edge.start.x : edge.start.z;
    const key = `${vertical ? 'v' : 'h'}:${constant}`;
    if (!pointsByLine.has(key)) pointsByLine.set(key, new Set());
    const points = pointsByLine.get(key);
    points.add(vertical ? edge.start.z : edge.start.x);
    points.add(vertical ? edge.end.z : edge.end.x);
  }
  const atomic = [];
  const seen = new Set();
  for (const edge of edges) {
    const vertical = edge.start.x === edge.end.x;
    const constant = vertical ? edge.start.x : edge.start.z;
    const key = `${vertical ? 'v' : 'h'}:${constant}`;
    const points = [...pointsByLine.get(key)].sort((a, b) => a - b);
    const low = Math.min(vertical ? edge.start.z : edge.start.x, vertical ? edge.end.z : edge.end.x);
    const high = Math.max(vertical ? edge.start.z : edge.start.x, vertical ? edge.end.z : edge.end.x);
    for (let index = 0; index < points.length - 1; index++) {
      const a = points[index], b = points[index + 1];
      if (a < low || b > high) continue;
      const signature = `${vertical ? 'v' : 'h'}:${constant}:${a}:${b}`;
      if (seen.has(signature)) continue;
      seen.add(signature);
      const adjacentRoomIds = [...new Set(edges.filter(candidate => {
        const candidateVertical = candidate.start.x === candidate.end.x;
        const candidateConstant = candidateVertical ? candidate.start.x : candidate.start.z;
        if (candidateVertical !== vertical || candidateConstant !== constant) return false;
        const candidateLow = Math.min(candidateVertical ? candidate.start.z : candidate.start.x, candidateVertical ? candidate.end.z : candidate.end.x);
        const candidateHigh = Math.max(candidateVertical ? candidate.start.z : candidate.start.x, candidateVertical ? candidate.end.z : candidate.end.x);
        return candidateLow <= a && candidateHigh >= b;
      }).map(candidate => candidate.roomId))];
      const start = vertical ? { x: constant, z: a } : { x: a, z: constant };
      const end = vertical ? { x: constant, z: b } : { x: b, z: constant };
      atomic.push({ start, end, adjacentRoomIds });
    }
  }
  atomic.sort((left, right) => {
    const leftVertical = left.start.x === left.end.x;
    const rightVertical = right.start.x === right.end.x;
    return Number(leftVertical) - Number(rightVertical)
      || (leftVertical ? left.start.x - right.start.x : left.start.z - right.start.z)
      || left.adjacentRoomIds.join('|').localeCompare(right.adjacentRoomIds.join('|'))
      || (leftVertical ? left.start.z - right.start.z : left.start.x - right.start.x);
  });
  const merged = [];
  for (const segment of atomic) {
    const previous = merged.at(-1);
    const vertical = segment.start.x === segment.end.x;
    const sameRooms = previous && previous.adjacentRoomIds.join('|') === segment.adjacentRoomIds.join('|')
      && (previous.start.x === previous.end.x) === vertical;
    const touches = sameRooms && (vertical
      ? previous.start.x === segment.start.x && previous.end.z === segment.start.z
      : previous.start.z === segment.start.z && previous.end.x === segment.start.x);
    if (touches) previous.end = segment.end;
    else merged.push(segment);
  }

  return merged.map((segment, index) => {
    const { start, end, adjacentRoomIds } = segment;
    const exterior = adjacentRoomIds.length === 1;
    let owner;
    let thicknessIntoRoomId;
    if (exterior) {
      owner = adjacentRoomIds[0];
    } else if (adjacentRoomIds.includes('kitchen')) {
      owner = 'kitchen';
      thicknessIntoRoomId = adjacentRoomIds.find(id => id !== 'kitchen');
    } else {
      owner = adjacentRoomIds[0];
      thicknessIntoRoomId = adjacentRoomIds[1];
    }
    let thicknessDirection = edgeRoomDirection(thicknessIntoRoomId ?? owner, start, end);
    if (exterior) thicknessDirection = { x: -thicknessDirection.x, z: -thicknessDirection.z };
    return {
      id: `wall-${index + 1}`,
      start: { ...start },
      end: { ...end },
      adjacentRoomIds,
      thicknessM: WALL_THICKNESS_M,
      owner,
      thicknessIntoRoomId: thicknessIntoRoomId ?? null,
      thicknessDirection,
      exterior
    };
  });
}

const wallSegments = buildWallSegments();

function segmentContainsInterval(segment, start, end) {
  const vertical = segment.start.x === segment.end.x;
  if (vertical !== (start.x === end.x)) return false;
  if (vertical && (start.x !== segment.start.x || end.x !== segment.start.x)) return false;
  if (!vertical && (start.z !== segment.start.z || end.z !== segment.start.z)) return false;
  const a = vertical ? start.z : start.x;
  const b = vertical ? end.z : end.x;
  const low = Math.min(vertical ? segment.start.z : segment.start.x, vertical ? segment.end.z : segment.end.x);
  const high = Math.max(vertical ? segment.start.z : segment.start.x, vertical ? segment.end.z : segment.end.x);
  return Math.min(a, b) >= low && Math.max(a, b) <= high;
}

function openingOn(start, end, id, fromRoomId, toRoomId, kind, interactive, source) {
  const segment = wallSegments.find(candidate => segmentContainsInterval(candidate, start, end)
    && candidate.adjacentRoomIds.includes(fromRoomId)
    && (toRoomId === null ? candidate.exterior : candidate.adjacentRoomIds.includes(toRoomId)));
  if (!segment) {
    throw new Error(`Opening ${id} does not lie on a wall shared by ${fromRoomId} and ${toRoomId ?? 'exterior'}`);
  }
  const vertical = segment.start.x === segment.end.x;
  const segmentLow = vertical
    ? Math.min(segment.start.z, segment.end.z)
    : Math.min(segment.start.x, segment.end.x);
  const requestedLow = vertical
    ? Math.min(start.z, end.z)
    : Math.min(start.x, end.x);
  const widthM = Math.hypot(end.x - start.x, end.z - start.z);
  if (!(widthM > 0) || widthM > Math.hypot(segment.end.x - segment.start.x, segment.end.z - segment.start.z)) {
    throw new RangeError(`Opening ${id} has an invalid width`);
  }
  return {
    id, wallSegmentId: segment.id,
    fromRoomId, toRoomId,
    offsetM: requestedLow - segmentLow,
    widthM, kind, interactive,
    source,
    status: source === kitchenModelSource ? 'modeled' : 'approximate'
  };
}

const openings = [
  openingOn({ x: -1.2, z: -1.2 }, { x: -1.2, z: -0.35 }, 'bathroom-door',
    'hall', 'bathroom', 'door', true, planSource),
  openingOn({ x: 4.75, z: -1.2 }, { x: 4.75, z: -0.4 }, 'wc-door',
    'hall', 'wc', 'door', true, planSource),
  openingOn({ x: -1.075, z: 0 }, { x: -0.225, z: 0 }, 'bedroom-main-door',
    'hall', 'bedroom-main', 'door', true, planSource),
  openingOn({ x: 3.675, z: 0.38 }, { x: 4.575, z: 0.38 }, 'bedroom-child-door',
    'hall', 'bedroom-child', 'door', true, planSource),
  openingOn(
    { x: room.entrance.x, z: room.entrance.z },
    { x: room.entrance.x + room.entrance.width, z: room.entrance.z },
    'kitchen-door',
    'hall', 'kitchen', 'door', true, kitchenModelSource),
  openingOn(
    { x: room.balcony.x, z: room.balcony.z },
    { x: room.balcony.x + room.balcony.width, z: room.balcony.z },
    'loggia-door',
    'kitchen', 'loggia', 'balcony-door', true, kitchenModelSource),
  openingOn(
    { x: room.glazing.x, z: room.balcony.z },
    { x: room.glazing.x + room.glazing.width, z: room.balcony.z },
    'kitchen-fixed-glazing',
    'kitchen', 'loggia', 'glazing', false, kitchenModelSource),
  openingOn({ x: 1.78, z: -1.6 }, { x: 2.68, z: -1.6 }, 'exterior-entry',
    'hall', null, 'external-door', false, planSource),
  openingOn({ x: -2.95, z: 5 }, { x: -2.5, z: 5 }, 'bedroom-main-window-1',
    'bedroom-main', null, 'window', false, planSource),
  openingOn({ x: -1.75, z: 5 }, { x: -0.85, z: 5 }, 'bedroom-main-window-2',
    'bedroom-main', null, 'window', false, planSource),
  openingOn({ x: 4.27, z: 5 }, { x: 6.07, z: 5 }, 'bedroom-child-window',
    'bedroom-child', null, 'window', false, planSource),
  openingOn({ x: 0, z: 6.29 }, { x: 3.2, z: 6.29 }, 'loggia-front-glazing',
    'loggia', null, 'glazing', false, planSource),
  openingOn({ x: 3.2, z: 5 }, { x: 3.2, z: 6.29 }, 'loggia-side-glazing',
    'loggia', null, 'glazing', false, planSource)
];

const solidAdjacencies = deepFreeze([
  { roomIds: ['bathroom', 'bedroom-main'], reason: 'bathroom/bedroom partition; no doorway' },
  { roomIds: ['bedroom-main', 'kitchen'], reason: 'former-wardrobe edge is a solid bedroom-side wall; no restored doorway' },
  { roomIds: ['kitchen', 'bedroom-child'], reason: 'kitchen/child-bedroom partition; access remains via hall extension' },
  { roomIds: ['wc', 'bedroom-child'], reason: 'WC/child-bedroom partition; no doorway' }
]);

export const apartment = {
  unit: 'm',
  axis: { x: 'right', z: 'down' },
  room,
  kitchenLayout,
  rooms,
  wallSegments,
  openings,
  solidAdjacencies,
  referenceAreas,
  measurements,
  notes: {
    contourConvention: 'Room vertices are conceptual nominal wall centerlines. The 0.12 m wall extends toward the non-kitchen room on kitchen boundaries and outward on exterior boundaries; non-kitchen clear spans therefore differ from nominal contour spans.',
    kitchenFloorDatum: 'layout y=0 datum versus observed board top y=0.008 m; clear modeled height to y=2.70 underside is 2.692 m.',
    formerWardrobe: 'The former 1.40 × 1.55 m, 1.99 m² wardrobe is reference data only. Its stepped edge is represented on the bedroom-main contour; no closet room, partition or door is restored.',
    furnitureAndDoorSwings: 'Opening positions are conceptual. Verify actual swing arcs and clearances against furniture and measured geometry in later scene tasks.',
    kitchenAudit: kitchenAuditNotes
  }
};

/** Return a room's nominal world-space contour bounds, before wall thickness. */
export function getRoomWorldBounds(roomId) {
  const roomData = rooms[roomId];
  return roomData ? boundsForVertices(roomData.vertices) : null;
}

/** Return the stable reusable display label for a room identifier. */
export function getRoomLabel(roomId) {
  return rooms[roomId]?.label ?? null;
}

/**
 * World-space wall centerline for architecture construction. Segment start/end
 * mark the kitchen-clear or nominal contour face; this shifts half the shared
 * thickness toward its declared side so every caller uses the same center.
 * @param {string} wallSegmentId
 * @returns {{start: Point2, end: Point2, thicknessM: number}|null}
 */
export function getWallCenterline(wallSegmentId) {
  const wall = wallSegments.find(segment => segment.id === wallSegmentId);
  if (!wall) return null;
  const half = wall.thicknessM / 2;
  const shift = {
    x: wall.thicknessDirection.x * half,
    z: wall.thicknessDirection.z * half
  };
  return {
    start: { x: wall.start.x + shift.x, z: wall.start.z + shift.z },
    end: { x: wall.end.x + shift.x, z: wall.end.z + shift.z },
    thicknessM: wall.thicknessM
  };
}

function pointInWallBand(position, wall) {
  const vertical = wall.start.x === wall.end.x;
  const along = vertical ? position.z : position.x;
  const segmentLow = vertical ? Math.min(wall.start.z, wall.end.z) : Math.min(wall.start.x, wall.end.x);
  const segmentHigh = vertical ? Math.max(wall.start.z, wall.end.z) : Math.max(wall.start.x, wall.end.x);
  const epsilon = 1e-8;
  if (along < segmentLow - epsilon || along > segmentHigh + epsilon) return false;
  const normalDistance = (position.x - wall.start.x) * wall.thicknessDirection.x
    + (position.z - wall.start.z) * wall.thicknessDirection.z;
  return normalDistance >= -epsilon && normalDistance <= wall.thicknessM + epsilon;
}

function openingContainsPointInWallBand(position, opening, wall) {
  const vertical = wall.start.x === wall.end.x;
  const segmentLow = vertical ? Math.min(wall.start.z, wall.end.z) : Math.min(wall.start.x, wall.end.x);
  const along = vertical ? position.z : position.x;
  const openLow = segmentLow + opening.offsetM;
  const openHigh = openLow + opening.widthM;
  return along >= openLow - 1e-8 && along <= openHigh + 1e-8 && pointInWallBand(position, wall);
}

/**
 * Keep the previous label only while the point is in the actual opening span
 * and its wall-thickness band. After crossing that band, ownership follows
 * the room polygon; the same rule applies in both directions.
 * @param {Point2} position
 * @param {DoorwayState} doorwayState
 * @returns {string|null}
 */
export function getRoomAt(position, doorwayState = { previousRoomId: '', crossedOpeningId: null }) {
  const previousRoomId = doorwayState?.previousRoomId ?? '';
  const candidates = Object.values(rooms).filter(roomData => pointInPolygon(position, roomData.vertices));
  const thresholdOpening = openings.find(opening => {
    if (!opening.interactive || opening.toRoomId === null) return false;
    if (opening.fromRoomId !== previousRoomId && opening.toRoomId !== previousRoomId) return false;
    const wall = wallSegments.find(segment => segment.id === opening.wallSegmentId);
    return wall && openingContainsPointInWallBand(position, opening, wall);
  });
  if (thresholdOpening) return previousRoomId;
  // A solid wall band is not a doorway. Do not assign its opposite room while
  // a caller is still inside that shared construction thickness.
  const sharedWallBand = wallSegments.find(wall => wall.adjacentRoomIds.length > 1
    && wall.adjacentRoomIds.includes(previousRoomId) && pointInWallBand(position, wall));
  if (sharedWallBand) return previousRoomId;
  if (candidates.some(candidate => candidate.id === previousRoomId)) return previousRoomId;
  const crossed = openings.find(opening => opening.id === doorwayState?.crossedOpeningId && opening.interactive);
  if (crossed && (candidates.some(candidate => candidate.id === crossed.fromRoomId)
    || candidates.some(candidate => candidate.id === crossed.toRoomId))) {
    const nextRoomId = crossed.fromRoomId === previousRoomId ? crossed.toRoomId : crossed.fromRoomId;
    if (candidates.some(candidate => candidate.id === nextRoomId)) return nextRoomId;
  }
  return candidates.length === 1 ? candidates[0].id : previousRoomId || null;
}

/**
 * Return source-separated room audit records. Plan estimates are room-relative
 * and never produce world deltas. Observations from a new source are separate
 * records; the static source/specification fields are not replaced.
 * @returns {MeasurementRecord[]}
 */
export function getMeasurementAudit() {
  return measurements.map(record => ({
    ...record,
    specified: record.specified ? { ...record.specified } : null,
    worldActual: record.worldActual ? { ...record.worldActual } : null,
    delta: record.delta ? { ...record.delta } : null,
    unresolved: [...record.unresolved]
  }));
}

/**
 * Add or refresh an observation made against the assembled walkthrough scene.
 * This intentionally has no browser storage: callers remeasure when the
 * corresponding Task 4/5 scene is assembled. `comparableSource` is provenance
 * for that observation, not permission to compare incompatible coordinate
 * frames.
 * @param {string} roomId
 * @param {string} measurementKey
 * @param {Bounds3} actual
 * @param {string} comparableSource
 * @returns {MeasurementRecord}
 */
export function recordMeasuredBounds(roomId, measurementKey, actual, comparableSource) {
  if (!rooms[roomId]) throw new RangeError(`Unknown room: ${roomId}`);
  if (typeof measurementKey !== 'string' || !measurementKey.trim()
    || typeof comparableSource !== 'string' || !comparableSource.trim() || !isBounds3(actual)) {
    throw new TypeError('measurementKey, observed source and finite Bounds3 actual are required');
  }
  if (actual.minX > actual.maxX || actual.minY > actual.maxY || actual.minZ > actual.maxZ) {
    throw new RangeError('Bounds3 minima must not exceed maxima');
  }
  const base = measurementSpecs.find(record => record.roomId === roomId
    && record.measurementKey === measurementKey);
  const sameObservationIndex = measurements.findIndex(record => record.roomId === roomId
    && record.measurementKey === measurementKey && record.observedSource === comparableSource);
  const sameObservation = sameObservationIndex >= 0 ? measurements[sameObservationIndex] : null;
  const priorObservation = sameObservation ?? base;
  const comparable = Boolean(base?.comparableToWorld
    && base.comparableSourceIdentities.includes(comparableSource) && base.specified);
  const record = {
    ...(priorObservation ?? {
      roomId,
      measurementKey,
      source: 'observed walkthrough scene bounds',
      sourceCoordinateSpace: 'world',
      specified: null,
      comparableToWorld: false,
      referenceAreaSqM: null,
      referenceDimensions: null,
      unresolved: []
    }),
    measurementKey,
    status: 'observed',
    observedSource: comparableSource,
    worldActual: freezeBounds(actual),
    comparableToWorld: comparable,
    comparableSourceIdentities: comparable ? base.comparableSourceIdentities : Object.freeze([]),
    delta: comparable
      ? freezeBounds(Object.fromEntries(Object.keys(base.specified).map(key => [key, actual[key] - base.specified[key]])))
      : null
  };
  if (sameObservationIndex >= 0) measurements[sameObservationIndex] = record;
  else measurements.push(record);
  return {
    ...record,
    specified: record.specified ? { ...record.specified } : null,
    worldActual: record.worldActual ? { ...record.worldActual } : null,
    delta: record.delta ? { ...record.delta } : null,
    unresolved: [...record.unresolved]
  };
}
