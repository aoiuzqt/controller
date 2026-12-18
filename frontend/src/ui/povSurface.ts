import { inputState } from '../input/inputState';

export interface PovDelta {
  x: number;
  y: number;
}

export interface PovSurfaceOptions {
  /** Local-only relative look delta callback. Does not send anything. */
  onLookDelta?: (dx: number, dy: number) => void;
}

export interface PovSurfaceView {
  element: HTMLElement;
  getPendingDelta(): PovDelta;
  consumeDelta(): PovDelta;
  reset: () => void;
  destroy: () => void;
}

const CONTROL_ID = 'pov';

/**
 * Full-screen interactive camera-look surface.
 * Tracks relative drag movement for one pointer at a time, captures that
 * pointer so drags can pass over other controls, and stores local deltas.
 * No network messages are produced or defined here.
 */
export function createPovSurface(options: PovSurfaceOptions = {}): PovSurfaceView {
  const element = document.createElement('div');
  element.className = 'pov-surface';
  element.dataset.control = CONTROL_ID;
  element.setAttribute('role', 'region');
  element.setAttribute('aria-label', 'Camera look touch surface');

  let activePointerId: number | null = null;
  let lastX = 0;
  let lastY = 0;
  let pendingX = 0;
  let pendingY = 0;

  const press = (event: PointerEvent): void => {
    if (activePointerId !== null) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    activePointerId = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      // Capture may fail if the pointer already ended.
    }
    element.classList.add('is-active');
    inputState.press(CONTROL_ID);
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (event.pointerId !== activePointerId) return;
    event.preventDefault();
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    if (dx === 0 && dy === 0) return;
    pendingX += dx;
    pendingY += dy;
    options.onLookDelta?.(dx, dy);
  };

  const release = (pointerId?: number): void => {
    if (activePointerId === null) return;
    if (pointerId !== undefined && pointerId !== activePointerId) return;
    const capturedId = activePointerId;
    activePointerId = null;
    if (element.hasPointerCapture(capturedId)) {
      element.releasePointerCapture(capturedId);
    }
    element.classList.remove('is-active');
    inputState.release(CONTROL_ID);
  };

  const onPointerUp = (event: PointerEvent): void => release(event.pointerId);
  const onPointerCancel = (event: PointerEvent): void => release(event.pointerId);
  const onLostPointerCapture = (event: PointerEvent): void => release(event.pointerId);
  const onContextMenu = (event: Event): void => event.preventDefault();

  element.addEventListener('pointerdown', press);
  element.addEventListener('pointermove', onPointerMove);
  element.addEventListener('pointerup', onPointerUp);
  element.addEventListener('pointercancel', onPointerCancel);
  element.addEventListener('lostpointercapture', onLostPointerCapture);
  element.addEventListener('contextmenu', onContextMenu);

  return {
    element,
    getPendingDelta: () => ({ x: pendingX, y: pendingY }),
    consumeDelta: () => {
      const delta = { x: pendingX, y: pendingY };
      pendingX = 0;
      pendingY = 0;
      return delta;
    },
    reset: () => {
      release();
      pendingX = 0;
      pendingY = 0;
    },
    destroy: () => {
      release();
      pendingX = 0;
      pendingY = 0;
      element.removeEventListener('pointerdown', press);
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointerup', onPointerUp);
      element.removeEventListener('pointercancel', onPointerCancel);
      element.removeEventListener('lostpointercapture', onLostPointerCapture);
      element.removeEventListener('contextmenu', onContextMenu);
    },
  };
}
