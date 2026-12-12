/**
 * Seagulls circling over the fjord, wings flapping.
 */

import * as THREE from 'three';
import { createRng, range } from '../core/rng';
import { COLORS, addCone, addSphere, flatMaterial } from './lowpoly';
import type { WorldPart } from './types';

interface Gull {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  radius: number;
  height: number;
  speed: number;
  phase: number;
  flap: number;
  centerX: number;
  centerZ: number;
}

export function createBirds(): WorldPart {
  const group = new THREE.Group();
  group.name = 'birds';
  const rng = createRng(5150);
  const gulls: Gull[] = [];

  for (let i = 0; i < 7; i += 1) {
    const gull = new THREE.Group();
    addSphere(gull, 0.22, COLORS.white, [0, 0, 0], [1, 0.8, 1.6], 6);
    addSphere(gull, 0.13, COLORS.white, [0, 0.04, 0.32], [1, 0.9, 1], 6);
    addCone(gull, 0.05, 0.18, 4, COLORS.gold, [0, 0.03, 0.46], [Math.PI / 2, 0, 0]);
    addCone(gull, 0.12, 0.3, 4, COLORS.white, [0, 0, -0.36], [-Math.PI / 2, 0, 0]);

    const wingGeometry = new THREE.BoxGeometry(0.85, 0.04, 0.3);
    wingGeometry.translate(0.42, 0, 0);
    const leftWing = new THREE.Mesh(wingGeometry, flatMaterial(COLORS.white));
    leftWing.position.set(0.16, 0.02, 0);
    const rightWing = new THREE.Mesh(wingGeometry, flatMaterial(COLORS.white));
    rightWing.position.set(-0.16, 0.02, 0);
    rightWing.rotation.y = Math.PI;
    gull.add(leftWing, rightWing);
    gull.scale.setScalar(range(rng, 0.9, 1.4));
    group.add(gull);

    gulls.push({
      group: gull,
      leftWing,
      rightWing,
      radius: range(rng, 16, 46),
      height: range(rng, 11, 24),
      speed: range(rng, 0.12, 0.26) * (rng() > 0.5 ? 1 : -1),
      phase: rng() * Math.PI * 2,
      flap: range(rng, 5, 8),
      centerX: range(rng, -20, 30),
      centerZ: range(rng, -50, -10),
    });
  }

  const update = (_delta: number, elapsed: number): void => {
    for (const gull of gulls) {
      const angle = gull.phase + elapsed * gull.speed;
      const x = gull.centerX + Math.cos(angle) * gull.radius;
      const z = gull.centerZ + Math.sin(angle) * gull.radius;
      const y = gull.height + Math.sin(elapsed * 0.6 + gull.phase) * 1.4;
      gull.group.position.set(x, y, z);
      const direction = Math.sign(gull.speed) || 1;
      gull.group.rotation.y = Math.atan2(-Math.sin(angle) * direction, Math.cos(angle) * direction);
      gull.group.rotation.z = Math.sin(angle) * 0.15;
      const flap = Math.sin(elapsed * gull.flap + gull.phase) * 0.55;
      gull.leftWing.rotation.z = flap;
      gull.rightWing.rotation.z = -flap;
    }
  };

  return { group, obstacles: [], update };
}
