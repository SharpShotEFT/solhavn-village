/**
 * Deterministic terrain for Solhavn.
 *
 * Everything here is pure maths: the same (x, z) always returns the same
 * height, in the browser and in tests. The Three.js mesh in
 * `src/world/terrainMesh.ts` samples these functions; the player controller
 * and collision code do too, so what you see is what you walk on.
 */

export const WATER_LEVEL = 0;

/** The playable rectangle. Outside it the world simply ends. */
export const WORLD_BOUNDS = {
  minX: -78,
  maxX: 78,
  minZ: -68,
  maxZ: 58,
} as const;

export interface Point2 {
  x: number;
  z: number;
}

/** Arched wooden footbridge across the stream. */
export const BRIDGE = {
  x: 0,
  z: 18,
  halfWidth: 2.5,
  halfLength: 4.8,
  deckBase: 4.3,
  rise: 1.5,
  /** Local terrace height the path settles to at both ends. */
  approachY: 4.3,
} as const;

/** Timber pier reaching into the fjord. */
export const PIER = {
  minX: 7,
  maxX: 14,
  minZ: -32,
  maxZ: -4,
  deckY: 1.05,
} as const;

/** Grassy headland the lighthouse stands on. */
export const LIGHTHOUSE_CLIFF = {
  x: 36,
  z: 0,
  radius: 14,
  height: 5.2,
} as const;

/** Centre line of the brook, from the eastern hills down to the meadow pond. */
export const STREAM_POINTS: readonly Point2[] = [
  { x: 52, z: 30 },
  { x: 34, z: 24 },
  { x: 18, z: 20 },
  { x: 0, z: 18 },
  { x: -18, z: 19 },
  { x: -34, z: 21 },
  { x: -50, z: 24 },
];

export const STREAM_HALF_WIDTH = 2.4;

/** Small pond at the western end of the brook. */
export const POND = { x: -50, z: 24, radius: 6 } as const;

/** Flat village terrace where the bakery, boathouses and pier path meet. */
export const HARBOR_TERRACE = { x: 0, z: 4, radius: 18, y: 2.1 } as const;

/** Quiet meadow terrace for the garden. */
export const MEADOW_TERRACE = { x: -36, z: 16, radius: 13, y: 4.6 } as const;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  if (edge0 === edge1) return value < edge0 ? 0 : 1;
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Distance from a point to a line segment, in the XZ plane. */
export function distanceToSegment(px: number, pz: number, a: Point2, b: Point2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSq = dx * dx + dz * dz;
  if (lengthSq === 0) return Math.hypot(px - a.x, pz - a.z);
  const t = clamp(((px - a.x) * dx + (pz - a.z) * dz) / lengthSq, 0, 1);
  return Math.hypot(px - (a.x + dx * t), pz - (a.z + dz * t));
}

export function distanceToPolyline(px: number, pz: number, points: readonly Point2[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length - 1; i += 1) {
    best = Math.min(best, distanceToSegment(px, pz, points[i], points[i + 1]));
  }
  return best;
}

/** Winding shoreline: negative z is the fjord. */
export function shoreZAt(x: number): number {
  return -10 + 3 * Math.sin(x * 0.025) + 1.5 * Math.sin(x * 0.07 + 1.1);
}

export function streamDistance(x: number, z: number): number {
  return distanceToPolyline(x, z, STREAM_POINTS);
}

export function isOnBridge(x: number, z: number): boolean {
  return Math.abs(x - BRIDGE.x) <= BRIDGE.halfWidth && Math.abs(z - BRIDGE.z) <= BRIDGE.halfLength;
}

export function isOnPier(x: number, z: number): boolean {
  return x >= PIER.minX && x <= PIER.maxX && z >= PIER.minZ && z <= PIER.maxZ;
}

/** Height of the bridge deck at a given z (arch profile). */
export function bridgeDeckHeight(z: number): number {
  const t = clamp((z - (BRIDGE.z - BRIDGE.halfLength)) / (BRIDGE.halfLength * 2), 0, 1);
  return BRIDGE.deckBase + Math.sin(Math.PI * t) * BRIDGE.rise;
}

function radialFalloff(x: number, z: number, cx: number, cz: number, radius: number): number {
  const d = Math.hypot(x - cx, z - cz);
  return 1 - smoothstep(radius * 0.25, radius, d);
}

/**
 * Ground before bridges, piers or the stream bed are applied.
 * Hillside rises southwards from the shore, with a lighthouse headland,
 * rolling hills and two flattened terraces.
 */
function groundHeight(x: number, z: number): number {
  const shore = shoreZAt(x);
  const inland = z - shore;

  let h: number;
  if (inland < 0) {
    // Seabed: drops away from the shoreline.
    h = inland * 0.24;
  } else {
    h = Math.min(inland, 16) * 0.14 + Math.max(0, inland - 16) * 0.17;
  }

  // Rolling hills only inland, so the fjord bed stays smooth.
  const inlandMask = smoothstep(2, 14, inland);
  h +=
    inlandMask *
    (1.15 * Math.sin(x * 0.045 + 0.7) * Math.cos(z * 0.04) +
      0.65 * Math.sin((x + z) * 0.09 + 1.3) +
      0.35 * Math.cos(x * 0.11 - z * 0.07));

  // Lighthouse headland.
  h += LIGHTHOUSE_CLIFF.height * radialFalloff(x, z, LIGHTHOUSE_CLIFF.x, LIGHTHOUSE_CLIFF.z, LIGHTHOUSE_CLIFF.radius);

  // Village terraces.
  const harbor = radialFalloff(x, z, HARBOR_TERRACE.x, HARBOR_TERRACE.z, HARBOR_TERRACE.radius);
  h = lerp(h, HARBOR_TERRACE.y, harbor * 0.85);
  const meadow = radialFalloff(x, z, MEADOW_TERRACE.x, MEADOW_TERRACE.z, MEADOW_TERRACE.radius);
  h = lerp(h, MEADOW_TERRACE.y, meadow * 0.8);

  // Bridge approaches settle to one level so both ends meet the deck.
  const bridgeDist = Math.hypot(x - BRIDGE.x, z - BRIDGE.z);
  const bridgeFlat = 1 - smoothstep(6, 13, bridgeDist);
  h = lerp(h, BRIDGE.approachY, bridgeFlat * 0.8);

  // Stream bed: a soft ravine along the brook.
  const stream = streamDistance(x, z);
  const streamCut = (1 - smoothstep(0.6, STREAM_HALF_WIDTH + 2.2, stream)) * 1.7;
  h -= streamCut;

  // Pond basin at the western end.
  const pond = 1 - smoothstep(1, POND.radius, Math.hypot(x - POND.x, z - POND.z));
  h -= pond * 1.2;

  return h;
}

/** Walkable ground height, including the bridge deck and pier planks. */
export function heightAt(x: number, z: number): number {
  const ground = groundHeight(x, z);
  if (isOnBridge(x, z)) return Math.max(ground, bridgeDeckHeight(z));
  if (isOnPier(x, z)) return Math.max(ground, PIER.deckY);
  return ground;
}

/** Ground height without man-made decks, used for placing scenery. */
export function naturalHeightAt(x: number, z: number): number {
  return groundHeight(x, z);
}

/** True where the player would be in water rather than on land or a deck. */
export function isWaterAt(x: number, z: number): boolean {
  if (isOnBridge(x, z) || isOnPier(x, z)) return false;
  if (z < shoreZAt(x)) return true;
  if (streamDistance(x, z) < STREAM_HALF_WIDTH * 0.6) return true;
  if (Math.hypot(x - POND.x, z - POND.z) < POND.radius * 0.7) return true;
  return false;
}

/** Approximate slope in metres per metre, for colouring and tests. */
export function slopeAt(x: number, z: number, step = 0.5): number {
  const dx = heightAt(x + step, z) - heightAt(x - step, z);
  const dz = heightAt(x, z + step) - heightAt(x, z - step);
  return Math.hypot(dx, dz) / (2 * step);
}

export function inWorldBounds(x: number, z: number, margin = 0): boolean {
  return (
    x >= WORLD_BOUNDS.minX + margin &&
    x <= WORLD_BOUNDS.maxX - margin &&
    z >= WORLD_BOUNDS.minZ + margin &&
    z <= WORLD_BOUNDS.maxZ - margin
  );
}
