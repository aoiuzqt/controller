/**
 * Central local held-control state.
 * Phase 1: local-only. Phase 2 will harden this further and wire it to every control.
 * No protocol messages are defined here.
 */
export type InputListener = (held: ReadonlySet<string>) => void;

class InputState {
  private readonly held = new Set<string>();
  private readonly listeners = new Set<InputListener>();

  press(controlId: string): void {
    if (this.held.has(controlId)) return;
    this.held.add(controlId);
    this.emit();
  }

  release(controlId: string): void {
    if (!this.held.delete(controlId)) return;
    this.emit();
  }

  releaseAll(): void {
    if (this.held.size === 0) return;
    this.held.clear();
    this.emit();
  }

  isHeld(controlId: string): boolean {
    return this.held.has(controlId);
  }

  snapshot(): ReadonlySet<string> {
    return new Set(this.held);
  }

  subscribe(listener: InputListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    const snapshot = this.snapshot();
    for (const listener of this.listeners) listener(snapshot);
  }
}

export const inputState = new InputState();
