import { inputState } from '../input/inputState';

export interface JoystickState {
  /** Normalized direction (-1..1) with dead zone applied. */
  x: number;
  y: number;
  /** 0..1 after dead-zone remapping. */
  magnitude: number;
  active: boolean;
}

export interface JoystickOptions {
  /** Unique control ID in the central input state, e.g. stick:left. */
  id: string;
  side: 'left' | 'right';
  /** Visible thumbstick label, e.g. L or R. */
  label: string;
  /** Local-only state callback. Does not send anything. */
  onChange?: (state: JoystickState) => void;
}

export interface JoystickView {
  element: HTMLElement;
  reset: () => void;
  destroy: () => void;
}

const DEAD_ZONE = 0.14;

/**
 * Local-only analog stick with visual drag, clamping, dead zone and recentre.
 * Each instance tracks its own pointer ID and central input-state entry.
 * No network messages are produced or defined here.
 */
export function createJoystick(options: JoystickOptions): JoystickView {
  const root = document.createElement('div');
  root.className = `joystick joystick--${options.side}`;
  root.dataset.control = options.id;
  root.setAttribute('role', 'group');
  root.setAttribute(
    'aria-label',
    options.side === 'left' ? 'Left analog stick — movement' : 'Right analog stick — camera',
  );
  root.innerHTML = `
    <div class="joystick__base">
      <svg class="joystick__arrows" viewBox="0 0 100 100" aria-hidden="true">
        <path d="M50 7l4.5 7h-9z" />
        <path d="M50 93l-4.5-7h9z" />
        <path d="M7 50l7-4.5v9z" />
        <path d="M93 50l-7 4.5v-9z" />
      </svg>
      <div class="joystick__knob" aria-hidden="true">
        <span class="joystick__letter">${options.label}</span>
      </div>
    </div>
  `;

  const base = root.querySelector<HTMLElement>('.joystick__base');
  const knob = root.querySelector<HTMLElement>('.joystick__knob');
  if (!base || !knob) throw new Error('Joystick markup failed to initialise');

  let activePointerId: number | null = null;
  let state: JoystickState = { x: 0, y: 0, magnitude: 0, active: false };

  const emit = (): void => {
    options.onChange?.({ ...state });
  };

  const updateFromPointer = (clientX: number, clientY: number): void => {
    const rect = base.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    // Knob is 42% of the base diameter, so travel is (50% - 21%) of the width.
    const maxTravel = Math.max(1, rect.width * 0.29 - 4);

    let dx = clientX - centerX;
    let dy = clientY - centerY;
    const distance = Math.hypot(dx, dy);
    const clamped = Math.min(distance, maxTravel);

    let unitX = 0;
    let unitY = 0;
    if (distance > 0.0001) {
      dx = (dx / distance) * clamped;
      dy = (dy / distance) * clamped;
      unitX = dx / clamped;
      unitY = dy / clamped;
    }

    knob.style.transform = `translate(${dx}px, ${dy}px)`;

    const raw = clamped / maxTravel;
    let magnitude = 0;
    if (raw > DEAD_ZONE) {
      magnitude = (raw - DEAD_ZONE) / (1 - DEAD_ZONE);
    }

    state = {
      x: unitX * magnitude,
      y: unitY * magnitude,
      magnitude,
      active: magnitude > 0,
    };
    emit();
  };

  const press = (event: PointerEvent): void => {
    if (activePointerId !== null) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    activePointerId = event.pointerId;
    try {
      base.setPointerCapture(event.pointerId);
    } catch {
      // Capture may fail if the pointer already ended.
    }
    root.classList.add('is-active');
    inputState.press(options.id);
    updateFromPointer(event.clientX, event.clientY);
  };

  const reset = (pointerId?: number): void => {
    if (activePointerId === null) return;
    if (pointerId !== undefined && pointerId !== activePointerId) return;
    const capturedId = activePointerId;
    activePointerId = null;
    if (base.hasPointerCapture(capturedId)) {
      base.releasePointerCapture(capturedId);
    }
    root.classList.remove('is-active');
    knob.style.transform = '';
    state = { x: 0, y: 0, magnitude: 0, active: false };
    inputState.release(options.id);
    emit();
  };

  const onPointerDown = (event: PointerEvent): void => press(event);
  const onPointerMove = (event: PointerEvent): void => {
    if (event.pointerId !== activePointerId) return;
    event.preventDefault();
    updateFromPointer(event.clientX, event.clientY);
  };
  const onPointerUp = (event: PointerEvent): void => reset(event.pointerId);
  const onPointerCancel = (event: PointerEvent): void => reset(event.pointerId);
  const onLostPointerCapture = (event: PointerEvent): void => reset(event.pointerId);
  const onContextMenu = (event: Event): void => event.preventDefault();

  base.addEventListener('pointerdown', onPointerDown);
  base.addEventListener('pointermove', onPointerMove);
  base.addEventListener('pointerup', onPointerUp);
  base.addEventListener('pointercancel', onPointerCancel);
  base.addEventListener('lostpointercapture', onLostPointerCapture);
  base.addEventListener('contextmenu', onContextMenu);

  return {
    element: root,
    reset: () => reset(),
    destroy: () => {
      reset();
      base.removeEventListener('pointerdown', onPointerDown);
      base.removeEventListener('pointermove', onPointerMove);
      base.removeEventListener('pointerup', onPointerUp);
      base.removeEventListener('pointercancel', onPointerCancel);
      base.removeEventListener('lostpointercapture', onLostPointerCapture);
      base.removeEventListener('contextmenu', onContextMenu);
    },
  };
}
