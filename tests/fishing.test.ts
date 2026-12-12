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
});
