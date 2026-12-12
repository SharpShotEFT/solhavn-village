import { describe, expect, it } from 'vitest';
import { createRng, pick, range } from '../src/core/rng';

describe('createRng', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = createRng(1234);
    const b = createRng(1234);
    const first = [a(), a(), a(), a()];
    const second = [b(), b(), b(), b()];
    expect(first).toEqual(second);
  });

  it('gives different sequences for different seeds', () => {
    const a = createRng(1);
    const b = createRng(2);
    expect([a(), a(), a()]).not.toEqual([b(), b(), b()]);
  });

  it('stays inside [0, 1)', () => {
    const rng = createRng(42);
    for (let i = 0; i < 1000; i += 1) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('is roughly uniform, not stuck on one value', () => {
    const rng = createRng(7);
    const buckets = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i += 1) buckets[Math.floor(rng() * 4)]! += 1;
    for (const count of buckets) expect(count).toBeGreaterThan(800);
  });
});

describe('range and pick', () => {
  it('maps the rng into the requested interval', () => {
    expect(range(() => 0, 5, 10)).toBe(5);
    expect(range(() => 0.5, 5, 10)).toBe(7.5);
    expect(range(() => 0.999, -2, 2)).toBeCloseTo(1.996, 6);
  });

  it('picks an item from the list for any rng value', () => {
    const items = ['a', 'b', 'c'] as const;
    expect(pick(() => 0, items)).toBe('a');
    expect(pick(() => 0.5, items)).toBe('b');
    expect(pick(() => 0.999, items)).toBe('c');
    expect(pick(() => 1, items)).toBe('a');
  });
});
