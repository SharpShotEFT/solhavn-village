import { describe, expect, it } from 'vitest';
import {
  BRIDGE,
  PIER,
  STREAM_POINTS,
  WATER_LEVEL,
  WORLD_BOUNDS,
  bridgeDeckHeight,
  clamp,
  distanceToPolyline,
  distanceToSegment,
  heightAt,
  inWorldBounds,
  isOnBridge,
  isOnPier,
  isWaterAt,
  lerp,
  naturalHeightAt,
  shoreZAt,
  slopeAt,
  smoothstep,
  streamDistance,
} from '../src/core/terrain';

describe('heightAt', () => {
  it('is deterministic', () => {
    for (const [x, z] of [
      [0, 0],
      [12.5, -33.2],
      [-44, 18],
      [60, 40],
    ]) {
      expect(heightAt(x, z)).toBe(heightAt(x, z));
      expect(heightAt(x, z)).toBeCloseTo(heightAt(x, z), 12);
    }
  });

  it('puts the fjord below the water line and the village above it', () => {
    expect(heightAt(0, -50)).toBeLessThan(WATER_LEVEL);
    expect(heightAt(0, 46)).toBeGreaterThan(WATER_LEVEL + 1);
    expect(heightAt(-36, 16)).toBeGreaterThan(WATER_LEVEL + 1);
  });

  it('rises from the shore up the hillside', () => {
    expect(heightAt(0, 40)).toBeGreaterThan(heightAt(0, 0));
    expect(shoreZAt(0)).toBeLessThan(0);
  });

  it('arches the bridge deck above both approaches', () => {
    expect(bridgeDeckHeight(BRIDGE.z)).toBeGreaterThan(bridgeDeckHeight(BRIDGE.z - BRIDGE.halfLength));
    expect(bridgeDeckHeight(BRIDGE.z)).toBeGreaterThan(bridgeDeckHeight(BRIDGE.z + BRIDGE.halfLength));
    expect(heightAt(BRIDGE.x, BRIDGE.z)).toBeGreaterThanOrEqual(bridgeDeckHeight(BRIDGE.z));
    expect(heightAt(BRIDGE.x, BRIDGE.z)).toBeGreaterThan(heightAt(BRIDGE.x, BRIDGE.z - BRIDGE.halfLength - 2));
  });

  it('keeps the pier deck level and walkable', () => {
    const middleX = (PIER.minX + PIER.maxX) / 2;
    expect(heightAt(middleX, -20)).toBeCloseTo(PIER.deckY, 5);
    expect(heightAt(middleX, -30)).toBeCloseTo(PIER.deckY, 5);
    expect(isOnPier(middleX, -20)).toBe(true);
    expect(isOnPier(middleX, 20)).toBe(false);
  });

  it('has a finite slope everywhere sampled', () => {
    for (let x = -60; x <= 60; x += 13) {
      for (let z = -50; z <= 50; z += 13) {
        expect(Number.isFinite(slopeAt(x, z))).toBe(true);
        expect(slopeAt(x, z)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('differs from natural ground only where a deck is built', () => {
    expect(heightAt(0, 30)).toBeCloseTo(naturalHeightAt(0, 30), 8);
    expect(heightAt(BRIDGE.x, BRIDGE.z)).not.toBeCloseTo(naturalHeightAt(BRIDGE.x, BRIDGE.z), 3);
  });
});

describe('water', () => {
  it('marks the fjord and the brook as water', () => {
    expect(isWaterAt(0, -40)).toBe(true);
    expect(isWaterAt(STREAM_POINTS[0].x, STREAM_POINTS[0].z)).toBe(true);
    expect(streamDistance(STREAM_POINTS[0].x, STREAM_POINTS[0].z)).toBeLessThan(0.01);
  });

  it('lets you cross the bridge and walk the pier dry', () => {
    expect(isOnBridge(BRIDGE.x, BRIDGE.z)).toBe(true);
    expect(isWaterAt(BRIDGE.x, BRIDGE.z)).toBe(false);
    expect(isWaterAt((PIER.minX + PIER.maxX) / 2, -20)).toBe(false);
  });

  it('keeps the village centre on dry land', () => {
    expect(isWaterAt(0, 46)).toBe(false);
    expect(isWaterAt(-36, 16)).toBe(false);
  });
});

describe('world bounds', () => {
  it('contains the village and rejects far-away points', () => {
    expect(inWorldBounds(0, 0)).toBe(true);
    expect(inWorldBounds(WORLD_BOUNDS.minX + 1, WORLD_BOUNDS.maxZ - 1)).toBe(true);
    expect(inWorldBounds(WORLD_BOUNDS.maxX + 5, 0)).toBe(false);
    expect(inWorldBounds(0, WORLD_BOUNDS.minZ - 5)).toBe(false);
  });

  it('respects a margin', () => {
    expect(inWorldBounds(WORLD_BOUNDS.maxX - 2, 0, 5)).toBe(false);
    expect(inWorldBounds(WORLD_BOUNDS.maxX - 6, 0, 5)).toBe(true);
  });
});

describe('math helpers', () => {
  it('clamps between the edges', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(50, 0, 10)).toBe(10);
  });

  it('lerps and handles a zero-length range', () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(lerp(10, 20, 1)).toBe(20);
  });

  it('smoothsteps with flat ends and a midpoint', () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5, 6);
    expect(smoothstep(0, 1, 2)).toBe(1);
    expect(smoothstep(3, 3, 2)).toBe(0);
    expect(smoothstep(3, 3, 4)).toBe(1);
    // Monotonic in between.
    expect(smoothstep(0, 1, 0.25)).toBeLessThan(smoothstep(0, 1, 0.75));
  });

  it('measures distance to a segment', () => {
    const a = { x: 0, z: 0 };
    const b = { x: 10, z: 0 };
    expect(distanceToSegment(5, 3, a, b)).toBeCloseTo(3, 6);
    expect(distanceToSegment(-4, 0, a, b)).toBeCloseTo(4, 6);
    expect(distanceToSegment(14, 0, a, b)).toBeCloseTo(4, 6);
    expect(distanceToSegment(5, 0, a, b)).toBe(0);
    // A degenerate segment behaves like a point.
    expect(distanceToSegment(3, 4, a, a)).toBeCloseTo(5, 6);
  });

  it('takes the nearest segment of a polyline', () => {
    const line = [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 10, z: 10 },
    ];
    expect(distanceToPolyline(5, 2, line)).toBeCloseTo(2, 6);
    expect(distanceToPolyline(12, 5, line)).toBeCloseTo(2, 6);
    expect(distanceToPolyline(10, 5, line)).toBe(0);
    expect(distanceToPolyline(0, 0, [{ x: 0, z: 0 }])).toBe(Number.POSITIVE_INFINITY);
  });
});
