/**
 * Logical control -> Minecraft action mappings for the phone controller.
 * These are local UI mappings only. No network message names, fields, or
 * protocol details are defined here.
 */
export interface KeyBinding {
  /** KeyboardEvent.code, e.g. KeyQ or ControlLeft. */
  code: string;
  /** KeyboardEvent.key, e.g. q or Control. */
  key: string;
}

export interface ControlMapping {
  action: string;
  description: string;
  /** Local keyboard binding for controls that emit a local key press/release. */
  key?: KeyBinding;
}

export const CONTROL_MAPPINGS = {
  'stick:left': { action: 'movement', description: 'WASD movement' },
  'stick:right': { action: 'cameraLook', description: 'Camera direction' },
  pov: { action: 'cameraLook', description: 'Relative camera swipe' },
  'btn:x': { action: 'attack', description: 'Attack' },
  'btn:y': { action: 'inventory', description: 'Inventory' },
  'btn:a': { action: 'jump', description: 'Jump' },
  'btn:b': { action: 'sneak', description: 'Sneak' },
  'btn:drop': {
    action: 'dropItem',
    description: 'Drop item (Q)',
    key: { code: 'KeyQ', key: 'q' },
  },
  'btn:sprint': {
    action: 'sprint',
    description: 'Sprint (hold Left Ctrl)',
    key: { code: 'ControlLeft', key: 'Control' },
  },
  'dpad:up': { action: 'hotbarNavigate', description: 'Hotbar navigation up' },
  'dpad:down': { action: 'hotbarNavigate', description: 'Hotbar navigation down' },
  'dpad:left': { action: 'hotbarNavigate', description: 'Hotbar navigation left' },
  'dpad:right': { action: 'hotbarNavigate', description: 'Hotbar navigation right' },
  'shoulder:lb': { action: 'previousHotbarSlot', description: 'Previous hotbar slot' },
  'shoulder:rb': { action: 'nextHotbarSlot', description: 'Next hotbar slot' },
  'trigger:l2': { action: 'secondaryUse', description: 'Secondary use (configurable)' },
  'trigger:r2': { action: 'secondaryAttack', description: 'Secondary attack (configurable)' },
  'system:start': { action: 'pauseMenu', description: 'Start / pause menu' },
  'system:select': { action: 'select', description: 'Select' },
  'system:settings': { action: 'settings', description: 'Settings' },
  'system:fullscreen': { action: 'fullscreen', description: 'Toggle fullscreen' },
  'system:reset': { action: 'resetControls', description: 'Release controls and reset inputs' },
} as const satisfies Record<string, ControlMapping>;

export type ControlId = keyof typeof CONTROL_MAPPINGS;

export interface MappedKeyBinding extends KeyBinding {
  controlId: ControlId;
}

export function getControlMapping(controlId: ControlId): ControlMapping {
  return CONTROL_MAPPINGS[controlId];
}

export function getControlKeyBinding(controlId: ControlId): KeyBinding | undefined {
  return (CONTROL_MAPPINGS[controlId] as ControlMapping).key;
}

export const KEY_BINDINGS: readonly MappedKeyBinding[] = (
  Object.keys(CONTROL_MAPPINGS) as ControlId[]
).flatMap((controlId): MappedKeyBinding[] => {
  const key = getControlKeyBinding(controlId);
  return key ? [{ controlId, code: key.code, key: key.key }] : [];
});
