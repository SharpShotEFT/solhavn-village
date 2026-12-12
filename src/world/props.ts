/**
 * Hand-built village props: the arched footbridge, fences, benches,
 * harbour lanterns, the meadow garden with wind chimes, boulders,
 * the welcome sign and the little discovery landmarks.
 */

import * as THREE from 'three';
import { circleObstacle, type CircleObstacle } from '../core/collision';
import { createRng, range } from '../core/rng';
import { BRIDGE, POND, bridgeDeckHeight, heightAt, naturalHeightAt, streamDistance, isWaterAt } from '../core/terrain';
import {
  BENCHES,
  DISCOVERIES,
  LANTERN_POSTS,
  QUEST_PICKUPS,
  WIND_CHIMES,
  pathDistance,
} from './layout';
import { COLORS, addBox, addCone, addCylinder, addMesh, addSphere, flatMaterial, makeSignMesh } from './lowpoly';
import type { WorldPart } from './types';

interface SwayingChime {
  group: THREE.Group;
  phase: number;
}

function buildBridge(group: THREE.Group): void {
  const steps = 30;
  const span = BRIDGE.halfLength * 2;
  for (let i = 0; i <= steps; i += 1) {
    const z = BRIDGE.z - BRIDGE.halfLength + (i / steps) * span;
    const y = bridgeDeckHeight(z);
    const dz = 0.01;
    const slope = (bridgeDeckHeight(z + dz) - bridgeDeckHeight(z - dz)) / (2 * dz);
    addBox(group, [BRIDGE.halfWidth * 2, 0.16, span / steps + 0.08], COLORS.woodLight, [BRIDGE.x, y, z], [-Math.atan(slope), 0, 0]);
  }

  // Side beams follow the arch.
  for (const side of [-1, 1]) {
    for (let i = 0; i <= steps; i += 2) {
      const z = BRIDGE.z - BRIDGE.halfLength + (i / steps) * span;
      addBox(
        group,
        [0.18, 0.3, span / steps + 0.4],
        COLORS.woodDark,
        [BRIDGE.x + side * (BRIDGE.halfWidth - 0.1), bridgeDeckHeight(z) - 0.16, z],
      );
    }
  }

  // Railings.
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 8; i += 1) {
      const z = BRIDGE.z - BRIDGE.halfLength + (i / 8) * span;
      const y = bridgeDeckHeight(z);
      addCylinder(group, 0.07, 0.09, 1.0, 5, COLORS.woodDark, [BRIDGE.x + side * (BRIDGE.halfWidth - 0.2), y + 0.5, z]);
    }
    for (let i = 0; i < 8; i += 1) {
      const z0 = BRIDGE.z - BRIDGE.halfLength + (i / 8) * span;
      const z1 = BRIDGE.z - BRIDGE.halfLength + ((i + 1) / 8) * span;
      const mid = (z0 + z1) / 2;
      const dy = bridgeDeckHeight(z1) - bridgeDeckHeight(z0);
      const length = Math.hypot(z1 - z0, dy);
      addBox(
        group,
        [0.12, 0.12, length],
        COLORS.wood,
        [BRIDGE.x + side * (BRIDGE.halfWidth - 0.2), bridgeDeckHeight(mid) + 1.0, mid],
        [Math.atan2(dy, z1 - z0), 0, 0],
      );
    }
  }

  // Stone abutments at both ends.
  for (const side of [-1, 1]) {
    const z = BRIDGE.z + side * (BRIDGE.halfLength + 0.4);
    const y = naturalHeightAt(BRIDGE.x, z);
    addBox(group, [BRIDGE.halfWidth * 2 + 0.8, 0.8, 1.0], COLORS.rock, [BRIDGE.x, y - 0.2, z]);
  }

  // Stream boulders beside the bridge.
  const rng = createRng(421);
  for (let i = 0; i < 10; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const z = range(rng, BRIDGE.z - 5.5, BRIDGE.z + 5.5);
    const x = BRIDGE.x + side * range(rng, 3.2, 4.6);
    const y = naturalHeightAt(x, z);
    addMesh(
      group,
      new THREE.DodecahedronGeometry(range(rng, 0.35, 0.8), 0),
      flatMaterial(COLORS.rock),
      [x, y + 0.15, z],
      [rng(), rng(), rng()],
    );
  }
}

function buildFence(group: THREE.Group, obstacles: CircleObstacle[], from: [number, number], to: [number, number]): void {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const length = Math.hypot(dx, dz);
  const count = Math.max(1, Math.round(length / 1.6));
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const x = from[0] + dx * t;
    const z = from[1] + dz * t;
    const y = heightAt(x, z);
    addBox(group, [0.14, 1.1, 0.14], COLORS.woodDark, [x, y + 0.55, z], [0, Math.atan2(dx, dz), 0]);
  }
  for (const railY of [0.45, 0.85]) {
    addBox(
      group,
      [0.1, 0.1, length],
      COLORS.wood,
      [from[0] + dx / 2, (heightAt(from[0], from[1]) + heightAt(to[0], to[1])) / 2 + railY, from[1] + dz / 2],
      [0, Math.atan2(dx, dz), 0],
    );
  }
  for (let i = 0; i < count; i += 1) {
    const t = (i + 0.5) / count;
    obstacles.push(circleObstacle(from[0] + dx * t, from[1] + dz * t, 0.3));
  }
}

function buildBench(group: THREE.Group, obstacles: CircleObstacle[], x: number, z: number, yaw = 0): void {
  const y = heightAt(x, z);
  const bench = new THREE.Group();
  bench.position.set(x, y, z);
  bench.rotation.y = yaw;
  addBox(bench, [2.0, 0.12, 0.55], COLORS.woodLight, [0, 0.5, 0]);
  addBox(bench, [2.0, 0.6, 0.1], COLORS.woodLight, [0, 0.85, -0.25], [-0.18, 0, 0]);
  for (const sx of [-0.8, 0.8]) {
    addBox(bench, [0.12, 0.5, 0.45], COLORS.woodDark, [sx, 0.25, 0]);
    addBox(bench, [0.12, 0.6, 0.12], COLORS.woodDark, [sx, 0.75, -0.28], [-0.18, 0, 0]);
  }
  addBox(bench, [2.2, 0.06, 0.6], COLORS.woodDark, [0, 0.08, 0]);
  group.add(bench);
  obstacles.push(circleObstacle(x, z, 0.9));
}

function buildLanternPost(group: THREE.Group, obstacles: CircleObstacle[], x: number, z: number, withLight: boolean): void {
  const y = heightAt(x, z);
  addCylinder(group, 0.08, 0.12, 2.8, 6, COLORS.woodDark, [x, y + 1.4, z]);
  addBox(group, [0.9, 0.1, 0.1], COLORS.woodDark, [x + 0.4, y + 2.75, z]);
  addBox(group, [0.32, 0.4, 0.32], COLORS.ink, [x + 0.8, y + 2.45, z], [0, 0, 0], { emissive: 0x000000 });
  const glass = addBox(group, [0.24, 0.3, 0.24], COLORS.lantern, [x + 0.8, y + 2.45, z], [0, 0, 0], {
    emissive: 0xffa540,
    emissiveIntensity: 1.0,
  });
  glass.castShadow = false;
  addCone(group, 0.28, 0.2, 4, COLORS.woodDark, [x + 0.8, y + 2.72, z]);
  if (withLight) {
    const light = new THREE.PointLight(0xffb85c, 3.2, 13, 2);
    light.position.set(x + 0.8, y + 2.45, z);
    group.add(light);
  }
  obstacles.push(circleObstacle(x, z, 0.28));
}

function buildGarden(group: THREE.Group, obstacles: CircleObstacle[], chimes: SwayingChime[]): void {
  const beds = QUEST_PICKUPS.filter((pickup) => pickup.quest === 'liv');
  const flowerColors = [COLORS.flowerPink, COLORS.flowerYellow, COLORS.flowerWhite, COLORS.flowerBlue];
  beds.forEach((bed, index) => {
    const y = heightAt(bed.x, bed.z);
    addBox(group, [2.2, 0.32, 1.2], COLORS.wood, [bed.x, y + 0.16, bed.z]);
    addBox(group, [1.9, 0.26, 0.9], 0x5a4432, [bed.x, y + 0.3, bed.z]);
    for (let i = 0; i < 9; i += 1) {
      const fx = bed.x - 0.8 + (i % 3) * 0.8;
      const fz = bed.z - 0.3 + Math.floor(i / 3) * 0.3;
      addCylinder(group, 0.02, 0.03, 0.35, 4, COLORS.leaf, [fx, y + 0.55, fz]);
      addSphere(group, 0.12, flowerColors[(i + index) % flowerColors.length], [fx, y + 0.75, fz], [1, 1, 1], 5);
    }
    obstacles.push(circleObstacle(bed.x, bed.z, 0.8));
  });

  for (const spot of WIND_CHIMES) {
    const y = heightAt(spot.x, spot.z);
    addCylinder(group, 0.07, 0.1, 2.4, 5, COLORS.woodDark, [spot.x, y + 1.2, spot.z]);
    const chime = new THREE.Group();
    chime.position.set(spot.x + 0.5, y + 2.2, spot.z);
    addBox(chime, [0.7, 0.08, 0.08], COLORS.wood, [0, 0, 0]);
    for (let i = 0; i < 4; i += 1) {
      addCylinder(chime, 0.025, 0.025, 0.5 + i * 0.08, 4, i % 2 === 0 ? COLORS.gold : 0xc9b28a, [-0.25 + i * 0.16, -0.35, 0]);
    }
    addCylinder(chime, 0.02, 0.02, 0.5, 3, 0x6b5a48, [0.2, -0.3, 0]);
    group.add(chime);
    chimes.push({ group: chime, phase: spot.x * 0.3 });
    obstacles.push(circleObstacle(spot.x, spot.z, 0.3));
  }

  // A little arch over the garden gate.
  const gateX = -30;
  const gateZ = 14.5;
  const gy = heightAt(gateX, gateZ);
  for (const side of [-1, 1]) {
    addCylinder(group, 0.08, 0.1, 1.9, 5, COLORS.woodDark, [gateX + side * 0.8, gy + 0.95, gateZ]);
  }
  addBox(group, [2.0, 0.12, 0.12], COLORS.wood, [gateX, gy + 1.9, gateZ]);
  addSphere(group, 0.14, COLORS.flowerPink, [gateX - 0.5, gy + 2.05, gateZ], [1, 1, 1], 5);
  addSphere(group, 0.14, COLORS.flowerYellow, [gateX + 0.4, gy + 2.05, gateZ], [1, 1, 1], 5);
}

function buildRocks(group: THREE.Group, obstacles: CircleObstacle[]): void {
  const rng = createRng(99);
  let placed = 0;
  let attempts = 0;
  while (placed < 34 && attempts < 400) {
    attempts += 1;
    const x = range(rng, -70, 70);
    const z = range(rng, -55, 54);
    if (pathDistance(x, z) < 3.5 || isWaterAt(x, z) || streamDistance(x, z) < 3) continue;
    const scale = range(rng, 0.4, 1.4);
    const y = heightAt(x, z);
    addMesh(
      group,
      new THREE.DodecahedronGeometry(scale, 0),
      flatMaterial(rng() > 0.5 ? COLORS.rock : COLORS.rockDark),
      [x, y + scale * 0.35, z],
      [rng() * 3, rng() * 3, rng() * 3],
      [1, range(rng, 0.6, 1.1), 1],
    );
    if (scale > 0.7) obstacles.push(circleObstacle(x, z, scale * 0.85));
    placed += 1;
  }
}

function buildWelcomeSign(group: THREE.Group, obstacles: CircleObstacle[]): void {
  const x = 3.6;
  const z = 43;
  const y = heightAt(x, z);
  const sign = makeSignMesh('SOLHAVN', 2.8, 0.9, { subtext: 'a quiet fjord village' });
  // Side posts, not one behind the middle: a centre post reads as a slice
  // through the lettering from the opening camera.
  const frame = new THREE.Group();
  frame.position.set(x, y, z);
  frame.rotation.y = -0.5;
  for (const offset of [-1.25, 1.25]) {
    addCylinder(frame, 0.1, 0.12, 2.6, 5, COLORS.woodDark, [offset, 1.3, 0]);
  }
  addBox(frame, [2.7, 0.1, 0.1], COLORS.woodDark, [0, 2.5, 0]);
  sign.position.set(0, 2.1, 0.12);
  frame.add(sign);
  group.add(frame);
  obstacles.push(circleObstacle(x, z, 0.3));
}

function buildDiscoveryProps(group: THREE.Group, obstacles: CircleObstacle[]): void {
  // Rune stone.
  const rune = DISCOVERIES.find((d) => d.id === 'rune-stone');
  if (rune) {
    const y = heightAt(rune.x, rune.z);
    addMesh(group, new THREE.DodecahedronGeometry(0.9, 0), flatMaterial(COLORS.rockDark), [rune.x, y + 0.7, rune.z], [0.1, 0.4, 0.05], [0.7, 1.5, 0.5]);
    for (let i = 0; i < 3; i += 1) {
      addBox(group, [0.06, 0.35 + i * 0.08, 0.06], 0x4e5a52, [rune.x + 0.2, y + 0.9 + i * 0.05, rune.z + 0.3], [0, 0, i % 2 === 0 ? 0.4 : -0.4]);
    }
    obstacles.push(circleObstacle(rune.x, rune.z, 0.9));
  }

  // Old anchor.
  const anchor = DISCOVERIES.find((d) => d.id === 'old-anchor');
  if (anchor) {
    const y = heightAt(anchor.x, anchor.z);
    const metal = flatMaterial(0x5c5a52);
    addCylinder(group, 0.08, 0.1, 1.8, 6, 0x5c5a52, [anchor.x, y + 0.9, anchor.z], [0.15, 0, 0.1]);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 5, 10), metal);
    ring.position.set(anchor.x - 0.15, y + 1.75, anchor.z);
    group.add(ring);
    const arms = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 5, 10, Math.PI), metal);
    arms.position.set(anchor.x, y + 0.25, anchor.z);
    arms.rotation.z = Math.PI;
    group.add(arms);
    addBox(group, [1.0, 0.1, 0.1], 0x5c5a52, [anchor.x, y + 0.6, anchor.z]);
    obstacles.push(circleObstacle(anchor.x, anchor.z, 0.7));
  }

  // Puffin rock perch.
  const puffin = DISCOVERIES.find((d) => d.id === 'puffin');
  if (puffin) {
    const y = heightAt(puffin.x, puffin.z);
    addMesh(group, new THREE.DodecahedronGeometry(0.9, 0), flatMaterial(COLORS.rock), [puffin.x, y + 0.3, puffin.z], [0, 0.5, 0], [1.2, 0.7, 1]);
  }

  // A little stone marker at the pond.
  addMesh(group, new THREE.DodecahedronGeometry(0.6, 0), flatMaterial(COLORS.rock), [POND.x + 4, naturalHeightAt(POND.x + 4, POND.z - 3) + 0.2, POND.z - 3], [0.2, 0.3, 0.1]);
}

export function createProps(): WorldPart {
  const group = new THREE.Group();
  group.name = 'props';
  const obstacles: CircleObstacle[] = [];
  const chimes: SwayingChime[] = [];

  buildBridge(group);

  // Fences frame the upper path and the meadow, leaving gaps to wander through.
  buildFence(group, obstacles, [3.2, 31], [3.2, 41]);
  buildFence(group, obstacles, [-3.2, 34], [-3.2, 42]);
  buildFence(group, obstacles, [-4.5, 25], [-9, 22]);
  buildFence(group, obstacles, [-30, 8], [-34, 8]);
  buildFence(group, obstacles, [-44, 12], [-48, 18]);
  buildFence(group, obstacles, [14, -7], [20, -8]);

  for (const bench of BENCHES) buildBench(group, obstacles, bench.x, bench.z, bench.x > 0 ? -0.6 : 0.4);

  LANTERN_POSTS.forEach((post, index) => buildLanternPost(group, obstacles, post.x, post.z, index % 3 === 0));

  buildGarden(group, obstacles, chimes);
  buildRocks(group, obstacles);
  buildWelcomeSign(group, obstacles);
  buildDiscoveryProps(group, obstacles);

  // Driftwood along the shore.
  const rng = createRng(812);
  for (let i = 0; i < 9; i += 1) {
    const x = range(rng, -26, 30);
    const z = range(rng, -12, -4);
    if (isWaterAt(x, z)) continue;
    const y = heightAt(x, z);
    addCylinder(group, 0.12, 0.16, range(rng, 1.2, 2.4), 5, COLORS.woodLight, [x, y + 0.12, z], [Math.PI / 2, 0, rng() * 0.5]);
  }

  const update = (_delta: number, elapsed: number): void => {
    for (const chime of chimes) {
      chime.group.rotation.z = Math.sin(elapsed * 1.3 + chime.phase) * 0.12;
      chime.group.rotation.x = Math.cos(elapsed * 0.9 + chime.phase) * 0.06;
    }
  };

  return { group, obstacles, update };
}
