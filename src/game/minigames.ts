/**
 * Controllers for the two timed minigames: the lighthouse signal
 * (Simon says with real lantern flashes and chimes) and fishing at the
 * dock (a timing bar over a rippling patch of fjord).
 */

import { FishingGame } from '../core/fishing';
import { SignalGame } from '../core/signal';
import type { AudioEngine } from '../audio/audio';
import type { LighthouseSystem } from '../world/lighthouse';
import type { WaterSystem } from '../world/water';
import { FISHING_SPOT } from '../world/layout';
import { FishingPanel, SignalPanel } from '../ui/minigame';

export interface MinigameCallbacks {
  /** Every round of the signal was repeated correctly. */
  onSignalWin(): void;
  /** One fish was caught. */
  onFishCaught(): void;
  /** All fish are in. */
  onFishingDone(): void;
  /** A minigame panel was dismissed. */
  onClose(): void;
}

type SignalMode = 'idle' | 'show' | 'input' | 'pause';

export class SignalMinigame {
  readonly panel: SignalPanel;
  active = false;
  private game: SignalGame | null = null;
  private mode: SignalMode = 'idle';
  private timer = 0;
  private showIndex = 0;
  private pending: (() => void) | null = null;

  constructor(
    private readonly lighthouse: LighthouseSystem,
    private readonly audio: AudioEngine,
    private readonly callbacks: MinigameCallbacks,
  ) {
    this.panel = new SignalPanel({
      onPress: (lantern) => this.press(lantern),
      onReplay: () => this.replay(),
      onClose: () => this.close(),
    });
  }

  start(): void {
    this.active = true;
    this.game = new SignalGame(Math.random, { rounds: [3, 4, 5], lanternCount: 3 });
    this.panel.show();
    this.panel.setRound(1, 3);
    this.game.start();
    this.beginShow();
  }

  update(delta: number): void {
    if (!this.active || !this.game) return;
    if (this.mode === 'show') {
      this.timer -= delta;
      if (this.timer > 0) return;
      const sequence = this.game.sequence;
      if (this.showIndex < sequence.length) {
        this.flash(sequence[this.showIndex] ?? 0);
        this.showIndex += 1;
        this.timer = 0.72;
      } else {
        this.mode = 'input';
        this.game.beginInput();
        this.panel.setEnabled(true);
        this.panel.setStatus('Now repeat it with 1, 2, 3 or the lantern buttons.');
      }
    } else if (this.mode === 'pause') {
      this.timer -= delta;
      if (this.timer > 0) return;
      const action = this.pending;
      this.pending = null;
      action?.();
    }
  }

  press(lantern: number): void {
    if (!this.active || !this.game || this.mode !== 'input') return;
    this.flash(lantern);
    const outcome = this.game.press(lantern);
    if (outcome === 'correct') return;
    if (outcome === 'wrong') {
      this.audio.chime('miss');
      this.pauseFor(1.1, 'Not quite. Listen once more.', () => this.replay());
      return;
    }
    if (outcome === 'round-complete') {
      this.audio.chime('ui');
      this.pauseFor(1.3, 'That is the round. Here comes a longer one.', () => {
        const next = this.game?.nextRound();
        if (!next || !this.game) return;
        this.panel.setRound(this.game.round + 1, this.game.roundCount);
        this.beginShow();
      });
      return;
    }
    if (outcome === 'won') {
      this.audio.chime('stamp');
      this.pauseFor(1.6, 'Signal learned. Odd will be pleased.', () => {
        this.callbacks.onSignalWin();
        this.close(false);
      });
    }
  }

  replay(): void {
    if (!this.active || !this.game) return;
    this.game.replay();
    this.beginShow();
  }

  close(notify = true): void {
    this.active = false;
    this.mode = 'idle';
    this.pending = null;
    this.game = null;
    this.panel.hide();
    if (notify) this.callbacks.onClose();
  }

  private beginShow(): void {
    this.mode = 'show';
    this.showIndex = 0;
    this.timer = 0.5;
    this.panel.setEnabled(false);
    this.panel.setStatus('Watch the lanterns...');
  }

  private pauseFor(seconds: number, status: string, action: () => void): void {
    this.mode = 'pause';
    this.timer = seconds;
    this.pending = action;
    this.panel.setEnabled(false);
    this.panel.setStatus(status);
  }

  private flash(lantern: number): void {
    this.lighthouse.flashLantern(lantern, 0.5);
    this.panel.flash(lantern);
    this.audio.lanternTone(lantern);
  }
}

export class FishingMinigame {
  readonly panel: FishingPanel;
  active = false;
  private game: FishingGame | null = null;
  private rippleTimer = 0;
  private doneTimer = -1;

  constructor(
    private readonly water: WaterSystem,
    private readonly audio: AudioEngine,
    private readonly callbacks: MinigameCallbacks,
  ) {
    this.panel = new FishingPanel({
      onStrike: () => this.strike(),
      onClose: () => this.close(),
    });
  }

  start(needed = 3): void {
    this.active = true;
    this.doneTimer = -1;
    this.rippleTimer = 0;
    this.game = new FishingGame({ needed: Math.max(1, needed), speed: 0.62, sweetWidth: 0.24 });
    this.panel.show();
    this.panel.setStatus('Strike while the marker is over the bright water.');
    this.panel.render(this.game.snapshot);
  }

  update(delta: number): void {
    if (!this.active || !this.game) return;
    this.game.update(delta);
    this.panel.render(this.game.snapshot);
    this.rippleTimer -= delta;
    if (this.rippleTimer <= 0) {
      this.rippleTimer = 1.5;
      this.water.splashAt(FISHING_SPOT.x - 1 + Math.random() * 3, FISHING_SPOT.z - 3 - Math.random() * 3);
    }
    if (this.game.done && this.doneTimer < 0) this.doneTimer = 1.2;
    if (this.doneTimer > 0) {
      this.doneTimer -= delta;
      if (this.doneTimer <= 0) {
        this.callbacks.onFishingDone();
        this.close(false);
      }
    }
  }

  strike(): void {
    // During the 1.2s close delay the game is done: extra presses must not
    // replay the splash/catch audio or count another fish.
    if (!this.active || !this.game || this.game.done) return;
    const result = this.game.strike();
    this.panel.render(this.game.snapshot);
    this.water.splashAt(FISHING_SPOT.x, FISHING_SPOT.z - 4);
    if (result === 'missed') {
      this.audio.chime('miss');
      this.panel.flash('missed');
      return;
    }
    this.audio.splash();
    this.audio.chime('catch');
    this.panel.flash(result);
    this.callbacks.onFishCaught();
  }

  close(notify = true): void {
    this.active = false;
    this.game = null;
    this.doneTimer = -1;
    this.panel.hide();
    if (notify) this.callbacks.onClose();
  }
}
