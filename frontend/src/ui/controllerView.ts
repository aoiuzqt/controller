import { inputState } from '../input/inputState';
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
}

export interface ControllerView {
  element: HTMLElement;
  getLocalCameraSnapshot: () => LocalCameraSnapshot;
  destroy: () => void;
}

/**
 * Redesigned gamepad-style controller screen.
 * All interactions and camera-delta tracking are local only. No WebSocket
 * connection or protocol messages exist at this stage.
 */
export function createControllerView(): ControllerView {
  const localCamera: LocalCameraSnapshot = {
    leftStickX: 0,
    leftStickY: 0,
    rightStickX: 0,
    rightStickY: 0,
    povDeltaX: 0,
    povDeltaY: 0,
  };

  const root = document.createElement('div');
  root.className = 'controller-view';

  const pov = createPovSurface({
    onLookDelta: (dx, dy) => {
      localCamera.povDeltaX += dx;
      localCamera.povDeltaY += dy;
    },
  });

  const ui = document.createElement('div');
  ui.className = 'controller-ui';

  const trackStick = (side: 'left' | 'right') => (state: JoystickState): void => {
    if (side === 'left') {
      localCamera.leftStickX = state.x;
      localCamera.leftStickY = state.y;
    } else {
      localCamera.rightStickX = state.x;
      localCamera.rightStickY = state.y;
    }
  };

  const leftStick = createJoystick({
    id: 'stick:left',
    side: 'left',
    label: 'L',
    onChange: trackStick('left'),
  });

  const rightStick = createJoystick({
    id: 'stick:right',
    side: 'right',
    label: 'R',
    onChange: trackStick('right'),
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
    leftStick.reset();
    rightStick.reset();
    pov.reset();
    localCamera.leftStickX = 0;
    localCamera.leftStickY = 0;
    localCamera.rightStickX = 0;
    localCamera.rightStickY = 0;
    localCamera.povDeltaX = 0;
    localCamera.povDeltaY = 0;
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
    getLocalCameraSnapshot: () => ({ ...localCamera }),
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
      root.remove();
    },
  };
}
