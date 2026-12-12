/**
 * Pine and birch forest, scattered with a seeded PRNG and drawn with
 * InstancedMesh, plus drifting birch leaves that fall through the village.
 */

import * as THREE from 'three';
import { circleObstacle, type CircleObstacle } from '../core/collision';
import { createRng, range } from '../core/rng';
import { heightAt, isWaterAt, slopeAt, streamDistance } from '../core/terrain';
import { TREE_CLEARINGS, WORLD_BOUNDS, pathDistance } from './layout';
import { COLORS, flatMaterial } from './lowpoly';
import type { WorldPart } from './types';

interface TreeSpot {
  x: number;
  z: number;
  y: number;
  scale: number;
  rotation: number;
  tint: number;
}

interface Leaf {
  x: number;
  y: number;
  z: number;
  phase: number;
  speed: number;
  spin: number;
}

function clearOfVillage(x: number, z: number): boolean {
  if (pathDistance(x, z) < 4.2) return false;
  if (isWaterAt(x, z)) return false;
  if (streamDistance(x, z) < 3.5) return false;
  for (const clearing of TREE_CLEARINGS) {
    if (Math.hypot(x - clearing.x, z - clearing.z) < clearing.radius) return false;
  }
  return true;
}

function scatter(rng: () => number, count: number, existing: TreeSpot[]): TreeSpot[] {
  const spots: TreeSpot[] = [];
  let attempts = 0;
  while (spots.length < count && attempts < count * 40) {
    attempts += 1;
    const x = range(rng, WORLD_BOUNDS.minX + 4, WORLD_BOUNDS.maxX - 4);
    const z = range(rng, WORLD_BOUNDS.minZ + 4, WORLD_BOUNDS.maxZ - 4);
    if (!clearOfVillage(x, z)) continue;
    if (slopeAt(x, z, 1) > 1.4) continue;
    if ([...existing, ...spots].some((tree) => Math.hypot(tree.x - x, tree.z - z) < 3.2)) continue;
    spots.push({
      x,
      z,
      y: heightAt(x, z),
      scale: range(rng, 0.75, 1.35),
      rotation: rng() * Math.PI * 2,
      tint: rng(),
    });
  }
  return spots;
}

export function createVegetation(): WorldPart {
  const group = new THREE.Group();
  group.name = 'vegetation';
  const obstacles: CircleObstacle[] = [];
  const rng = createRng(20240607);

  const pines = scatter(rng, 52, []);
  const birches = scatter(rng, 30, pines);

  // Pine trunks.
  const pineTrunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.3, 2.6, 5),
    flatMaterial(COLORS.woodDark),
    pines.length,
  );
  // Three cone layers per pine.
  const pineCanopy = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.7, 3.4, 7),
    new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
    pines.length * 3,
  );
  const birchTrunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.1, 0.2, 3.4, 5),
    flatMaterial(COLORS.birch),
    birches.length,
  );
  const birchCanopy = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1.5, 0),
    new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
    birches.length * 2,
  );

  const dummy = new THREE.Object3D();
  const pineColor = new THREE.Color(COLORS.pine);
  const pineColorDark = new THREE.Color(COLORS.pineDark);
  const birchColor = new THREE.Color(COLORS.leaf);
  const birchColorLight = new THREE.Color(0x8fbb5e);

  pines.forEach((tree, index) => {
    dummy.position.set(tree.x, tree.y + 1.3 * tree.scale, tree.z);
    dummy.rotation.set(0, tree.rotation, 0);
    dummy.scale.setScalar(tree.scale);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(index, dummy.matrix);
    obstacles.push(circleObstacle(tree.x, tree.z, 0.5));

    for (let layer = 0; layer < 3; layer += 1) {
      dummy.position.set(tree.x, tree.y + (2.4 + layer * 1.25) * tree.scale, tree.z);
      dummy.rotation.set(0, tree.rotation + layer * 0.4, 0);
      dummy.scale.setScalar(tree.scale * (1 - layer * 0.22));
      dummy.updateMatrix();
      const canopyIndex = index * 3 + layer;
      pineCanopy.setMatrixAt(canopyIndex, dummy.matrix);
      pineCanopy.setColorAt(canopyIndex, pineColor.clone().lerp(pineColorDark, layer * 0.35 + tree.tint * 0.2));
    }
  });

  birches.forEach((tree, index) => {
    dummy.position.set(tree.x, tree.y + 1.7 * tree.scale, tree.z);
    dummy.rotation.set(0, tree.rotation, 0);
    dummy.scale.setScalar(tree.scale);
    dummy.updateMatrix();
    birchTrunks.setMatrixAt(index, dummy.matrix);
    obstacles.push(circleObstacle(tree.x, tree.z, 0.4));

    for (let blob = 0; blob < 2; blob += 1) {
      dummy.position.set(tree.x + (blob === 0 ? 0 : 0.7), tree.y + (3.4 + blob * 0.8) * tree.scale, tree.z + (blob === 0 ? 0 : -0.5));
      dummy.rotation.set(blob * 0.6, tree.rotation, blob * 0.4);
      dummy.scale.set(tree.scale * (blob === 0 ? 1 : 0.7), tree.scale * (blob === 0 ? 1 : 0.8), tree.scale * (blob === 0 ? 1 : 0.7));
      dummy.updateMatrix();
      const canopyIndex = index * 2 + blob;
      birchCanopy.setMatrixAt(canopyIndex, dummy.matrix);
      birchCanopy.setColorAt(canopyIndex, birchColor.clone().lerp(birchColorLight, tree.tint * blob));
    }
  });

  for (const mesh of [pineTrunks, pineCanopy, birchTrunks, birchCanopy]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
  }

  // Drifting birch leaves.
  const leafCount = 80;
  const leaves = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.16, 0.1),
    new THREE.MeshLambertMaterial({ color: 0xd8c25a, side: THREE.DoubleSide, flatShading: true }),
    leafCount,
  );
  const leafData: Leaf[] = [];
  for (let i = 0; i < leafCount; i += 1) {
    leafData.push({
      x: range(rng, -30, 30),
      y: range(rng, 1, 16),
      z: range(rng, -20, 40),
      phase: rng() * Math.PI * 2,
      speed: range(rng, 0.35, 0.8),
      spin: range(rng, 0.6, 1.8),
    });
  }
  leaves.castShadow = false;
  group.add(leaves);

  const update = (_delta: number, elapsed: number): void => {
    for (let i = 0; i < leafData.length; i += 1) {
      const leaf = leafData[i];
      leaf.y -= leaf.speed * _delta;
      leaf.x += Math.sin(elapsed * 1.4 + leaf.phase) * _delta * 0.8;
      const ground = heightAt(leaf.x, leaf.z);
      if (leaf.y < ground + 0.2) {
        leaf.y = range(rng, 9, 16);
        leaf.x = range(rng, -30, 30);
        leaf.z = range(rng, -20, 40);
      }
      dummy.position.set(leaf.x, leaf.y, leaf.z);
      dummy.rotation.set(elapsed * leaf.spin + leaf.phase, elapsed * 0.7 + leaf.phase, leaf.phase);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
    }
    leaves.instanceMatrix.needsUpdate = true;
  };

  return { group, obstacles, update };
}
