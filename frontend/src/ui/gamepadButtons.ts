import { bindHoldControl } from '../input/pointerHandlers';
import type { ControlId } from '../input/controlMappings';
import { getControlMapping } from '../input/controlMappings';

export interface GamepadButtonsOptions {
  onSettings?: () => void;
  onFullscreen?: () => void;
  onReset?: () => void;
}

export interface GamepadButtonsView {
  shoulders: HTMLElement;
  faceCluster: HTMLElement;
  systemRow: HTMLElement;
  destroy: () => void;
}

interface ShoulderDefinition {
  id: ControlId;
  label: string;
  kind: 'bumper' | 'trigger';
}

type FacePosition = 'top' | 'left' | 'right' | 'bottom';

interface FaceDefinition {
  id: ControlId;
  letter: string;
  position: FacePosition;
}

interface SystemDefinition {
  id: ControlId;
  label: string;
  onPress?: () => void;
}

// Keep the reference arrangement exactly:
// X top, Y left, A right, B bottom.
const FACE_BUTTONS: FaceDefinition[] = [
  { id: 'btn:x', letter: 'X', position: 'top' },
  { id: 'btn:y', letter: 'Y', position: 'left' },
  { id: 'btn:a', letter: 'A', position: 'right' },
  { id: 'btn:b', letter: 'B', position: 'bottom' },
];

const SHOULDER_BUTTONS: Record<'left' | 'right', ShoulderDefinition[]> = {
  left: [
    { id: 'shoulder:lb', label: 'LB', kind: 'bumper' },
    { id: 'trigger:l2', label: 'L2', kind: 'trigger' },
  ],
  right: [
    { id: 'shoulder:rb', label: 'RB', kind: 'bumper' },
    { id: 'trigger:r2', label: 'R2', kind: 'trigger' },
  ],
};

/**
 * Builds the shoulder/trigger pair, the XYAB face cluster and the bottom
 * system row. All presses are local-only visual/held state changes.
 */
export function createGamepadButtons(options: GamepadButtonsOptions = {}): GamepadButtonsView {
  const cleanups: Array<() => void> = [];

  // --- Shoulders and triggers ---------------------------------------------
  const shoulders = document.createElement('div');
  shoulders.className = 'shoulders';
  shoulders.setAttribute('aria-label', 'Shoulder and trigger controls');

  for (const side of ['left', 'right'] as const) {
    const group = document.createElement('div');
    group.className = `shoulder-group shoulder-group--${side}`;
    for (const def of SHOULDER_BUTTONS[side]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `shoulder-btn shoulder-btn--${def.kind}`;
      button.dataset.control = def.id;
      button.textContent = def.label;
      button.setAttribute('aria-label', `${def.label} — ${getControlMapping(def.id).description}`);
      button.setAttribute('aria-pressed', 'false');
      cleanups.push(bindHoldControl(button, def.id));
      group.append(button);
    }
    shoulders.append(group);
  }

  // --- XYAB face buttons ---------------------------------------------------
  const faceCluster = document.createElement('div');
  faceCluster.className = 'face-cluster';
  faceCluster.setAttribute('role', 'group');
  faceCluster.setAttribute('aria-label', 'Action buttons');

  for (const def of FACE_BUTTONS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `face-btn face-btn--${def.position}`;
    button.dataset.control = def.id;
    button.textContent = def.letter;
    button.setAttribute('aria-label', `${def.letter} — ${getControlMapping(def.id).description}`);
    button.setAttribute('aria-pressed', 'false');
    cleanups.push(bindHoldControl(button, def.id));
    faceCluster.append(button);
  }

  // --- Bottom system row ---------------------------------------------------
  const systemRow = document.createElement('div');
  systemRow.className = 'system-row';
  systemRow.setAttribute('role', 'group');
  systemRow.setAttribute('aria-label', 'System controls');

  const systemButtons: SystemDefinition[] = [
    { id: 'system:start', label: 'Start' },
    { id: 'system:settings', label: 'Settings', onPress: options.onSettings },
    { id: 'system:fullscreen', label: 'Fullscreen', onPress: options.onFullscreen },
    { id: 'system:reset', label: 'Reset', onPress: options.onReset },
    { id: 'system:select', label: 'Select' },
  ];

  for (const def of systemButtons) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'system-btn';
    button.dataset.control = def.id;
    button.textContent = def.label;
    button.setAttribute('aria-label', `${def.label} — ${getControlMapping(def.id).description}`);
    button.setAttribute('aria-pressed', 'false');
    cleanups.push(
      bindHoldControl(button, def.id, {
        onChange: (pressed) => {
          if (pressed) def.onPress?.();
        },
      }),
    );
    systemRow.append(button);
  }

  return {
    shoulders,
    faceCluster,
    systemRow,
    destroy: () => {
      for (const cleanup of cleanups) cleanup();
    },
  };
}
