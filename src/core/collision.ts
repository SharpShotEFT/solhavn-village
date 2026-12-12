/**
 * Circle-based collision for the walking player.
 *
 * Kept free of Three.js so it can be unit tested: obstacles are plain
 * circles and axis-aligned boxes in the XZ plane, and every function
 * returns a corrected position instead of mutating its input.
 */

export interface Vec2 {
  x: number;
  z: number;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleObstacle {
  kind: 'circle';
  x: number;
  z: number;
  radius: number;
}

export interface AabbObstacle {
  kind: 'aabb';
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

export type Obstacle = CircleObstacle | AabbObstacle;

export function circleObstacle(x: number, z: number, radius: number): CircleObstacle {
  return { kind: 'circle', x, z, radius };
}

export function aabbObstacle(minX: number, minZ: number, maxX: number, maxZ: number): AabbObstacle {
  return { kind: 'aabb', minX, minZ, maxX, maxZ };
}

/** Clamp a circle's centre so the circle stays inside the world bounds. */
export function clampToBounds(position: Vec2, radius: number, bounds: Bounds): Vec2 {
  const minX = bounds.minX + radius;
  const maxX = bounds.maxX - radius;
  const minZ = bounds.minZ + radius;
  const maxZ = bounds.maxZ - radius;
  return {
    x: Math.min(Math.max(position.x, minX), maxX),
    z: Math.min(Math.max(position.z, minZ), maxZ),
  };
}

/** Push a circle out of another circle. Returns the corrected centre. */
export function resolveCircle(position: Vec2, radius: number, obstacle: CircleObstacle): Vec2 {
  const dx = position.x - obstacle.x;
  const dz = position.z - obstacle.z;
  const minDistance = radius + obstacle.radius;
  const distanceSq = dx * dx + dz * dz;
  if (distanceSq >= minDistance * minDistance) return { ...position };

  const distance = Math.sqrt(distanceSq);
  if (distance < 1e-6) {
    // Exactly on the centre: pick a deterministic direction.
    return { x: obstacle.x + minDistance, z: obstacle.z };
  }
  const scale = minDistance / distance;
  return { x: obstacle.x + dx * scale, z: obstacle.z + dz * scale };
}

/** Push a circle out of an axis-aligned box. Returns the corrected centre. */
export function resolveAabb(position: Vec2, radius: number, box: AabbObstacle): Vec2 {
  const nearestX = Math.min(Math.max(position.x, box.minX), box.maxX);
  const nearestZ = Math.min(Math.max(position.z, box.minZ), box.maxZ);
  const dx = position.x - nearestX;
  const dz = position.z - nearestZ;
  const distanceSq = dx * dx + dz * dz;

  if (position.x > box.minX && position.x < box.maxX && position.z > box.minZ && position.z < box.maxZ) {
    // Centre inside the box: leave through the nearest face.
    const left = position.x - box.minX;
    const right = box.maxX - position.x;
    const top = position.z - box.minZ;
    const bottom = box.maxZ - position.z;
    const smallest = Math.min(left, right, top, bottom);
    if (smallest === left) return { x: box.minX - radius, z: position.z };
    if (smallest === right) return { x: box.maxX + radius, z: position.z };
    if (smallest === top) return { x: position.x, z: box.minZ - radius };
    return { x: position.x, z: box.maxZ + radius };
  }

  if (distanceSq >= radius * radius) return { ...position };
  const distance = Math.sqrt(distanceSq);
  if (distance < 1e-6) {
    return { x: nearestX + radius, z: nearestZ };
  }
  return {
    x: nearestX + (dx / distance) * radius,
    z: nearestZ + (dz / distance) * radius,
  };
}

/**
 * Resolve one obstacle, whatever its shape.
 * Returns the input unchanged when there is no overlap.
 */
export function resolveObstacle(position: Vec2, radius: number, obstacle: Obstacle): Vec2 {
  return obstacle.kind === 'circle'
    ? resolveCircle(position, radius, obstacle)
    : resolveAabb(position, radius, obstacle);
}

/**
 * Resolve every obstacle a few times so corners between two boxes settle.
 * Bounds are applied after each pass.
 */
export function resolveObstacles(
  position: Vec2,
  radius: number,
  obstacles: readonly Obstacle[],
  bounds?: Bounds,
  iterations = 3,
): Vec2 {
  let result: Vec2 = { ...position };
  for (let i = 0; i < iterations; i += 1) {
    for (const obstacle of obstacles) {
      result = resolveObstacle(result, radius, obstacle);
    }
    if (bounds) result = clampToBounds(result, radius, bounds);
  }
  return result;
}

export interface WalkabilityOptions {
  bounds: Bounds;
  /** True where the point is water (the player cannot swim). */
  isWater?: (x: number, z: number) => boolean;
  /** Extra blockers such as buildings. */
  obstacles?: readonly Obstacle[];
}

/** Can a circle of this radius stand at this point? */
export function isWalkable(x: number, z: number, radius: number, options: WalkabilityOptions): boolean {
  const { bounds, isWater, obstacles } = options;
  if (
    x - radius < bounds.minX ||
    x + radius > bounds.maxX ||
    z - radius < bounds.minZ ||
    z + radius > bounds.maxZ
  ) {
    return false;
  }
  if (isWater && isWater(x, z)) return false;
  if (obstacles) {
    const position = { x, z };
    for (const obstacle of obstacles) {
      const resolved = resolveObstacle(position, radius, obstacle);
      if (Math.abs(resolved.x - x) > 1e-6 || Math.abs(resolved.z - z) > 1e-6) return false;
    }
  }
  return true;
}
