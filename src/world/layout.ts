/**
 * Placement constants shared by the world, the characters and (in later
 * parts) the quests, compass, map and journal. Keeping them here means a
 * landmark has exactly one position in the whole project.
 */

import { BRIDGE, PIER, WATER_LEVEL, WORLD_BOUNDS, distanceToPolyline, type Point2 } from '../core/terrain';

export { BRIDGE, PIER, WATER_LEVEL, WORLD_BOUNDS };

export const VILLAGE_NAME = 'Solhavn';

/** Player start, on the hill looking down towards the harbour. */
export const SPAWN = { x: 0, z: 46, yaw: 0 } as const;

/** Camera framing that composes the opening harbour sightline. */
export const OPENING_CAMERA = { yaw: -0.1, pitch: 0.18, distance: 8.5 } as const;

/** Main path down the hill, over the bridge, to the pier. */
export const MAIN_PATH: readonly Point2[] = [
  { x: 0, z: 56 },
  { x: 0, z: 44 },
  { x: 0, z: 30 },
  { x: 0, z: 22.8 },
  { x: 0, z: 13.2 },
  { x: 2, z: 9 },
  { x: 6, z: 4 },
  { x: 8.5, z: -3 },
  { x: 10.5, z: -8 },
];

/** Side paths branching off the main path. */
export const SIDE_PATHS: ReadonlyArray<readonly Point2[]> = [
  // Bakery square.
  [
    { x: 2, z: 9 },
    { x: -4, z: 8.5 },
    { x: -8, z: 7.5 },
  ],
  // Up to the lighthouse headland.
  [
    { x: 6, z: 4 },
    { x: 15, z: 5 },
    { x: 23, z: 7 },
    { x: 30, z: 5 },
    { x: 33, z: 2 },
  ],
  // Meadow garden.
  [
    { x: -4, z: 8.5 },
    { x: -14, z: 10 },
    { x: -24, z: 12 },
    { x: -32, z: 14 },
  ],
  // Boatyard.
  [
    { x: 8.5, z: -3 },
    { x: 16, z: -2 },
    { x: 22, z: 1 },
  ],
];

export const PATH_HALF_WIDTH = 2.3;

export function pathDistance(x: number, z: number): number {
  let best = distanceToPolyline(x, z, MAIN_PATH);
  for (const side of SIDE_PATHS) best = Math.min(best, distanceToPolyline(x, z, side));
  return best;
}

export interface BuildingSpot {
  id: string;
  x: number;
  z: number;
  rotationY: number;
  width: number;
  depth: number;
}

/** Painted wooden boathouses along the harbour. */
export const RORBUS: readonly (BuildingSpot & { color: 'red' | 'ochre' | 'sage' })[] = [
  { id: 'rorbu-red', color: 'red', x: -14, z: 0, rotationY: 0.12, width: 7, depth: 5 },
  { id: 'rorbu-ochre', color: 'ochre', x: 13, z: 1.5, rotationY: -0.2, width: 6, depth: 4.6 },
  { id: 'rorbu-sage', color: 'sage', x: -22, z: 5, rotationY: 0.06, width: 6.4, depth: 4.8 },
];

export const BAKERY: BuildingSpot = {
  id: 'harbor-bakery',
  x: -8,
  z: 11,
  rotationY: 0.05,
  width: 8,
  depth: 6,
};

export const BOATYARD_SHEDS: readonly BuildingSpot[] = [
  { id: 'boatyard-shed-a', x: 24, z: 4, rotationY: -0.08, width: 6, depth: 4.5 },
  { id: 'boatyard-shed-b', x: 29, z: 1, rotationY: 0.14, width: 5, depth: 4 },
];

export const LIGHTHOUSE = {
  id: 'cliff-lighthouse',
  x: 36,
  z: 0,
  height: 13,
  baseRadius: 2.2,
} as const;

/** Hanging harbour lanterns: posts along the path and pier. */
export const LANTERN_POSTS: readonly Point2[] = [
  { x: -3.6, z: 24 },
  { x: 3.6, z: 14 },
  { x: -3.4, z: 6 },
  { x: 4.5, z: 1 },
  { x: 12.5, z: -6 },
  { x: 6, z: -7.5 },
  { x: 12.5, z: -16 },
  { x: 12.5, z: -24 },
  { x: -5, z: 8.5 },
  { x: 30, z: 4.5 },
];

export interface VillagerSpot {
  id: string;
  name: string;
  role: string;
  /** Short outfit note for the chibi builder. */
  outfit: 'baker' | 'keeper' | 'fisher' | 'shipwright' | 'botanist';
  x: number;
  z: number;
  /** Facing angle in radians, 0 looks north. */
  yaw: number;
  landmark: string;
}

/** The five villagers, at their landmarks. */
export const VILLAGER_SPOTS: readonly VillagerSpot[] = [
  {
    id: 'ingrid',
    name: 'Ingrid',
    role: 'Baker',
    outfit: 'baker',
    x: -8,
    z: 7,
    yaw: Math.PI,
    landmark: 'Harbor Bakery',
  },
  {
    id: 'odd',
    name: 'Odd',
    role: 'Lighthouse keeper',
    outfit: 'keeper',
    x: 33,
    z: 3,
    yaw: -0.8,
    landmark: 'Cliff Lighthouse',
  },
  {
    id: 'sigrid',
    name: 'Sigrid',
    role: 'Fisher',
    outfit: 'fisher',
    x: 10.5,
    z: -26,
    yaw: 0,
    landmark: 'Main Pier',
  },
  {
    id: 'bjorn',
    name: 'Bjorn',
    role: 'Shipwright',
    outfit: 'shipwright',
    x: 21,
    z: 4,
    yaw: 1.2,
    landmark: 'Boatyard',
  },
  {
    id: 'liv',
    name: 'Liv',
    role: 'Botanist',
    outfit: 'botanist',
    x: -36,
    z: 13,
    yaw: 0.6,
    landmark: 'Meadow Garden',
  },
];

export interface PickupSpot {
  id: string;
  quest: string;
  x: number;
  z: number;
}

/** Quest pickups: cloudberries, drifting timber, flower beds. */
export const QUEST_PICKUPS: readonly PickupSpot[] = [
  // Ingrid's cloudberries along the hillside path.
  { id: 'cloudberry-1', quest: 'ingrid', x: -8, z: 34 },
  { id: 'cloudberry-2', quest: 'ingrid', x: 6, z: 28 },
  { id: 'cloudberry-3', quest: 'ingrid', x: -14, z: 22 },

  // Bjorn's drifting timber along the shoreline.
  { id: 'timber-1', quest: 'bjorn', x: 1, z: -6 },
  { id: 'timber-2', quest: 'bjorn', x: -13, z: -5 },
  { id: 'timber-3', quest: 'bjorn', x: 25, z: -8 },

  // Liv's flower beds in the meadow.
  { id: 'flowerbed-1', quest: 'liv', x: -42, z: 11 },
  { id: 'flowerbed-2', quest: 'liv', x: -33, z: 14 },
  { id: 'flowerbed-3', quest: 'liv', x: -43, z: 20 },
];

/** Fishing spot at the end of the pier. */
export const FISHING_SPOT = { x: 10.5, z: -29 } as const;

/** Where the signal lanterns stand near the lighthouse. */
export const SIGNAL_LANTERNS: readonly Point2[] = [
  { x: 31, z: 1.5 },
  { x: 32.4, z: 3.4 },
  { x: 30.4, z: 4.4 },
];

export interface DiscoverySpot {
  id: string;
  name: string;
  hint: string;
  x: number;
  z: number;
}

/** Cozy hidden discoveries for the journal. */
export const DISCOVERIES: readonly DiscoverySpot[] = [
  { id: 'puffin', name: 'The puffin', hint: 'A small orange beak near the rocks by the pier', x: 18, z: -5 },
  {
    id: 'lighthouse-bench',
    name: 'Lighthouse view bench',
    hint: 'Sit a while where the cliff looks over the fjord',
    x: 30,
    z: 7,
  },
  { id: 'rune-stone', name: 'Old rune stone', hint: 'Mossy carving up the hillside path', x: -24, z: 28 },
  { id: 'old-anchor', name: 'The old anchor', hint: 'Rusted iron among the shore rocks', x: 16, z: -9 },
];

/** Bench positions. */
export const BENCHES: readonly Point2[] = [
  { x: 30, z: 7 },
  { x: -3, z: 30 },
  { x: -39, z: 16 },
];

/** Wind chimes in the meadow garden. */
export const WIND_CHIMES: readonly Point2[] = [
  { x: -40, z: 17 },
  { x: -32, z: 19 },
];

/** Clearings the tree scatter keeps out of, in addition to paths and water. */
export const TREE_CLEARINGS: readonly { x: number; z: number; radius: number }[] = [
  ...RORBUS.map((b) => ({ x: b.x, z: b.z, radius: 8 })),
  { x: BAKERY.x, z: BAKERY.z, radius: 9 },
  ...BOATYARD_SHEDS.map((b) => ({ x: b.x, z: b.z, radius: 8 })),
  { x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, radius: 9 },
  { x: -36, z: 16, radius: 12 },
  { x: 0, z: 46, radius: 7 },
  // Keeps the spawn-to-lighthouse sightline free of birch canopy.
  { x: 16, z: 26, radius: 7 },
  { x: 10.5, z: -20, radius: 8 },
];
