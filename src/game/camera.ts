/**
 * Damped third-person orbit camera: drag to orbit, wheel or pinch to zoom,
 * and it lifts itself rather than dipping under the terrain.
 */

import * as THREE from 'three';
import { clamp, heightAt } from '../core/terrain';

function shortestAngle(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export class OrbitCamera {
  yaw: number;
  pitch: number;
  distance: number;
  private targetYaw: number;
  private targetPitch: number;
  private targetDistance: number;
  private readonly desired = new THREE.Vector3();

  constructor(
    readonly camera: THREE.PerspectiveCamera,
    yaw = 0,
    pitch = 0.22,
    distance = 8.5,
  ) {
    this.yaw = yaw;
    this.pitch = pitch;
    this.distance = distance;
    this.targetYaw = yaw;
    this.targetPitch = pitch;
    this.targetDistance = distance;
  }

  set(yaw: number, pitch: number, distance: number): void {
    this.yaw = this.targetYaw = yaw;
    this.pitch = this.targetPitch = clamp(pitch, -0.12, 1.05);
    this.distance = this.targetDistance = clamp(distance, 3.5, 14);
  }

  rotate(deltaX: number, deltaY: number): void {
    this.targetYaw -= deltaX * 0.005;
    this.targetPitch = clamp(this.targetPitch + deltaY * 0.004, -0.12, 1.05);
  }

  zoom(delta: number): void {
    this.targetDistance = clamp(this.targetDistance + delta * 0.01, 3.5, 14);
  }

  /** Camera-relative movement basis on the ground plane. */
  get forward(): { x: number; z: number } {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }

  get right(): { x: number; z: number } {
    return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) };
  }

  update(delta: number, target: THREE.Vector3, snap = false): void {
    const damping = snap ? 1 : 1 - Math.exp(-10 * delta);
    this.yaw += shortestAngle(this.yaw, this.targetYaw) * damping;
    this.pitch += (this.targetPitch - this.pitch) * damping;
    this.distance += (this.targetDistance - this.distance) * damping;

    const cosPitch = Math.cos(this.pitch);
    this.desired.set(
      target.x + Math.sin(this.yaw) * cosPitch * this.distance,
      target.y + 1.35 + Math.sin(this.pitch) * this.distance,
      target.z + Math.cos(this.yaw) * cosPitch * this.distance,
    );

    // Keep clear of the ground, checking along the whole boom.
    let floor = 0.6;
    for (let i = 1; i <= 5; i += 1) {
      const t = i / 5;
      const x = THREE.MathUtils.lerp(target.x, this.desired.x, t);
      const z = THREE.MathUtils.lerp(target.z, this.desired.z, t);
      floor = Math.max(floor, heightAt(x, z) + 0.55);
    }
    if (this.desired.y < floor) this.desired.y = floor;

    if (snap) {
      this.camera.position.copy(this.desired);
    } else {
      this.camera.position.lerp(this.desired, 1 - Math.exp(-14 * delta));
    }
    this.camera.lookAt(target.x, target.y + 1.15, target.z);
  }
}
