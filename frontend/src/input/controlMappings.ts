/**
 * Logical control -> Minecraft action mappings for the phone controller.
 * These are local UI mappings only. No network message names, fields, or
 * protocol details are defined here.
 */
export interface ControlMapping {
  action: string;
  description: string;
}

export const CONTROL_MAPPINGS = {
  'stick:left': { action: 'movement', description: 'WASD movement' },
  'stick:right': { action: 'cameraLook', description: 'Camera direction' },
  pov: { action: 'cameraLook', description: 'Relative camera swipe' },
  'btn:x': { action: 'attack', description: 'Attack' },
  'btn:y': { action: 'inventory', description: 'Inventory' },
  'btn:a': { action: 'jump', description: 'Jump' },
  'btn:b': { action: 'sneak', description: 'Sneak' },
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

export function getControlMapping(controlId: ControlId): ControlMapping {
  return CONTROL_MAPPINGS[controlId];
}
