/**
 * Pause / controls menu: every control including touch, a sound toggle,
 * resume, and a two-step reset for all progress.
 */

export interface MenuCallbacks {
  onResume(): void;
  onReset(): void;
  onSound(): void;
}

const CONTROLS: readonly { action: string; keys: string; touch: string }[] = [
  { action: 'Move', keys: 'WASD or arrow keys', touch: 'Virtual joystick' },
  { action: 'Jog', keys: 'Hold Shift', touch: 'Push the joystick to the edge' },
  { action: 'Look around', keys: 'Drag with the mouse', touch: 'Drag anywhere on the scene' },
  { action: 'Zoom', keys: 'Mouse wheel', touch: 'Pinch (browser zoom)' },
  { action: 'Interact', keys: 'E', touch: 'Interact button or tap a villager' },
  { action: 'Village map', keys: 'M', touch: 'Map button' },
  { action: 'Journal', keys: 'J', touch: 'Journal button' },
  { action: 'Pause', keys: 'Esc', touch: 'Pause button' },
  { action: 'Signal lanterns', keys: '1, 2, 3', touch: 'Lantern buttons' },
  { action: 'Fish', keys: 'E or Space', touch: 'Interact button' },
];

export class PauseMenu {
  readonly root: HTMLDivElement;
  private readonly soundButton: HTMLButtonElement;
  private readonly confirm: HTMLElement;
  private open = false;
  private readonly callbacks: MenuCallbacks;

  constructor(callbacks: MenuCallbacks) {
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.className = 'modal-backdrop';
    this.root.hidden = true;
    this.root.innerHTML = `
      <div class="modal menu-modal" role="dialog" aria-label="Pause and controls">
        <header class="modal-header">
          <div>
            <h2>Paused</h2>
            <p>A quiet moment in Solhavn</p>
          </div>
          <button class="modal-close" type="button" aria-label="Resume the game">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          </button>
        </header>
        <section class="menu-section">
          <h3>Controls</h3>
          <dl class="control-list">
            ${CONTROLS.map(
              (control) => `
              <div class="control-row">
                <dt>${control.action}</dt>
                <dd><span>${control.keys}</span><span class="control-touch">${control.touch}</span></dd>
              </div>`,
            ).join('')}
          </dl>
        </section>
        <div class="menu-actions">
          <button class="button is-primary" type="button" data-action="resume">Resume</button>
          <button class="button" type="button" data-action="sound">Sound: off</button>
          <button class="button is-danger" type="button" data-action="reset">Reset progress</button>
        </div>
        <div class="menu-confirm" hidden>
          <p>Reset every stamp, discovery and the clock back to 08:00?</p>
          <div class="menu-confirm-actions">
            <button class="button is-danger" type="button" data-action="confirm-reset">Yes, reset</button>
            <button class="button" type="button" data-action="cancel-reset">Keep my progress</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(this.root);
    const query = <T extends HTMLElement>(selector: string): T => {
      const element = this.root.querySelector<T>(selector);
      if (!element) throw new Error(`Menu is missing ${selector}`);
      return element;
    };
    this.soundButton = query('[data-action="sound"]');
    this.confirm = query('.menu-confirm');
    query('[data-action="resume"]').addEventListener('click', () => this.callbacks.onResume());
    query('.modal-close').addEventListener('click', () => this.callbacks.onResume());
    this.soundButton.addEventListener('click', () => this.callbacks.onSound());
    query('[data-action="reset"]').addEventListener('click', () => {
      this.confirm.hidden = false;
    });
    query('[data-action="cancel-reset"]').addEventListener('click', () => {
      this.confirm.hidden = true;
    });
    query('[data-action="confirm-reset"]').addEventListener('click', () => {
      this.confirm.hidden = true;
      this.callbacks.onReset();
    });
    this.root.addEventListener('pointerdown', (event) => {
      if (event.target === this.root) this.callbacks.onResume();
    });
  }

  get isOpen(): boolean {
    return this.open;
  }

  show(muted: boolean): void {
    this.open = true;
    this.root.hidden = false;
    this.confirm.hidden = true;
    this.setMuted(muted);
  }

  setMuted(muted: boolean): void {
    this.soundButton.textContent = muted ? 'Sound: off' : 'Sound: on';
  }

  close(): void {
    this.open = false;
    this.root.hidden = true;
    this.confirm.hidden = true;
  }
}
