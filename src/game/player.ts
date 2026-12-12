/**
 * Third-person player controller: camera-relative movement, smooth
 * acceleration, ground tracking across slopes and the bridge, and
 * circle collision against buildings, fences, trees and rocks.
 */

import * as THREE from 'three';
import { resolveObstacles, type Bounds, type Obstacle, type Vec2 } from '../core/collision';
import { WORLD_BOUNDS, clamp, heightAt, isWaterAt } from '../core/terrain';
import { Avatar } from '../characters/avatar';
import { SPAWN } from '../world/layout';
import type { InputFrame } from './input';

const WALK_SPEED = 2.3;
const JOG_SPEED = 4.7;
const RADIUS = 0.38;

export class Player {
  readonly avatar = new Avatar();
  readonly position = new THREE.Vector3();
  yaw: number;
  speed = 0;
  private readonly bounds: Bounds = { ...WORLD_BOUNDS };
  private readonly velocity = { x: 0, z: 0 };

  constructor(
    scene: THREE.Scene,
    private readonly obstacles: readonly Obstacle[],
  ) {
    this.position.set(SPAWN.x, heightAt(SPAWN.x, SPAWN.z), SPAWN.z);
    this.yaw = SPAWN.yaw;
    this.avatar.group.position.copy(this.position);
    this.avatar.group.rotation.y = this.yaw;
    scene.add(this.avatar.group);
  }

  teleport(x: number, z: number, yaw = this.yaw): void {
    this.position.set(x, heightAt(x, z), z);
    this.yaw = yaw;
    this.velocity.x = 0;
    this.velocity.z = 0;
    this.avatar.group.position.copy(this.position);
    this.avatar.group.rotation.y = yaw;
  }

  /** Smoothly turn in place towards a point, used during dialogue. */
  lookAtPoint(x: number, z: number, delta: number): void {
    const targetYaw = Math.atan2(-(x - this.position.x), -(z - this.position.z));
    const difference = Math.atan2(Math.sin(targetYaw - this.yaw), Math.cos(targetYaw - this.yaw));
    this.yaw += difference * (1 - Math.exp(-7 * delta));
    this.avatar.group.rotation.y = this.yaw;
  }

  update(delta: number, input: InputFrame, forward: Vec2, right: Vec2): void {
    let dx = right.x * input.moveX + forward.x * input.moveY;
    let dz = right.z * input.moveX + forward.z * input.moveY;
    const length = Math.hypot(dx, dz);
    if (length > 1e-4) {
      dx /= Math.max(1, length);
      dz /= Math.max(1, length);
    } else {
      dx = 0;
      dz = 0;
    }

    const maxSpeed = input.jog ? JOG_SPEED : WALK_SPEED;
    const targetX = dx * maxSpeed;
    const targetZ = dz * maxSpeed;
    const acceleration = 1 - Math.exp(-12 * delta);
    this.velocity.x += (targetX - this.velocity.x) * acceleration;
    this.velocity.z += (targetZ - this.velocity.z) * acceleration;

    const stepX = this.velocity.x * delta;
    const stepZ = this.velocity.z * delta;

    const tryMove = (x: number, z: number): Vec2 | null => {
      const resolved = resolveObstacles({ x, z }, RADIUS, this.obstacles, this.bounds, 3);
      if (isWaterAt(resolved.x, resolved.z)) return null;
      return resolved;
    };

    let next = tryMove(this.position.x + stepX, this.position.z + stepZ);
    if (!next) next = tryMove(this.position.x + stepX, this.position.z);
    if (!next) next = tryMove(this.position.x, this.position.z + stepZ);
    if (next) {
      this.position.x = next.x;
      this.position.z = next.z;
    } else {
      this.velocity.x = 0;
      this.velocity.z = 0;
    }
    this.position.y = heightAt(this.position.x, this.position.z);

    this.speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.speed > 0.15) {
      const targetYaw = Math.atan2(-this.velocity.x, -this.velocity.z);
      const difference = Math.atan2(Math.sin(targetYaw - this.yaw), Math.cos(targetYaw - this.yaw));
      this.yaw += difference * (1 - Math.exp(-14 * delta));
    }

    this.avatar.group.position.copy(this.position);
    this.avatar.group.rotation.y = this.yaw;
    this.avatar.update(delta, this.speed, performance.now() / 1000);
  }

  /** Metres per second, handy for HUD or debug reads. */
  get speedKmh(): number {
    return clamp(this.speed * 3.6, 0, 99);
  }
}
