/**
 * Compact minigame panels. They sit low on the screen so the 3D action
 * (lanterns flashing on the cliff, ripples at the dock) stays visible.
 */

import type { FishingSnapshot } from '../core/fishing';

export interface SignalPanelCallbacks {
  onPress(lantern: number): void;
  onReplay(): void;
  onClose(): void;
}

export class SignalPanel {
  readonly root: HTMLDivElement;
  private readonly round: HTMLElement;
  private readonly status: HTMLElement;
  private readonly buttons: HTMLButtonElement[];

  constructor(callbacks: SignalPanelCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'minigame-panel signal-panel';
    this.root.hidden = true;
    this.root.innerHTML = `
      <header class="minigame-header">
        <h3>Coastal signal</h3>
        <span class="minigame-round">Round 1 / 3</span>
      </header>
      <p class="minigame-status">Watch the lanterns, then repeat the signal.</p>
      <div class="lantern-buttons">
        <button class="lantern-button lantern-0" type="button" data-lantern="0" aria-label="Lantern one"><span class="lantern-lamp"></span><kbd>1</kbd></button>
        <button class="lantern-button lantern-1" type="button" data-lantern="1" aria-label="Lantern two"><span class="lantern-lamp"></span><kbd>2</kbd></button>
        <button class="lantern-button lantern-2" type="button" data-lantern="2" aria-label="Lantern three"><span class="lantern-lamp"></span><kbd>3</kbd></button>
      </div>
      <div class="minigame-footer">
        <button class="button is-ghost" type="button" data-action="replay">Watch again</button>
        <button class="button" type="button" data-action="close">Leave</button>
      </div>
    `;
    document.body.appendChild(this.root);
    this.round = this.root.querySelector('.minigame-round') as HTMLElement;
    this.status = this.root.querySelector('.minigame-status') as HTMLElement;
    this.buttons = [...this.root.querySelectorAll<HTMLButtonElement>('.lantern-button')];
    for (const button of this.buttons) {
      button.addEventListener('click', () => callbacks.onPress(Number(button.dataset.lantern)));
    }
    this.root.querySelector('[data-action="replay"]')?.addEventListener('click', callbacks.onReplay);
    this.root.querySelector('[data-action="close"]')?.addEventListener('click', callbacks.onClose);
  }

  show(): void {
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }

  setRound(round: number, total: number): void {
    this.round.textContent = `Round ${round} / ${total}`;
  }

  setStatus(text: string): void {
    this.status.textContent = text;
  }

  setEnabled(enabled: boolean): void {
    for (const button of this.buttons) button.disabled = !enabled;
  }

  flash(lantern: number, ms = 420): void {
    const button = this.buttons[lantern];
    if (!button) return;
    button.classList.add('is-lit');
    window.setTimeout(() => button.classList.remove('is-lit'), ms);
  }
}

export interface FishingPanelCallbacks {
  onStrike(): void;
  onClose(): void;
}

export class FishingPanel {
  readonly root: HTMLDivElement;
  private readonly sweet: HTMLElement;
  private readonly marker: HTMLElement;
  private readonly tally: HTMLElement;
  private readonly status: HTMLElement;

  constructor(callbacks: FishingPanelCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'minigame-panel fishing-panel';
    this.root.hidden = true;
    this.root.innerHTML = `
      <header class="minigame-header">
        <h3>A line in the water</h3>
        <span class="minigame-catch">0 / 3 fish</span>
      </header>
      <p class="minigame-status">Strike while the marker is over the bright water.</p>
      <div class="fishing-bar" aria-label="Fishing timing bar">
        <span class="fishing-sweet"></span>
        <span class="fishing-marker"></span>
      </div>
      <div class="minigame-footer">
        <button class="button is-primary" type="button" data-action="strike">Strike</button>
        <button class="button is-ghost" type="button" data-action="close">Leave</button>
      </div>
    `;
    document.body.appendChild(this.root);
    this.sweet = this.root.querySelector('.fishing-sweet') as HTMLElement;
    this.marker = this.root.querySelector('.fishing-marker') as HTMLElement;
    this.tally = this.root.querySelector('.minigame-catch') as HTMLElement;
    this.status = this.root.querySelector('.minigame-status') as HTMLElement;
    this.root.querySelector('[data-action="strike"]')?.addEventListener('click', callbacks.onStrike);
    this.root.querySelector('[data-action="close"]')?.addEventListener('click', callbacks.onClose);
  }

  show(): void {
    this.root.hidden = false;
  }

  hide(): void {
    this.root.hidden = true;
  }

  render(snapshot: FishingSnapshot): void {
    this.sweet.style.left = `${snapshot.sweetStart * 100}%`;
    this.sweet.style.width = `${snapshot.sweetWidth * 100}%`;
    this.marker.style.left = `${snapshot.marker * 100}%`;
    this.tally.textContent = `${snapshot.catches} / ${snapshot.needed} fish`;
  }

  setStatus(text: string): void {
    this.status.textContent = text;
  }

  flash(result: 'caught' | 'missed' | 'done'): void {
    this.root.classList.remove('is-caught', 'is-missed');
    void this.root.offsetWidth;
    this.root.classList.add(result === 'missed' ? 'is-missed' : 'is-caught');
    this.status.textContent =
      result === 'caught' ? 'A good tug on the line.' : result === 'done' ? 'That is the last one.' : 'It slipped away.';
  }
}
