import { describe, expect, it } from 'vitest';
import { GameClock, MINUTES_PER_DAY } from '../src/core/clock';

describe('GameClock', () => {
  it('starts at 08:00 with a padded label', () => {
    const clock = new GameClock();
    expect(clock.totalMinutes).toBe(480);
    expect(clock.hours).toBe(8);
    expect(clock.minuteOfHour).toBe(0);
    expect(clock.format()).toBe('08:00');
  });

  it('advances one game minute per real second', () => {
    const clock = new GameClock();
    clock.update(1);
    expect(clock.totalMinutes).toBe(481);
    clock.update(59.5);
    expect(clock.format()).toBe('09:00');
    expect(clock.hours).toBe(9);
  });

  it('honours a custom minutes-per-second rate', () => {
    const clock = new GameClock(0, 30);
    clock.update(2);
    expect(clock.totalMinutes).toBe(60);
  });

  it('wraps past midnight instead of growing', () => {
    const clock = new GameClock(MINUTES_PER_DAY - 1);
    clock.advance(2);
    expect(clock.totalMinutes).toBe(1);
    expect(clock.format()).toBe('00:01');
  });

  it('normalises negative and oversized starts and set values', () => {
    expect(new GameClock(-30).format()).toBe('23:30');
    expect(new GameClock(MINUTES_PER_DAY + 125).format()).toBe('02:05');
    const clock = new GameClock();
    clock.set(-60);
    expect(clock.format()).toBe('23:00');
    clock.set(MINUTES_PER_DAY * 2 + 90);
    expect(clock.format()).toBe('01:30');
  });

  it('peaks daylight at noon and is dark at night', () => {
    const clock = new GameClock();
    clock.set(12 * 60);
    expect(clock.daylight).toBeCloseTo(1, 6);
    clock.set(6 * 60);
    expect(clock.daylight).toBeCloseTo(0, 6);
    clock.set(18 * 60);
    expect(clock.daylight).toBeCloseTo(0, 6);
    clock.set(0);
    expect(clock.daylight).toBe(0);
    clock.set(3 * 60);
    expect(clock.daylight).toBe(0);
    clock.set(9 * 60);
    expect(clock.daylight).toBeGreaterThan(0.5);
  });
});
