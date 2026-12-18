import { KEY_BINDINGS, type ControlId } from './controlMappings';
import { inputState } from './inputState';

export type LocalKeyEventType = 'keydown' | 'keyup';

export interface LocalKeyAction {
  controlId: ControlId;
  code: string;
  key: string;
  type: LocalKeyEventType;
}

export type LocalKeyActionListener = (action: LocalKeyAction) => void;

export interface LocalKeyboardActionsView {
  /** Keyboard codes currently held by a mapped control. */
  getHeldCodes: () => string[];
  /** Local-only listener; useful for tests and future local adapters. */
  subscribe: (listener: LocalKeyActionListener) => () => void;
  destroy: () => void;
}

/**
 * Bridges held controls in the central input state to local key press/release
 * events for controls that have a keyboard mapping (e.g. Drop -> KeyQ,
 * Sprint -> ControlLeft). Uses the existing subscribe-to-inputState pattern so
 * every release path (pointer up/cancel, blur, pagehide, Reset) releases keys.
 * No network messages are produced or defined here.
 */
export function createLocalKeyboardActions(): LocalKeyboardActionsView {
  const activeControls = new Set<ControlId>();
  const pressedCodes = new Set<string>();
  const listeners = new Set<LocalKeyActionListener>();

  const emit = (action: LocalKeyAction): void => {
    const detail = { ...action, pressed: action.type === 'keydown' };
    for (const listener of listeners) listener(action);
    document.dispatchEvent(
      new CustomEvent('pocketcraft:key', { detail, bubbles: true, cancelable: true }),
    );
    document.dispatchEvent(
      new KeyboardEvent(action.type, {
        key: action.key,
        code: action.code,
        bubbles: true,
        cancelable: true,
      }),
    );
  };

  const releaseMapped = (controlId: ControlId, code: string, key: string): void => {
    activeControls.delete(controlId);
    const codeStillUsed = KEY_BINDINGS.some(
      (binding) => activeControls.has(binding.controlId) && binding.code === code,
    );
    if (!codeStillUsed && pressedCodes.delete(code)) {
      emit({ controlId, code, key, type: 'keyup' });
    }
  };

  const sync = (held: ReadonlySet<string>): void => {
    // Releases first so a released control never leaves a stale key held.
    for (const binding of KEY_BINDINGS) {
      if (activeControls.has(binding.controlId) && !held.has(binding.controlId)) {
        releaseMapped(binding.controlId, binding.code, binding.key);
      }
    }
    for (const binding of KEY_BINDINGS) {
      if (held.has(binding.controlId) && !activeControls.has(binding.controlId)) {
        activeControls.add(binding.controlId);
        if (!pressedCodes.has(binding.code)) {
          pressedCodes.add(binding.code);
          emit({
            controlId: binding.controlId,
            code: binding.code,
            key: binding.key,
            type: 'keydown',
          });
        }
      }
    }
  };

  const unsubscribe = inputState.subscribe(sync);

  const releaseAll = (): void => {
    for (const binding of KEY_BINDINGS) {
      if (activeControls.has(binding.controlId)) {
        releaseMapped(binding.controlId, binding.code, binding.key);
      }
    }
  };

  return {
    getHeldCodes: () => Array.from(pressedCodes),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    destroy: () => {
      unsubscribe();
      releaseAll();
      listeners.clear();
    },
  };
}
