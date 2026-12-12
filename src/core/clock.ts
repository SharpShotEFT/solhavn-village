/**
 * In-game clock. Starts at 08:00 and advances one game minute per real
 * second, so a full day takes 24 real minutes.
 */

export const MINUTES_PER_DAY = 24 * 60;

export class GameClock {
  private minutes: number;

  constructor(
    startMinutes = 8 * 60,
    private readonly minutesPerSecond = 1,
  ) {
    this.minutes = ((startMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  }

  update(deltaSeconds: number): void {
    this.advance(deltaSeconds * this.minutesPerSecond);
  }

  advance(gameMinutes: number): void {
    this.minutes = (this.minutes + gameMinutes) % MINUTES_PER_DAY;
  }

  get totalMinutes(): number {
    return this.minutes;
  }

  get hours(): number {
    return Math.floor(this.minutes / 60);
  }

  get minuteOfHour(): number {
    return Math.floor(this.minutes % 60);
  }

  /** "08:00" */
  format(): string {
    return `${String(this.hours).padStart(2, '0')}:${String(this.minuteOfHour).padStart(2, '0')}`;
  }

  /** 0 at sunrise-ish 6:00, 1 at 18:00; useful for tinting the sky later. */
  get daylight(): number {
    const h = this.minutes / 60;
    if (h < 6 || h > 18) return 0;
    return Math.sin(((h - 6) / 12) * Math.PI);
  }

  set(totalMinutes: number): void {
    this.minutes = ((totalMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  }
}
