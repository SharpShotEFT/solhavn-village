/**
 * The cozy HUD: village badge with a ticking clock, the quest compass,
 * top-right action buttons, the fading control hint, the interaction
 * prompt and event toasts. Plain DOM, styled by the design tokens.
 */

export interface CompassData {
  title: string;
  objective: string;
  /** Metres to the target, or null when there is no target. */
  distance: number | null;
  /** Radians clockwise from "ahead of the camera" to the target. */
  bearing: number;
  /** Quest progress, 0..1. */
  ratio: number;
}

export interface HudCallbacks {
  onMap(): void;
  onJournal(): void;
  onSound(): void;
  onPause(): void;
}

const ICONS = {
  map: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5 3.8 6.8v12L9 17l6 2 5.2-1.8v-12L15 7 9 5Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 5v12M15 7v12" stroke="currentColor" stroke-width="1.4"/></svg>`,
  journal: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h11a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2V4.5Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M5 17.5h13M9 8h6M9 11.5h6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`,
  sound: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3l4-3.5v12l-4-3.5H4v-5Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path class="wave" d="M14.5 9a4 4 0 0 1 0 6M17 6.8a7 7 0 0 1 0 10.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path class="mute" d="m15 9.5 4 5M19 9.5l-4 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5.5" width="3.4" height="13" rx="1" fill="currentColor"/><rect x="13.6" y="5.5" width="3.4" height="13" rx="1" fill="currentColor"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 18 19l-6-3.4L6 19 12 3.5Z" fill="currentColor"/></svg>`,
  stamp: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.4 1.8"/><path d="m12 7.6 1.4 2.8 3.1.5-2.2 2.2.5 3.1-2.8-1.5-2.8 1.5.5-3.1-2.2-2.2 3.1-.5L12 7.6Z" fill="currentColor"/></svg>`,
  discovery: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5c.7 4 1.8 5.1 5.8 5.8-4 .7-5.1 1.8-5.8 5.8-.7-4-1.8-5.1-5.8-5.8 4-.7 5.1-1.8 5.8-5.8Z" fill="currentColor"/><path d="M17.5 14c.4 2 1 2.6 3 3-2 .4-2.6 1-3 3-.4-2-1-2.6-3-3 2-.4 2.6-1 3-3Z" fill="currentColor"/></svg>`,
  quest: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12v16l-6-3.6L6 20V4Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9.5 9h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
} as const;

export class Hud {
  readonly root: HTMLDivElement;
  private readonly clockEl: HTMLElement;
  private readonly compass: HTMLElement;
  private readonly compassArrow: HTMLElement;
  private readonly compassTitle: HTMLElement;
  private readonly compassObjective: HTMLElement;
  private readonly compassDistance: HTMLElement;
  private readonly compassMeter: HTMLElement;
  private readonly journalCount: HTMLElement;
  private readonly soundButton: HTMLButtonElement;
  private readonly prompt: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly toasts: HTMLElement;

  constructor(callbacks: HudCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'hud';
    this.root.innerHTML = `
      <div class="hud-left">
        <div class="hud-badge">
          <span class="hud-badge-mark" aria-hidden="true">${ICONS.arrow}</span>
          <span class="hud-badge-name">Solhavn</span>
          <span class="hud-clock" role="timer" aria-label="In-game time">08:00</span>
        </div>
        <div class="hud-compass" data-empty="true">
          <span class="hud-compass-arrow" aria-hidden="true">${ICONS.arrow}</span>
          <div class="hud-compass-body">
            <span class="hud-compass-title">Explore Solhavn</span>
            <span class="hud-compass-objective">talk to a villager</span>
            <span class="hud-compass-meter"><i></i></span>
          </div>
          <span class="hud-compass-distance">--</span>
        </div>
      </div>
      <div class="hud-actions">
        <button class="hud-button" type="button" data-action="map" aria-label="Open the village map">
          ${ICONS.map}<span>Map</span><kbd>M</kbd>
        </button>
        <button class="hud-button" type="button" data-action="journal" aria-label="Open the journal">
          ${ICONS.journal}<span>Journal</span><span class="hud-button-count">0/5</span><kbd>J</kbd>
        </button>
        <button class="hud-button" type="button" data-action="sound" aria-label="Toggle sound" aria-pressed="false">
          ${ICONS.sound}<span>Sound</span>
        </button>
        <button class="hud-button" type="button" data-action="pause" aria-label="Pause and controls">
          ${ICONS.pause}<span>Pause</span><kbd>Esc</kbd>
        </button>
      </div>
      <div class="hud-prompt" hidden><kbd>E</kbd><span></span></div>
      <div class="hud-hint">
        <span><kbd>WASD</kbd> move</span>
        <span><kbd>Shift</kbd> jog</span>
        <span><kbd>Drag</kbd> look</span>
        <span><kbd>E</kbd> interact</span>
        <span><kbd>M</kbd> map</span>
        <span><kbd>J</kbd> journal</span>
        <span><kbd>Esc</kbd> pause</span>
      </div>
      <div class="hud-toasts" aria-live="polite"></div>
    `;
    document.body.appendChild(this.root);

    const query = <T extends HTMLElement>(selector: string): T => {
      const element = this.root.querySelector<T>(selector);
      if (!element) throw new Error(`HUD is missing ${selector}`);
      return element;
    };
    this.clockEl = query('.hud-clock');
    this.compass = query('.hud-compass');
    this.compassArrow = query('.hud-compass-arrow');
    this.compassTitle = query('.hud-compass-title');
    this.compassObjective = query('.hud-compass-objective');
    this.compassDistance = query('.hud-compass-distance');
    this.compassMeter = query('.hud-compass-meter i');
    this.journalCount = query('.hud-button-count');
    this.soundButton = query('[data-action="sound"]');
    this.prompt = query('.hud-prompt');
    this.hint = query('.hud-hint');
    this.toasts = query('.hud-toasts');

    query<HTMLButtonElement>('[data-action="map"]').addEventListener('click', callbacks.onMap);
    query<HTMLButtonElement>('[data-action="journal"]').addEventListener('click', callbacks.onJournal);
    this.soundButton.addEventListener('click', callbacks.onSound);
    query<HTMLButtonElement>('[data-action="pause"]').addEventListener('click', callbacks.onPause);
  }

  setClock(text: string): void {
    if (this.clockEl.textContent !== text) this.clockEl.textContent = text;
  }

  setCompass(data: CompassData | null): void {
    if (!data || data.distance === null) {
      this.compass.dataset.empty = 'true';
      this.compassTitle.textContent = 'Explore Solhavn';
      this.compassObjective.textContent = 'talk to a villager';
      this.compassDistance.textContent = '--';
      this.compassMeter.style.width = '0%';
      this.compassArrow.style.transform = 'rotate(0rad)';
      return;
    }
    this.compass.dataset.empty = 'false';
    this.compassTitle.textContent = data.title;
    this.compassObjective.textContent = data.objective;
    this.compassDistance.textContent = `${Math.round(data.distance)} m`;
    this.compassMeter.style.width = `${Math.round(Math.min(1, Math.max(0, data.ratio)) * 100)}%`;
    this.compassArrow.style.transform = `rotate(${data.bearing}rad)`;
  }

  setJournalCount(count: number, total: number): void {
    this.journalCount.textContent = `${count}/${total}`;
  }

  setSoundMuted(muted: boolean): void {
    this.soundButton.dataset.muted = String(muted);
    this.soundButton.setAttribute('aria-pressed', String(!muted));
  }

  setPrompt(text: string | null): void {
    if (!text) {
      this.prompt.hidden = true;
      return;
    }
    const label = this.prompt.querySelector('span');
    if (label && label.textContent !== text) label.textContent = text;
    this.prompt.hidden = false;
  }

  fadeHint(): void {
    this.hint.classList.add('is-faded');
  }

  /** Hide the control hints while a minigame card covers the scene. */
  setHintHidden(hidden: boolean): void {
    this.hint.hidden = hidden;
  }

  toast(text: string, kind: 'quest' | 'stamp' | 'discovery' | 'info' = 'info'): void {
    const element = document.createElement('div');
    element.className = `toast toast-${kind}`;
    const icon = kind === 'stamp' ? ICONS.stamp : kind === 'discovery' ? ICONS.discovery : kind === 'quest' ? ICONS.quest : '';
    element.innerHTML = `${icon}<span></span>`;
    const label = element.querySelector('span');
    if (label) label.textContent = text;
    this.toasts.appendChild(element);
    window.setTimeout(() => element.classList.add('is-leaving'), 3200);
    window.setTimeout(() => element.remove(), 3800);
  }
}
