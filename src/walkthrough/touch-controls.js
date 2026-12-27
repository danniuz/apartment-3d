/** Independent analog movement and swipe-look pointer surfaces for the walkthrough. */
export function createTouchControls({ stick, lookSurface }) {
  const thumb = stick.querySelector('span');
  const pointers = new Map();
  let mode = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
  let modeChangeHandler = null;
  let movePointer = null, lookPointer = null;
  let moveX = 0, moveY = 0;
  const pendingLook = new Map();
  const deadZone = .12;
  document.documentElement.classList.toggle('touch-input-active', mode === 'touch');

  function setMode(next) {
    if (mode === next) return;
    reset();
    mode = next;
    document.documentElement.classList.toggle('touch-input-active', mode === 'touch');
    modeChangeHandler?.(mode);
  }
  function surfaceAt(event) {
    if (event.target.closest?.('.walk-back, .walk-caption, .walk-help, .walk-disclosure, .walk-fullscreen')) return null;
    const stickBounds = stick.getBoundingClientRect();
    if (event.clientX >= stickBounds.left && event.clientX <= stickBounds.right
      && event.clientY >= stickBounds.top && event.clientY <= stickBounds.bottom) return 'move';
    const lookBounds = lookSurface.getBoundingClientRect();
    if (event.clientX >= lookBounds.left && event.clientX <= lookBounds.right
      && event.clientY >= lookBounds.top && event.clientY <= lookBounds.bottom) return 'look';
    return null;
  }
  function pointerDown(event) {
    if (event.pointerType === 'mouse' && event.target.closest?.('.walk-fullscreen')) return;
    if (event.pointerType === 'touch') {
      setMode('touch');
      const kind = surfaceAt(event);
      if (!kind || (kind === 'move' && movePointer !== null)
        || (kind === 'look' && lookPointer !== null)) return;
      event.preventDefault();
      const target = event.target;
      if (target.setPointerCapture) target.setPointerCapture(event.pointerId);
      if (kind === 'move') {
        movePointer = event.pointerId;
        const bounds = stick.getBoundingClientRect();
        pointers.set(event.pointerId, { kind, target, originX: (bounds.left + bounds.right) / 2,
          originY: (bounds.top + bounds.bottom) / 2 });
        updateStick(event.pointerId, event.clientX, event.clientY);
      } else {
        lookPointer = event.pointerId;
        pendingLook.delete(event.pointerId);
        pointers.set(event.pointerId, { kind, target, x: event.clientX, y: event.clientY });
      }
    } else if (event.pointerType === 'mouse') {
      setMode('mouse');
    }
  }
  function updateStick(id, x, y) {
    const pointer = pointers.get(id);
    if (!pointer) return;
    const bounds = stick.getBoundingClientRect();
    const radius = Math.max(1, Math.min(bounds.width, bounds.height) * .38);
    let dx = (x - pointer.originX) / radius, dy = (y - pointer.originY) / radius;
    const length = Math.hypot(dx, dy);
    if (length > 1) { dx /= length; dy /= length; }
    moveX = dx;
    moveY = dy;
    thumb.style.transform = `translate(${dx * radius}px, ${dy * radius}px)`;
  }
  function pointerMove(event) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    if (pointer.kind === 'move') {
      updateStick(event.pointerId, event.clientX, event.clientY);
    } else {
      const previous = pendingLook.get(event.pointerId) ?? { x: 0, y: 0 };
      previous.x += event.clientX - pointer.x;
      previous.y += event.clientY - pointer.y;
      pendingLook.set(event.pointerId, previous);
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }
  }
  function endPointer(event) {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    pointers.delete(event.pointerId);
    if (pointer.kind === 'move') {
      movePointer = null;
      moveX = moveY = 0;
      thumb.style.transform = '';
    } else {
      lookPointer = null;
      if (event.type !== 'pointerup') pendingLook.delete(event.pointerId);
    }
  }
  function reset() {
    for (const [id, pointer] of pointers) {
      if (pointer.target.hasPointerCapture?.(id)) pointer.target.releasePointerCapture(id);
    }
    pointers.clear();
    pendingLook.clear();
    movePointer = lookPointer = null;
    moveX = moveY = 0;
    thumb.style.transform = '';
  }
  const onBlur = () => reset();
  const onVisibility = () => { if (document.hidden) reset(); };
  const onOrientation = () => reset();
  document.addEventListener('pointerdown', pointerDown, true);
  document.addEventListener('pointermove', pointerMove, true);
  document.addEventListener('pointerup', endPointer, true);
  document.addEventListener('pointercancel', endPointer, true);
  document.addEventListener('lostpointercapture', endPointer, true);
  window.addEventListener('blur', onBlur);
  window.addEventListener('orientationchange', onOrientation);
  window.addEventListener('resize', onOrientation);
  screen.orientation?.addEventListener('change', onOrientation);
  document.addEventListener('visibilitychange', onVisibility);

  return {
    isTouchMode: () => mode === 'touch',
    useDesktopInput: () => setMode('mouse'),
    onModeChange(handler) {
      modeChangeHandler = handler;
      return () => { if (modeChangeHandler === handler) modeChangeHandler = null; };
    },
    read() {
      if (mode !== 'touch') return { forward: 0, right: 0, magnitude: 0, lookX: 0, lookY: 0 };
      const length = Math.hypot(moveX, moveY);
      const magnitude = length <= deadZone ? 0 : Math.min(1, (length - deadZone) / (1 - deadZone));
      let lookX = 0, lookY = 0;
      for (const delta of pendingLook.values()) { lookX += delta.x; lookY += delta.y; }
      pendingLook.clear();
      const directionScale = length ? 1 / length : 0;
      return {
        forward: -moveY * directionScale,
        right: moveX * directionScale,
        magnitude, lookX, lookY
      };
    },
    reset,
    dispose() {
      reset();
      document.removeEventListener('pointerdown', pointerDown, true);
      document.removeEventListener('pointermove', pointerMove, true);
      document.removeEventListener('pointerup', endPointer, true);
      document.removeEventListener('pointercancel', endPointer, true);
      document.removeEventListener('lostpointercapture', endPointer, true);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('orientationchange', onOrientation);
      window.removeEventListener('resize', onOrientation);
      screen.orientation?.removeEventListener('change', onOrientation);
      document.removeEventListener('visibilitychange', onVisibility);
    }
  };
}
