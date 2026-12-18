import { inputState } from '../input/inputState';
import { createLocalKeyboardActions } from '../input/keyboardActions';
import { createConnectionView } from './connectionView';
import { createDpad } from './dpad';
import { createGamepadButtons } from './gamepadButtons';
import { createJoystick, type JoystickState } from './joystick';
import { createPovSurface } from './povSurface';

export interface LocalCameraSnapshot {
  leftStickX: number;
  leftStickY: number;
  rightStickX: number;
  rightStickY: number;
  povDeltaX: number;
  povDeltaY: number;
  /** Local camera yaw in degrees, driven by POV drag and right stick. */
  yaw: number;
  /** Local camera pitch in degrees, clamped to +/- 89. */
  pitch: number;
}

export interface ControllerView {
  element: HTMLElement;
  getLocalCameraSnapshot: () => LocalCameraSnapshot;
  destroy: () => void;
}

const POV_SENSITIVITY = 0.18; // degrees per CSS pixel
const STICK_YAW_SPEED = 150; // degrees per second at full deflection
const STICK_PITCH_SPEED = 110;
const MAX_PITCH = 89;
const STICK_INITIAL_STEP = 0.016; // one ~60 Hz frame credited immediately on activation

/**
 * Redesigned gamepad-style controller screen.
 * All interactions, camera rotation and key press/release simulation are local
 * only. No WebSocket connection or protocol messages exist at this stage.
 */
export function createControllerView(): ControllerView {
  const localCamera: LocalCameraSnapshot = {
    leftStickX: 0,
    leftStickY: 0,
    rightStickX: 0,
    rightStickY: 0,
    povDeltaX: 0,
    povDeltaY: 0,
    yaw: 0,
    pitch: 0,
  };

  const root = document.createElement('div');
  root.className = 'controller-view';

  const keyboardActions = createLocalKeyboardActions();

  const rotateCamera = (yawDelta: number, pitchDelta: number): void => {
    localCamera.yaw += yawDelta;
    localCamera.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, localCamera.pitch + pitchDelta));
  };

  const pov = createPovSurface({
    onLookDelta: (dx, dy) => {
      localCamera.povDeltaX += dx;
      localCamera.povDeltaY += dy;
      rotateCamera(dx * POV_SENSITIVITY, dy * POV_SENSITIVITY);
    },
  });

  const ui = document.createElement('div');
  ui.className = 'controller-ui';

  const trackLeftStick = (state: JoystickState): void => {
    localCamera.leftStickX = state.x;
    localCamera.leftStickY = state.y;
  };

  // Right stick rotates the local camera continuously while deflected.
  let lookFrame: number | null = null;
  let lastLookTick = 0;

  const isRightStickDeflected = (): boolean =>
    localCamera.rightStickX !== 0 || localCamera.rightStickY !== 0;

  const integrateStickLook = (now: number): void => {
    if (!isRightStickDeflected() || lastLookTick === 0) {
      lastLookTick = now;
      return;
    }
    const elapsed = Math.max(0, Math.min(0.05, (now - lastLookTick) / 1000));
    lastLookTick = now;
    if (elapsed > 0) {
      rotateCamera(
        localCamera.rightStickX * STICK_YAW_SPEED * elapsed,
        localCamera.rightStickY * STICK_PITCH_SPEED * elapsed,
      );
    }
  };

  const stopStickLookLoop = (): void => {
    if (lookFrame !== null) {
      cancelAnimationFrame(lookFrame);
      lookFrame = null;
    }
    lastLookTick = 0;
  };

  const tickStickLook = (now: number): void => {
    integrateStickLook(now);
    if (isRightStickDeflected()) {
      lookFrame = requestAnimationFrame(tickStickLook);
    } else {
      lookFrame = null;
    }
  };

  const trackRightStick = (state: JoystickState): void => {
    const now = performance.now();
    const wasDeflected = isRightStickDeflected();
    if (wasDeflected) integrateStickLook(now);

    localCamera.rightStickX = state.x;
    localCamera.rightStickY = state.y;
    const isDeflected = isRightStickDeflected();

    if (isDeflected) {
      if (!wasDeflected) {
        // Immediate response so even a single drag updates the camera view.
        rotateCamera(
          state.x * STICK_YAW_SPEED * STICK_INITIAL_STEP,
          state.y * STICK_PITCH_SPEED * STICK_INITIAL_STEP,
        );
      }
      lastLookTick = now;
      if (lookFrame === null) lookFrame = requestAnimationFrame(tickStickLook);
    } else if (wasDeflected) {
      stopStickLookLoop();
    }
  };

  const leftStick = createJoystick({
    id: 'stick:left',
    side: 'left',
    label: 'L',
    onChange: trackLeftStick,
  });

  const rightStick = createJoystick({
    id: 'stick:right',
    side: 'right',
    label: 'R',
    onChange: trackRightStick,
  });

  const dpad = createDpad();
  const connection = createConnectionView();

  const toggleFullscreen = (): void => {
    if (document.fullscreenElement) {
      const exit = document.exitFullscreen?.();
      if (exit) void exit.catch(() => undefined);
      return;
    }
    const request = document.documentElement.requestFullscreen?.();
    if (request) void request.catch(() => undefined);
  };

  // Local safety: clear every control and recentre sticks / camera tracking.
  const releaseLocalControls = (): void => {
    inputState.releaseAll();
    stopStickLookLoop();
    leftStick.reset();
    rightStick.reset();
    pov.reset();
    localCamera.leftStickX = 0;
    localCamera.leftStickY = 0;
    localCamera.rightStickX = 0;
    localCamera.rightStickY = 0;
    localCamera.povDeltaX = 0;
    localCamera.povDeltaY = 0;
    localCamera.yaw = 0;
    localCamera.pitch = 0;
  };

  const gamepad = createGamepadButtons({
    onSettings: () => {
      releaseLocalControls();
      connection.openPanel();
    },
    onFullscreen: toggleFullscreen,
    onReset: () => releaseLocalControls(),
  });

  ui.append(
    leftStick.element,
    rightStick.element,
    gamepad.shoulders,
    dpad.element,
    gamepad.faceCluster,
    gamepad.actionStack,
    gamepad.systemRow,
  );

  root.append(pov.element, ui, connection.panelLayer);

  const onVisibilityChange = (): void => {
    if (document.hidden) releaseLocalControls();
  };
  const onPageHide = (): void => releaseLocalControls();
  const onWindowBlur = (): void => releaseLocalControls();

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('blur', onWindowBlur);

  return {
    element: root,
    getLocalCameraSnapshot: () => {
      if (isRightStickDeflected()) integrateStickLook(performance.now());
      return { ...localCamera };
    },
    destroy: () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('blur', onWindowBlur);
      releaseLocalControls();
      leftStick.destroy();
      rightStick.destroy();
      dpad.destroy();
      gamepad.destroy();
      pov.destroy();
      connection.destroy();
      keyboardActions.destroy();
      root.remove();
    },
  };
}
