import { inputState } from './inputState';

export interface HoldControlOptions {
  /** Called whenever this control is pressed or released locally. */
  onChange?: (pressed: boolean) => void;
}

/**
 * Local-only press/hold binding for one control element.
 * Tracks one pointer per control so multiple fingers can press different controls at once.
 * Sends nothing over the network.
 */
export function bindHoldControl(
  element: HTMLElement,
  controlId: string,
  options: HoldControlOptions = {},
): () => void {
  let activePointerId: number | null = null;

  const applyPressed = (pressed: boolean): void => {
    element.classList.toggle('is-pressed', pressed);
    element.setAttribute('aria-pressed', String(pressed));
    options.onChange?.(pressed);
  };

  const press = (pointerId: number): void => {
    if (activePointerId !== null) return;
    activePointerId = pointerId;
    try {
      element.setPointerCapture(pointerId);
    } catch {
      // Pointer capture can fail if the pointer ended before capture was set.
    }
    inputState.press(controlId);
    applyPressed(true);
  };

  const release = (pointerId?: number): void => {
    if (activePointerId === null) return;
    if (pointerId !== undefined && pointerId !== activePointerId) return;
    const capturedId = activePointerId;
    activePointerId = null;
    if (element.hasPointerCapture(capturedId)) {
      element.releasePointerCapture(capturedId);
    }
    inputState.release(controlId);
    applyPressed(false);
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    press(event.pointerId);
  };

  const onPointerUp = (event: PointerEvent): void => release(event.pointerId);
  const onPointerCancel = (event: PointerEvent): void => release(event.pointerId);
  const onLostPointerCapture = (event: PointerEvent): void => release(event.pointerId);
  const onContextMenu = (event: Event): void => event.preventDefault();

  element.addEventListener('pointerdown', onPointerDown);
  element.addEventListener('pointerup', onPointerUp);
  element.addEventListener('pointercancel', onPointerCancel);
  element.addEventListener('lostpointercapture', onLostPointerCapture);
  element.addEventListener('contextmenu', onContextMenu);

  const unsubscribe = inputState.subscribe((held) => {
    // Safety net: if the central state was cleared, make visuals match.
    if (!held.has(controlId) && activePointerId !== null) {
      activePointerId = null;
      applyPressed(false);
    }
  });

  return () => {
    release();
    unsubscribe();
    element.removeEventListener('pointerdown', onPointerDown);
    element.removeEventListener('pointerup', onPointerUp);
    element.removeEventListener('pointercancel', onPointerCancel);
    element.removeEventListener('lostpointercapture', onLostPointerCapture);
    element.removeEventListener('contextmenu', onContextMenu);
  };
}
