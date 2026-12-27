import * as THREE from 'three';
import { getRoomAt, getRoomLabel } from './apartment-layout.js';

const RADIUS = .20;
const MARGIN = .025;
const EYE_HEIGHT = 1.62;
const WALK_SPEED = 1.75;
const TURN_SPEED = 1.6;
const LOOK_SPEED = 1.35;
const MAX_STEP = .035;
const MOVEMENT_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);

function pointSegmentDistanceSquared(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const lengthSquared = dx * dx + dz * dz;
  const t = lengthSquared ? THREE.MathUtils.clamp(((px - ax) * dx + (pz - az) * dz) / lengthSquared, 0, 1) : 0;
  return (px - (ax + t * dx)) ** 2 + (pz - (az + t * dz)) ** 2;
}

function segmentIntersectsRect(ax, az, bx, bz, halfX, halfZ) {
  let low = 0, high = 1;
  for (const [start, delta, half] of [[ax, bx - ax, halfX], [az, bz - az, halfZ]]) {
    if (Math.abs(delta) < 1e-10) {
      if (start < -half || start > half) return false;
      continue;
    }
    let a = (-half - start) / delta, b = (half - start) / delta;
    if (a > b) [a, b] = [b, a];
    low = Math.max(low, a);
    high = Math.min(high, b);
    if (low > high) return false;
  }
  return true;
}

function sweptCircleHitsObstacle(from, to, obstacle, radius) {
  const obb = obstacle.obb;
  const centerX = obb ? obb.centerX : (obstacle.minX + obstacle.maxX) / 2;
  const centerZ = obb ? obb.centerZ : (obstacle.minZ + obstacle.maxZ) / 2;
  const angle = obb?.rotationY ?? 0;
  const c = Math.cos(angle), s = Math.sin(angle);
  const local = point => {
    const dx = point.x - centerX, dz = point.z - centerZ;
    return { x: dx * c - dz * s, z: dx * s + dz * c };
  };
  const a = local(from), b = local(to);
  const halfX = obb?.halfWidth ?? (obstacle.maxX - obstacle.minX) / 2;
  const halfZ = obb?.halfDepth ?? (obstacle.maxZ - obstacle.minZ) / 2;
  if (segmentIntersectsRect(a.x, a.z, b.x, b.z, halfX, halfZ)) return true;
  const edges = [
    [-halfX, -halfZ, halfX, -halfZ], [halfX, -halfZ, halfX, halfZ],
    [halfX, halfZ, -halfX, halfZ], [-halfX, halfZ, -halfX, -halfZ]
  ];
  let minimum = Infinity;
  for (const [x, z] of [[a.x, a.z], [b.x, b.z]]) {
    const nearestX = THREE.MathUtils.clamp(x, -halfX, halfX);
    const nearestZ = THREE.MathUtils.clamp(z, -halfZ, halfZ);
    minimum = Math.min(minimum, (x - nearestX) ** 2 + (z - nearestZ) ** 2);
  }
  for (const [x1, z1, x2, z2] of edges) {
    minimum = Math.min(minimum, pointSegmentDistanceSquared(x1, z1, a.x, a.z, b.x, b.z));
    minimum = Math.min(minimum, pointSegmentDistanceSquared(a.x, a.z, x1, z1, x2, z2));
  }
  return minimum <= radius * radius;
}

/** Exact swept-disc collision against the registry's AABBs and oriented boxes. */
export function isMovementBlocked(from, to, obstacles, radius = RADIUS, margin = MARGIN) {
  const padding = radius + margin;
  const sweepMinX = Math.min(from.x, to.x) - padding;
  const sweepMaxX = Math.max(from.x, to.x) + padding;
  const sweepMinZ = Math.min(from.z, to.z) - padding;
  const sweepMaxZ = Math.max(from.z, to.z) + padding;
  for (const obstacle of obstacles.values()) {
    if (obstacle.maxY <= 0 || obstacle.minY >= EYE_HEIGHT) continue;
    if (sweepMaxX < obstacle.minX || sweepMinX > obstacle.maxX
      || sweepMaxZ < obstacle.minZ || sweepMinZ > obstacle.maxZ) continue;
    if (sweptCircleHitsObstacle(from, to, obstacle, padding)) return true;
  }
  return false;
}

export function createNavigation({ camera, canvas, obstacles, apartment, touchControls, onRoomChange, onHelpChange }) {
  let yaw = Math.PI, pitch = -.06, locked = false, lockDenied = false, dragging = false;
  let lastPointerX = 0, lastPointerY = 0, roomId = 'hall', mousePointerId = null;
  const pressed = new Set();
  const pendingTap = new Set();
  const heldDuringPress = new Set();
  const baseHelp = 'Клик — захват мыши · WASD — ходьба · стрелки/мышь — обзор · Esc — выход';
  const touchHelp = 'Слева — движение · справа — обзор';
  const idleHelp = () => touchControls?.isTouchMode() ? touchHelp : baseHelp;
  let lastHelp = '';
  const setHelp = text => {
    if (touchControls?.isTouchMode()) text = touchHelp;
    if (text === lastHelp) return;
    lastHelp = text;
    onHelpChange?.(text);
  };
  const focusAllowed = () => locked || document.activeElement === canvas;

  function updateRoom(nextPosition, previousPosition) {
    const previousRoomId = roomId;
    const crossedOpening = apartment.openings.find(opening => {
      if (!opening.interactive) return false;
      const wall = apartment.wallSegments.find(item => item.id === opening.wallSegmentId);
      if (!wall) return false;
      const vertical = wall.start.x === wall.end.x;
      const oldAcross = vertical ? previousPosition.x - wall.start.x : previousPosition.z - wall.start.z;
      const newAcross = vertical ? nextPosition.x - wall.start.x : nextPosition.z - wall.start.z;
      const fromSide = oldAcross * newAcross <= 0;
      const along = vertical ? nextPosition.z : nextPosition.x;
      const low = (vertical ? Math.min(wall.start.z, wall.end.z) : Math.min(wall.start.x, wall.end.x)) + opening.offsetM;
      return fromSide && along >= low && along <= low + opening.widthM;
    });
    const next = getRoomAt(nextPosition, {
      previousRoomId, crossedOpeningId: crossedOpening?.id ?? null
    });
    if (next && next !== previousRoomId) {
      roomId = next;
      onRoomChange?.(getRoomLabel(roomId) ?? roomId);
    }
  }

  function look(dx, dy, yawScale = .0022, pitchScale = .0018) {
    yaw -= dx * yawScale;
    pitch = THREE.MathUtils.clamp(pitch - dy * pitchScale, -.72, .72);
  }

  function syncCameraOrientation() {
    camera.position.y = EYE_HEIGHT;
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
    camera.updateMatrixWorld(true);
  }

  function moveDistance(forwardInput, rightInput, distance) {
    const forwardX = -Math.sin(yaw), forwardZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
    const moveX = forwardX * forwardInput + rightX * rightInput;
    const moveZ = forwardZ * forwardInput + rightZ * rightInput;
    const length = Math.hypot(moveX, moveZ);
    if (!length || distance <= 0) return;
    const count = Math.max(1, Math.ceil(distance / MAX_STEP));
    for (let index = 0; index < count; index++) {
      const stepX = moveX / length * distance / count;
      const stepZ = moveZ / length * distance / count;
      const from = { x: camera.position.x, z: camera.position.z };
      const diagonal = { x: from.x + stepX, z: from.z + stepZ };
      if (!isMovementBlocked(from, diagonal, obstacles)) {
        camera.position.x = diagonal.x;
        camera.position.z = diagonal.z;
        continue;
      }
      const xOnly = { x: from.x + stepX, z: from.z };
      if (!isMovementBlocked(from, xOnly, obstacles)) camera.position.x = xOnly.x;
      const zFrom = { x: camera.position.x, z: camera.position.z };
      const zOnly = { x: zFrom.x, z: zFrom.z + stepZ };
      if (!isMovementBlocked(zFrom, zOnly, obstacles)) camera.position.z = zOnly.z;
    }
  }

  function keydown(event) {
    if (event.code === 'Escape') {
      if (locked) document.exitPointerLock();
      else if (document.activeElement === canvas) canvas.blur();
      pressed.clear();
      pendingTap.clear();
      heldDuringPress.clear();
      touchControls?.reset();
      return;
    }
    if (!focusAllowed()) return;
    const supported = MOVEMENT_KEYS.has(event.code) || event.code.startsWith('Arrow');
    if (!supported) return;
    if (touchControls?.isTouchMode()) {
      if (event.repeat) return;
      touchControls.useDesktopInput();
    }
    event.preventDefault();
    pressed.add(event.code);
    if (!event.repeat && MOVEMENT_KEYS.has(event.code)) heldDuringPress.delete(event.code);
    if (!event.repeat && event.code.startsWith('Arrow')) {
      if (event.code === 'ArrowLeft') yaw += Math.PI / 24;
      if (event.code === 'ArrowRight') yaw -= Math.PI / 24;
      if (event.code === 'ArrowUp') pitch = THREE.MathUtils.clamp(pitch + Math.PI / 24, -.72, .72);
      if (event.code === 'ArrowDown') pitch = THREE.MathUtils.clamp(pitch - Math.PI / 24, -.72, .72);
    }
  }
  function keyup(event) {
    const wasPressed = pressed.delete(event.code);
    if (MOVEMENT_KEYS.has(event.code)) {
      if (wasPressed && focusAllowed() && !heldDuringPress.has(event.code)) {
        pendingTap.add(event.code);
      }
      heldDuringPress.delete(event.code);
    }
  }
  function pointerdown(event) {
    if (event.button !== 0 || event.pointerType !== 'mouse') return;
    mousePointerId = event.pointerId;
    canvas.focus({ preventScroll: true });
    dragging = !locked;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    if (typeof canvas.requestPointerLock === 'function') {
      try {
        const request = canvas.requestPointerLock();
        request?.catch?.(() => {
          if (touchControls?.isTouchMode()) return;
          lockDenied = true;
          setHelp('Захват указателя запрещён; перетащите мышь для обзора, клавиши работают при фокусе сцены.');
        });
      } catch {
        if (touchControls?.isTouchMode()) return;
        lockDenied = true;
        setHelp('Захват указателя запрещён; перетащите мышь для обзора, клавиши работают при фокусе сцены.');
      }
    } else {
      if (touchControls?.isTouchMode()) return;
      lockDenied = true;
      setHelp('Pointer Lock не поддерживается; перетащите мышь для обзора, клавиши работают при фокусе сцены.');
    }
  }
  function pointermove(event) {
    if (locked) {
      if (event.pointerType === 'mouse') look(event.movementX, event.movementY);
      return;
    }
    if (event.pointerId !== mousePointerId) return;
    if (dragging && document.activeElement === canvas) {
      look(event.clientX - lastPointerX, event.clientY - lastPointerY);
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
    }
  }
  function pointerup(event) {
    if (event.pointerId !== mousePointerId) return;
    dragging = false;
    mousePointerId = null;
  }
  function lockchange() {
    const pointerLockAcquired = document.pointerLockElement === canvas;
    locked = pointerLockAcquired && !touchControls?.isTouchMode();
    if (pointerLockAcquired && touchControls?.isTouchMode()) document.exitPointerLock();
    if (!touchControls?.isTouchMode()) lockDenied = false;
    pressed.clear();
    pendingTap.clear();
    heldDuringPress.clear();
    if (!touchControls?.isTouchMode()) touchControls?.reset();
    setHelp(locked ? 'WASD — движение · мышь — обзор · Esc — отпустить мышь' : idleHelp());
  }
  function lockerror() {
    locked = false;
    if (touchControls?.isTouchMode()) {
      lockDenied = false;
      dragging = false;
      mousePointerId = null;
      return;
    }
    lockDenied = !touchControls?.isTouchMode();
    pressed.clear();
    pendingTap.clear();
    heldDuringPress.clear();
    touchControls?.reset();
    if (!touchControls?.isTouchMode()) {
      setHelp('Захват указателя запрещён; перетащите мышь для обзора, клавиши работают при фокусе сцены.');
    }
  }
  function blur() {
    pressed.clear();
    pendingTap.clear();
    heldDuringPress.clear();
    dragging = false;
    touchControls?.reset();
  }
  const unsubscribeModeChange = touchControls?.onModeChange(mode => {
    pressed.clear();
    pendingTap.clear();
    heldDuringPress.clear();
    if (mode === 'touch') {
      dragging = false;
      mousePointerId = null;
      lockDenied = false;
      if (locked || document.pointerLockElement === canvas) document.exitPointerLock();
      locked = false;
    }
    setHelp(idleHelp());
  });
  canvas.addEventListener('pointerdown', pointerdown);
  document.addEventListener('pointermove', pointermove);
  document.addEventListener('pointerup', pointerup);
  document.addEventListener('keydown', keydown);
  document.addEventListener('keyup', keyup);
  document.addEventListener('pointerlockchange', lockchange);
  document.addEventListener('pointerlockerror', lockerror);
  window.addEventListener('blur', blur);
  canvas.addEventListener('blur', blur);
  onRoomChange?.(getRoomLabel(roomId));

  function update(delta) {
    const dt = Math.min(.05, Math.max(0, delta));
    const oldPosition = { x: camera.position.x, z: camera.position.z };
    const isActive = focusAllowed() && !touchControls?.isTouchMode();
    if (isActive) {
      for (const code of MOVEMENT_KEYS) {
        if (pressed.has(code)) heldDuringPress.add(code);
      }
      if (pressed.has('ArrowLeft')) yaw += TURN_SPEED * dt;
      if (pressed.has('ArrowRight')) yaw -= TURN_SPEED * dt;
      if (pressed.has('ArrowUp')) pitch = THREE.MathUtils.clamp(pitch + LOOK_SPEED * dt, -.72, .72);
      if (pressed.has('ArrowDown')) pitch = THREE.MathUtils.clamp(pitch - LOOK_SPEED * dt, -.72, .72);
      const forwardInput = (pressed.has('KeyW') ? 1 : 0) - (pressed.has('KeyS') ? 1 : 0);
      const rightInput = (pressed.has('KeyD') ? 1 : 0) - (pressed.has('KeyA') ? 1 : 0);
      if (forwardInput || rightInput) moveDistance(forwardInput, rightInput, WALK_SPEED * dt);
      if (pendingTap.size) {
        const tapForward = (pendingTap.has('KeyW') ? 1 : 0) - (pendingTap.has('KeyS') ? 1 : 0);
        const tapRight = (pendingTap.has('KeyD') ? 1 : 0) - (pendingTap.has('KeyA') ? 1 : 0);
        if (tapForward || tapRight) moveDistance(tapForward, tapRight, .10);
        pendingTap.clear();
      }
    }
    if (touchControls) {
      const input = touchControls.read();
      if (input.magnitude > 0) {
        moveDistance(input.forward, input.right, WALK_SPEED * dt * input.magnitude);
      }
      if (input.lookX || input.lookY) look(input.lookX, input.lookY, .0085, .005);
    }
    updateRoom({ x: camera.position.x, z: camera.position.z }, oldPosition);
    syncCameraOrientation();
    setHelp(locked ? 'WASD — движение · мышь — обзор · Esc — отпустить мышь'
        : lockDenied
          ? 'WASD — ходьба · мышь/стрелки — обзор · Esc — снять фокус'
          : idleHelp());
  }

  return {
    update,
    dispose() {
      canvas.removeEventListener('pointerdown', pointerdown);
      document.removeEventListener('pointermove', pointermove);
      document.removeEventListener('pointerup', pointerup);
      document.removeEventListener('keydown', keydown);
      document.removeEventListener('keyup', keyup);
      document.removeEventListener('pointerlockchange', lockchange);
      document.removeEventListener('pointerlockerror', lockerror);
      window.removeEventListener('blur', blur);
      canvas.removeEventListener('blur', blur);
      unsubscribeModeChange?.();
      touchControls?.dispose();
    }
  };
}
