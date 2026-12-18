import { inputState } from '../input/inputState';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'pairing' | 'connected' | 'error';

export interface ConnectionView {
  panelLayer: HTMLElement;
  openPanel: () => void;
  closePanel: () => void;
  destroy: () => void;
}

interface StatusCopy {
  label: string;
  detail: string;
}

/**
 * Hidden-by-default connection overlay opened from the Settings control.
 * Simulates Disconnected -> Connecting -> Pairing -> Connected locally so the
 * states can be reviewed. It performs no network requests and defines no protocol.
 */
export function createConnectionView(): ConnectionView {
  const cleanups: Array<() => void> = [];
  const timers = new Set<number>();

  let status: ConnectionStatus = 'disconnected';
  let address = '';
  let errorMessage = '';
  let panelOpen = false;

  const panelLayer = document.createElement('div');
  panelLayer.className = 'connection-layer';
  panelLayer.hidden = true;
  panelLayer.innerHTML = `
    <div class="connection-backdrop" data-action="close"></div>
    <section class="connection-panel" role="dialog" aria-modal="true" aria-labelledby="connection-title">
      <header class="connection-panel__header">
        <div>
          <p class="panel-eyebrow">Settings</p>
          <h2 id="connection-title" class="connection-panel__title">Connect to PC</h2>
        </div>
        <button type="button" class="panel-close" data-action="close" aria-label="Close settings">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
      </header>

      <div class="preview-note" role="note">
        Local preview only. Connection states are simulated; no WebSocket or network request is made yet.
      </div>

      <div class="panel-status" data-status="disconnected">
        <span class="panel-status__dot" aria-hidden="true"></span>
        <div class="panel-status__copy">
          <strong class="panel-status__label">Disconnected</strong>
          <span class="panel-status__detail"></span>
        </div>
      </div>

      <div class="address-field">
        <label for="pc-address">Windows PC address</label>
        <input
          id="pc-address"
          name="pc-address"
          type="text"
          inputmode="text"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          placeholder="e.g. 192.168.1.50"
        />
        <p class="address-field__hint">
          Final address format and port will come from the agreed protocol. Nothing is sent from this screen.
        </p>
      </div>

      <p class="panel-error" role="alert" hidden></p>

      <div class="connection-panel__actions">
        <button type="button" class="panel-btn panel-btn--ghost" data-action="close">Close</button>
        <button type="button" class="panel-btn panel-btn--primary" data-action="primary">Connect (preview)</button>
      </div>
    </section>
  `;

  const panel = panelLayer.querySelector<HTMLElement>('.connection-panel');
  const panelTitle = panelLayer.querySelector<HTMLElement>('#connection-title');
  const panelStatus = panelLayer.querySelector<HTMLElement>('.panel-status');
  const panelStatusLabel = panelLayer.querySelector<HTMLElement>('.panel-status__label');
  const panelStatusDetail = panelLayer.querySelector<HTMLElement>('.panel-status__detail');
  const addressInput = panelLayer.querySelector<HTMLInputElement>('#pc-address');
  const errorEl = panelLayer.querySelector<HTMLElement>('.panel-error');
  const primaryBtn = panelLayer.querySelector<HTMLButtonElement>('[data-action="primary"]');
  const closeBtn = panelLayer.querySelector<HTMLButtonElement>('.panel-close');
  if (
    !panel ||
    !panelTitle ||
    !panelStatus ||
    !panelStatusLabel ||
    !panelStatusDetail ||
    !addressInput ||
    !errorEl ||
    !primaryBtn ||
    !closeBtn
  ) {
    throw new Error('Connection view markup failed to initialise');
  }

  const STATUS_COPY: Record<ConnectionStatus, StatusCopy> = {
    disconnected: {
      label: 'Disconnected',
      detail: 'No PC connected. Enter an address to preview the connection flow.',
    },
    connecting: {
      label: 'Connecting…',
      detail: 'Reaching the PC receiver (simulated).',
    },
    pairing: {
      label: 'Pairing…',
      detail: 'Waiting for the receiver to confirm pairing (simulated).',
    },
    connected: {
      label: 'Connected',
      detail: 'Preview connection active. No input data is being sent.',
    },
    error: {
      label: 'Connection error',
      detail: '',
    },
  };

  const clearTimers = (): void => {
    for (const timer of timers) window.clearTimeout(timer);
    timers.clear();
  };

  const schedule = (fn: () => void, delay: number): void => {
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      fn();
    }, delay);
    timers.add(timer);
  };

  const detailFor = (): string => {
    switch (status) {
      case 'connecting':
        return `Reaching ${address} (simulated).`;
      case 'pairing':
        return `Waiting for ${address} to confirm pairing (simulated).`;
      case 'connected':
        return `Preview connection to ${address} is active. No input data is sent.`;
      case 'error':
        return errorMessage || 'Something went wrong.';
      default:
        return STATUS_COPY.disconnected.detail;
    }
  };

  const sync = (): void => {
    const copy = STATUS_COPY[status];

    panelStatus.dataset.status = status;
    panelStatusLabel.textContent = copy.label;
    panelStatusDetail.textContent = detailFor();

    const isBusy = status === 'connecting' || status === 'pairing';
    const isConnected = status === 'connected';
    addressInput.disabled = isBusy || isConnected;

    if (isConnected) {
      primaryBtn.textContent = 'Disconnect';
      primaryBtn.classList.add('panel-btn--danger');
      primaryBtn.classList.remove('panel-btn--primary');
    } else if (isBusy) {
      primaryBtn.textContent = 'Cancel';
      primaryBtn.classList.remove('panel-btn--danger');
      primaryBtn.classList.add('panel-btn--primary');
    } else {
      primaryBtn.textContent = 'Connect (preview)';
      primaryBtn.classList.remove('panel-btn--danger');
      primaryBtn.classList.add('panel-btn--primary');
    }

    if (status === 'error') {
      errorEl.textContent = errorMessage || 'Something went wrong.';
      errorEl.hidden = false;
    } else {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }

    panelTitle.textContent = isConnected
      ? 'Preview connection'
      : isBusy
        ? 'Simulating connection'
        : 'Connect to PC';
  };

  const setStatus = (next: ConnectionStatus, message = ''): void => {
    status = next;
    if (next === 'error') errorMessage = message;
    if (next !== 'error') errorMessage = '';
    sync();
  };

  const disconnect = (): void => {
    clearTimers();
    inputState.releaseAll();
    setStatus('disconnected');
  };

  const startSimulation = (): void => {
    const trimmed = addressInput.value.trim();
    if (!trimmed) {
      setStatus('error', 'Enter your PC address first (or anything for this local preview).');
      addressInput.focus();
      return;
    }
    address = trimmed;
    clearTimers();
    setStatus('connecting');
    schedule(() => {
      if (status !== 'connecting') return;
      setStatus('pairing');
      schedule(() => {
        if (status !== 'pairing') return;
        setStatus('connected');
        schedule(() => {
          if (status === 'connected') closePanel();
        }, 450);
      }, 850);
    }, 700);
  };

  const handlePrimary = (): void => {
    if (status === 'connected' || status === 'connecting' || status === 'pairing') {
      disconnect();
      return;
    }
    startSimulation();
  };

  const openPanel = (): void => {
    if (panelOpen) return;
    panelOpen = true;
    panelLayer.hidden = false;
    sync();
    if (status === 'disconnected' || status === 'error') {
      addressInput.focus();
    } else {
      closeBtn.focus();
    }
  };

  const closePanel = (): void => {
    if (!panelOpen) return;
    panelOpen = false;
    panelLayer.hidden = true;
  };

  const onPrimaryClick = (): void => handlePrimary();
  const onInput = (): void => {
    if (status === 'error') setStatus('disconnected');
  };
  const onInputKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter' && (status === 'disconnected' || status === 'error')) {
      event.preventDefault();
      startSimulation();
    }
  };
  const onPanelClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement | null;
    const actionEl = target?.closest<HTMLElement>('[data-action="close"]');
    if (actionEl) closePanel();
  };
  const onDocumentKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && panelOpen) closePanel();
  };

  primaryBtn.addEventListener('click', onPrimaryClick);
  addressInput.addEventListener('input', onInput);
  addressInput.addEventListener('keydown', onInputKeyDown);
  panelLayer.addEventListener('click', onPanelClick);
  document.addEventListener('keydown', onDocumentKeyDown);

  cleanups.push(() => {
    primaryBtn.removeEventListener('click', onPrimaryClick);
    addressInput.removeEventListener('input', onInput);
    addressInput.removeEventListener('keydown', onInputKeyDown);
    panelLayer.removeEventListener('click', onPanelClick);
    document.removeEventListener('keydown', onDocumentKeyDown);
  });

  sync();

  return {
    panelLayer,
    openPanel,
    closePanel,
    destroy: () => {
      clearTimers();
      for (const cleanup of cleanups) cleanup();
    },
  };
}
