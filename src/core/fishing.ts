/**
 * The dock fishing timing minigame: a marker slides back and forth along
 * a bar and the player strikes while it is inside the sweet zone. Pure
 * logic so it can be unit tested; the dock ripple and splash read it.
 */

export interface FishingOptions {
  needed?: number;
  /** Marker travel per second, as a fraction of the bar. */
  speed?: number;
  /** Sweet zone width as a fraction of the bar. */
  sweetWidth?: number;
  rng?: () => number;
}

export interface FishingSnapshot {
  marker: number;
  direction: 1 | -1;
  sweetStart: number;
  sweetWidth: number;
  catches: number;
  needed: number;
  done: boolean;
  /** Result of the most recent strike. */
  lastStrike: 'caught' | 'missed' | 'done' | null;
}

export type StrikeResult = 'caught' | 'missed' | 'done';

export class FishingGame {
  readonly needed: number;
  private readonly speed: number;
  private readonly sweetWidth: number;
  private readonly rng: () => number;
  private marker = 0;
  private direction: 1 | -1 = 1;
  private sweetStart = 0.4;
  private catches = 0;
  private lastStrike: FishingSnapshot['lastStrike'] = null;

  constructor(options: FishingOptions = {}) {
    this.needed = Math.max(1, options.needed ?? 3);
    this.speed = options.speed ?? 0.62;
    this.sweetWidth = Math.min(0.8, Math.max(0.1, options.sweetWidth ?? 0.24));
    this.rng = options.rng ?? Math.random;
    this.sweetStart = this.randomSweetStart();
  }

  get done(): boolean {
    return this.catches >= this.needed;
  }

  update(delta: number): void {
    if (this.done) return;
    const step = this.speed * Math.max(0, delta);
    this.marker += step * this.direction;
    if (this.marker >= 1) {
      this.marker = 1 - (this.marker - 1);
      this.direction = -1;
    } else if (this.marker <= 0) {
      this.marker = -this.marker;
      this.direction = 1;
    }
  }

  /** Player pressed E / Space / tapped. */
  strike(): StrikeResult {
    if (this.done) {
      this.lastStrike = 'done';
      return 'done';
    }
    const inZone = this.marker >= this.sweetStart && this.marker <= this.sweetStart + this.sweetWidth;
    if (!inZone) {
      this.lastStrike = 'missed';
      return 'missed';
    }
    this.catches += 1;
    this.lastStrike = this.catches >= this.needed ? 'done' : 'caught';
    if (!this.done) this.sweetStart = this.randomSweetStart();
    return this.lastStrike === 'done' ? 'done' : 'caught';
  }

  get snapshot(): FishingSnapshot {
    return {
      marker: this.marker,
      direction: this.direction,
      sweetStart: this.sweetStart,
      sweetWidth: this.sweetWidth,
      catches: this.catches,
      needed: this.needed,
      done: this.done,
      lastStrike: this.lastStrike,
    };
  }

  private randomSweetStart(): number {
    const room = 1 - this.sweetWidth;
    return Math.min(room, Math.max(0, this.rng() * room));
  }
}
