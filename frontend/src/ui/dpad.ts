import { bindHoldControl } from '../input/pointerHandlers';
import type { ControlId } from '../input/controlMappings';
import { getControlMapping } from '../input/controlMappings';

export interface DpadView {
  element: HTMLElement;
  destroy: () => void;
}

interface DpadDefinition {
  id: ControlId;
  direction: 'up' | 'right' | 'down' | 'left';
  label: string;
}

const DIRECTIONS: DpadDefinition[] = [
  { id: 'dpad:up', direction: 'up', label: 'Up' },
  { id: 'dpad:right', direction: 'right', label: 'Right' },
  { id: 'dpad:down', direction: 'down', label: 'Down' },
  { id: 'dpad:left', direction: 'left', label: 'Left' },
];

const CHEVRON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg>';

/**
 * Four-direction D-pad. Each direction is an independent hold control with
 * its own pointer ID and central input-state entry.
 */
export function createDpad(): DpadView {
  const cleanups: Array<() => void> = [];
  const element = document.createElement('div');
  element.className = 'dpad';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'D-pad');

  for (const def of DIRECTIONS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `dpad__btn dpad__btn--${def.direction}`;
    button.dataset.control = def.id;
    button.setAttribute('aria-label', `${def.label} — ${getControlMapping(def.id).description}`);
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = CHEVRON;
    cleanups.push(bindHoldControl(button, def.id));
    element.append(button);
  }

  const hub = document.createElement('span');
  hub.className = 'dpad__hub';
  hub.setAttribute('aria-hidden', 'true');
  element.append(hub);

  return {
    element,
    destroy: () => {
      for (const cleanup of cleanups) cleanup();
    },
  };
}
