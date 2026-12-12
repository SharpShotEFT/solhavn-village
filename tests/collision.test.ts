import { describe, expect, it } from 'vitest';
import {
  aabbObstacle,
  circleObstacle,
  clampToBounds,
  isWalkable,
  resolveAabb,
  resolveCircle,
  resolveObstacles,
  type Bounds,
} from '../src/core/collision';

const bounds: Bounds = { minX: -10, maxX: 10, minZ: -10, maxZ: 10 };

describe('resolveCircle', () => {
  it('leaves a clear circle untouched', () => {
    const result = resolveCircle({ x: 5, z: 5 }, 0.5, circleObstacle(0, 0, 1));
    expect(result).toEqual({ x: 5, z: 5 });
  });

  it('pushes a circle out along the shortest direction', () => {
    const result = resolveCircle({ x: 0.5, z: 0 }, 0.5, circleObstacle(0, 0, 1));
    expect(Math.hypot(result.x, result.z)).toBeCloseTo(1.5, 6);
    expect(result.z).toBeCloseTo(0, 6);
  });

  it('handles a circle exactly at the centre deterministically', () => {
    const result = resolveCircle({ x: 0, z: 0 }, 0.5, circleObstacle(0, 0, 1));
    expect(result.x).toBeCloseTo(1.5, 6);
    expect(result.z).toBeCloseTo(0, 6);
  });
});

describe('resolveAabb', () => {
  const box = aabbObstacle(0, 0, 4, 4);

  it('leaves a clear circle untouched', () => {
    expect(resolveAabb({ x: 8, z: 8 }, 0.5, box)).toEqual({ x: 8, z: 8 });
  });

  it('pushes out through the left face', () => {
    const result = resolveAabb({ x: -0.2, z: 2 }, 0.5, box);
    expect(result.x).toBeCloseTo(-0.5, 6);
    expect(result.z).toBeCloseTo(2, 6);
  });

  it('pushes out through the nearest face when inside', () => {
    const result = resolveAabb({ x: 0.2, z: 2 }, 0.5, box);
    expect(result.x).toBeCloseTo(-0.5, 6);
  });

  it('handles corners', () => {
    const result = resolveAabb({ x: -0.3, z: -0.3 }, 0.5, box);
    expect(Math.hypot(result.x, result.z)).toBeCloseTo(0.5, 6);
  });
});

describe('bounds', () => {
  it('clamps a circle inside the world', () => {
    expect(clampToBounds({ x: 20, z: -20 }, 1, bounds)).toEqual({ x: 9, z: -9 });
    expect(clampToBounds({ x: 0, z: 0 }, 1, bounds)).toEqual({ x: 0, z: 0 });
  });
});

describe('resolveObstacles', () => {
  it('settles between two overlapping boxes', () => {
    const obstacles = [aabbObstacle(-4, -4, -1, 1), aabbObstacle(1, -4, 4, 1)];
    const result = resolveObstacles({ x: 0.2, z: 0 }, 0.4, obstacles);
    expect(result.x).toBeGreaterThanOrEqual(-0.6);
    expect(result.x).toBeLessThanOrEqual(0.6);
  });

  it('keeps the resolved position within the bounds', () => {
    const result = resolveObstacles({ x: 9.9, z: 9.9 }, 0.5, [], bounds);
    expect(result.x).toBeLessThanOrEqual(9.5);
    expect(result.z).toBeLessThanOrEqual(9.5);
  });
});

describe('isWalkable', () => {
  it('rejects water and accepts dry land', () => {
    const options = { bounds, isWater: (x: number) => x > 0 };
    expect(isWalkable(-2, 0, 0.5, options)).toBe(true);
    expect(isWalkable(2, 0, 0.5, options)).toBe(false);
  });

  it('rejects points outside the bounds', () => {
    expect(isWalkable(11, 0, 0.5, { bounds })).toBe(false);
    expect(isWalkable(0, -11, 0.5, { bounds })).toBe(false);
  });

  it('rejects overlapping obstacles', () => {
    const options = { bounds, obstacles: [circleObstacle(0, 0, 1)] };
    expect(isWalkable(0.5, 0, 0.5, options)).toBe(false);
    expect(isWalkable(3, 0, 0.5, options)).toBe(true);
  });
});
