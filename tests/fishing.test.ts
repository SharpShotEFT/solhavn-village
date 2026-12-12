import { describe, expect, it } from 'vitest';
import { FishingGame } from '../src/core/fishing';

describe('FishingGame', () => {
  it('bounces the marker between the ends of the bar', () => {
    const game = new FishingGame({ speed: 1, rng: () => 0 });
    game.update(0.5);
    expect(game.snapshot.marker).toBeCloseTo(0.5, 6);
    game.update(0.75);
    expect(game.snapshot.marker).toBeCloseTo(0.75, 6);
    expect(game.snapshot.direction).toBe(-1);
    game.update(0.5);
    expect(game.snapshot.marker).toBeCloseTo(0.25, 6);
  });

  it('catches only inside the sweet zone', () => {
    const game = new FishingGame({ speed: 1, sweetWidth: 0.2, rng: () => 0.5 });
    // rng 0.5 with width 0.2 gives a zone at 0.4..0.6.
    expect(game.snapshot.sweetStart).toBeCloseTo(0.4, 6);
    game.update(0.2);
    expect(game.strike()).toBe('missed');
    expect(game.snapshot.catches).toBe(0);
    game.update(0.3);
    expect(game.strike()).toBe('caught');
    expect(game.snapshot.catches).toBe(1);
  });

  it('finishes after the required number of fish', () => {
    const game = new FishingGame({ needed: 2, speed: 1, sweetWidth: 0.3, rng: () => 0 });
    // Zone at 0..0.3: the marker starts at 0, inside it.
    expect(game.strike()).toBe('caught');
    expect(game.strike()).toBe('done');
    expect(game.done).toBe(true);
    expect(game.strike()).toBe('done');
    const marker = game.snapshot.marker;
    game.update(1);
    expect(game.snapshot.marker).toBe(marker);
  });

  it('moves the sweet zone after each catch', () => {
    let value = 0;
    const game = new FishingGame({ speed: 1, sweetWidth: 0.2, rng: () => value });
    expect(game.snapshot.sweetStart).toBe(0);
    game.strike();
    value = 1;
    // The marker has not moved yet, so the next strike is still inside the old zone.
    game.strike();
    expect(game.snapshot.sweetStart).toBeCloseTo(0.8, 6);
  });

  it('clamps the sweet zone width and needs at least one fish', () => {
    expect(new FishingGame({ sweetWidth: 0.01 }).snapshot.sweetWidth).toBe(0.1);
    expect(new FishingGame({ sweetWidth: 5 }).snapshot.sweetWidth).toBe(0.8);
    const easy = new FishingGame({ needed: 0, rng: () => 0 });
    expect(easy.needed).toBe(1);
    expect(easy.strike()).toBe('done');
    expect(easy.done).toBe(true);
  });

  it('ignores negative time steps', () => {
    const game = new FishingGame({ speed: 1, rng: () => 0.5 });
    game.update(-2);
    // The marker stays at the left end (the boundary branch may leave it as -0).
    expect(game.snapshot.marker).toBeCloseTo(0, 6);
    expect(game.snapshot.direction).toBe(1);
  });

  it('reflects off both ends of the bar', () => {
    const game = new FishingGame({ speed: 1, rng: () => 0.5 });
    game.update(1.2);
    // 1.2 overshoots the right end by 0.2 and comes back.
    expect(game.snapshot.marker).toBeCloseTo(0.8, 6);
    expect(game.snapshot.direction).toBe(-1);
    game.update(0.4);
    expect(game.snapshot.marker).toBeCloseTo(0.4, 6);
    expect(game.snapshot.direction).toBe(-1);
    game.update(0.6);
    // 0.4 - 0.6 overshoots the left end by 0.2.
    expect(game.snapshot.marker).toBeCloseTo(0.2, 6);
    expect(game.snapshot.direction).toBe(1);
    game.update(0.9);
    // 0.2 + 0.9 overshoots the right end by 0.1.
    expect(game.snapshot.marker).toBeCloseTo(0.9, 6);
    expect(game.snapshot.direction).toBe(-1);
  });
});
