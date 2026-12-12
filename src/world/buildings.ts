/**
 * Wooden harbour buildings: the painted rorbu boathouses, the Harbor
 * Bakery and the boatyard sheds, each with warm windows, flower boxes
 * and a hand-painted canvas sign where it fits.
 */

import * as THREE from 'three';
import { aabbObstacle, type AabbObstacle } from '../core/collision';
import { heightAt } from '../core/terrain';
import { BAKERY, BOATYARD_SHEDS, RORBUS, type BuildingSpot } from './layout';
import { COLORS, addBox, addCone, addCylinder, addPrism, addSphere, makeSignMesh } from './lowpoly';
import type { WorldPart } from './types';

const WINDOW_GLOW = 0xffcf8a;

function footprintObstacle(spot: BuildingSpot, pad = 0.35): AabbObstacle {
  const cos = Math.abs(Math.cos(spot.rotationY));
  const sin = Math.abs(Math.sin(spot.rotationY));
  const halfX = (spot.width * cos + spot.depth * sin) / 2 + pad;
  const halfZ = (spot.width * sin + spot.depth * cos) / 2 + pad;
  return aabbObstacle(spot.x - halfX, spot.z - halfZ, spot.x + halfX, spot.z + halfZ);
}

function addWindow(parent: THREE.Object3D, x: number, y: number, z: number, warm = true): void {
  addBox(parent, [1.0, 1.0, 0.1], COLORS.cream, [x, y, z]);
  addBox(
    parent,
    [0.78, 0.78, 0.14],
    warm ? WINDOW_GLOW : 0x8fb4c0,
    [x, y, z + 0.04],
    [0, 0, 0],
    warm ? { emissive: 0x8a5a20, emissiveIntensity: 0.55 } : {},
  );
  // Mullions.
  addBox(parent, [0.06, 0.78, 0.16], COLORS.woodDark, [x, y, z + 0.06]);
  addBox(parent, [0.78, 0.06, 0.16], COLORS.woodDark, [x, y, z + 0.06]);
}

function addFlowerBox(parent: THREE.Object3D, x: number, y: number, z: number): void {
  addBox(parent, [1.2, 0.24, 0.32], COLORS.wood, [x, y, z]);
  const flowers = [COLORS.flowerPink, COLORS.flowerYellow, COLORS.flowerWhite];
  for (let i = 0; i < 5; i += 1) {
    addSphere(parent, 0.1, flowers[i % flowers.length], [x - 0.45 + i * 0.22, y + 0.18, z], [1, 1, 1], 5);
  }
  addSphere(parent, 0.12, COLORS.leaf, [x, y + 0.14, z + 0.02], [2.2, 1, 1], 5);
}

function addDoor(parent: THREE.Object3D, x: number, y: number, z: number, width = 0.9, height = 1.7): void {
  addBox(parent, [width + 0.16, height + 0.12, 0.1], COLORS.cream, [x, y, z]);
  addBox(parent, [width, height, 0.14], COLORS.woodDark, [x, y, z + 0.03]);
  addSphere(parent, 0.055, COLORS.gold ?? COLORS.ochre, [x + width * 0.3, y, z + 0.12], [1, 1, 1], 5);
}

function createRorbu(spot: BuildingSpot & { color: 'red' | 'ochre' | 'sage' }): THREE.Group {
  const group = new THREE.Group();
  const baseY = heightAt(spot.x, spot.z);
  group.position.set(spot.x, baseY, spot.z);
  group.rotation.y = spot.rotationY;

  const wallColor = spot.color === 'red' ? COLORS.red : spot.color === 'ochre' ? COLORS.ochre : COLORS.sage;
  const roofColor = spot.color === 'sage' ? 0x5b5148 : 0x4a3a30;

  // Stone footing and timber stilts at the harbour edge.
  addBox(group, [spot.width + 0.3, 0.7, spot.depth + 0.3], COLORS.rock, [0, 0.35, 0]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCylinder(group, 0.14, 0.16, 1.1, 5, COLORS.woodDark, [sx * (spot.width / 2 - 0.4), 0.2, sz * (spot.depth / 2 - 0.4)]);
    }
  }

  // Painted walls with a cream skirt.
  addBox(group, [spot.width, 2.8, spot.depth], wallColor, [0, 2.1, 0]);
  addBox(group, [spot.width + 0.08, 0.34, spot.depth + 0.08], COLORS.cream, [0, 0.87, 0]);
  addBox(group, [spot.width + 0.06, 0.14, spot.depth + 0.06], COLORS.cream, [0, 3.16, 0]);

  // Corner boards.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(group, [0.18, 2.8, 0.18], COLORS.cream, [sx * (spot.width / 2 - 0.03), 2.1, sz * (spot.depth / 2 - 0.03)]);
    }
  }

  // Gable roof.
  addPrism(group, spot.width + 0.7, 1.7, spot.depth + 0.7, roofColor, [0, 3.5, 0]);
  addBox(group, [spot.width + 0.76, 0.12, spot.depth + 0.76], COLORS.woodDark, [0, 3.52, 0]);

  // Front door and windows.
  addDoor(group, 0.2, 1.55, spot.depth / 2 + 0.03);
  addWindow(group, -spot.width / 2 + 1.35, 2.35, spot.depth / 2 + 0.02);
  addWindow(group, spot.width / 2 - 1.35, 2.35, spot.depth / 2 + 0.02);
  addWindow(group, 0, 2.45, -spot.depth / 2 - 0.02);

  addFlowerBox(group, -spot.width / 2 + 1.35, 1.72, spot.depth / 2 + 0.2);
  addFlowerBox(group, spot.width / 2 - 1.35, 1.72, spot.depth / 2 + 0.2);

  // Little dock in front.
  addBox(group, [spot.width * 0.8, 0.16, 1.6], COLORS.wood, [0, 0.5, spot.depth / 2 + 0.9]);
  for (const sx of [-1, 1]) {
    addCylinder(group, 0.1, 0.12, 1.6, 5, COLORS.woodDark, [sx * spot.width * 0.34, 0.1, spot.depth / 2 + 1.5]);
  }

  return group;
}

function createBakery(): THREE.Group {
  const group = new THREE.Group();
  group.position.set(BAKERY.x, heightAt(BAKERY.x, BAKERY.z), BAKERY.z);
  group.rotation.y = BAKERY.rotationY;

  addBox(group, [BAKERY.width + 0.4, 0.5, BAKERY.depth + 0.4], COLORS.rock, [0, 0.25, 0]);
  addBox(group, [BAKERY.width, 3.6, BAKERY.depth], 0xf0dfbd, [0, 2.1, 0]);
  addBox(group, [BAKERY.width + 0.08, 0.5, BAKERY.depth + 0.08], COLORS.wood, [0, 0.65, 0]);
  addPrism(group, BAKERY.width + 1.0, 2.0, BAKERY.depth + 1.0, COLORS.red, [0, 3.9, 0]);
  addBox(group, [BAKERY.width + 1.06, 0.14, BAKERY.depth + 1.06], COLORS.cream, [0, 3.92, 0]);

  // Chimney.
  addBox(group, [0.8, 1.6, 0.8], COLORS.rock, [BAKERY.width * 0.28, 4.8, -1.2]);
  addBox(group, [1.0, 0.2, 1.0], COLORS.rockDark ?? COLORS.rock, [BAKERY.width * 0.28, 5.65, -1.2]);

  // Shop front: wide window, door, striped awning.
  addWindow(group, -1.9, 2.2, BAKERY.depth / 2 + 0.02);
  addWindow(group, 1.9, 2.2, BAKERY.depth / 2 + 0.02);
  addDoor(group, 0, 1.6, BAKERY.depth / 2 + 0.03, 1.0, 1.9);
  for (let i = 0; i < 7; i += 1) {
    addBox(
      group,
      [0.66, 0.1, 1.2],
      i % 2 === 0 ? COLORS.red : COLORS.cream,
      [-2.4 + i * 0.8, 3.16, BAKERY.depth / 2 + 0.6],
      [0.28, 0, 0],
    );
  }
  addFlowerBox(group, -1.9, 1.55, BAKERY.depth / 2 + 0.24);
  addFlowerBox(group, 1.9, 1.55, BAKERY.depth / 2 + 0.24);

  const sign = makeSignMesh('HARBOR BAKERY', 3.6, 1.15, { subtext: 'fresh bread daily' });
  sign.position.set(0, 4.15, BAKERY.depth / 2 + 0.35);
  sign.rotation.x = -0.06;
  group.add(sign);

  return group;
}

function createBoatyardShed(spot: BuildingSpot, withSign: boolean): THREE.Group {
  const group = new THREE.Group();
  group.position.set(spot.x, heightAt(spot.x, spot.z), spot.z);
  group.rotation.y = spot.rotationY;

  addBox(group, [spot.width, 2.9, spot.depth], COLORS.woodLight, [0, 1.65, 0]);
  addBox(group, [spot.width + 0.08, 0.3, spot.depth + 0.08], COLORS.woodDark, [0, 0.35, 0]);
  addPrism(group, spot.width + 0.8, 1.5, spot.depth + 0.8, 0x4a3a30, [0, 3.1, 0]);
  addBox(group, [spot.width + 0.86, 0.1, spot.depth + 0.86], COLORS.cream, [0, 3.12, 0]);

  // Open front: a recessed dark interior inside a timber frame, not a
  // flat black panel pasted on the wall.
  addBox(group, [spot.width * 0.6, 1.7, 0.1], 0x241f1b, [0, 1.35, spot.depth / 2 - 0.06]);
  addBox(group, [spot.width * 0.68, 0.14, 0.16], COLORS.woodDark, [0, 2.26, spot.depth / 2 + 0.01]);
  addBox(group, [0.14, 1.86, 0.16], COLORS.woodDark, [-spot.width * 0.34, 1.33, spot.depth / 2 + 0.01]);
  addBox(group, [0.14, 1.86, 0.16], COLORS.woodDark, [spot.width * 0.34, 1.33, spot.depth / 2 + 0.01]);
  for (let i = 0; i < 3; i += 1) {
    addCylinder(group, 0.16, 0.16, 1.6, 6, COLORS.wood, [-1.2 + i * 0.5, 0.9, spot.depth / 2 + 0.4], [0, 0, Math.PI / 2]);
  }
  addWindow(group, -spot.width / 2 + 1.1, 2.25, spot.depth / 2 + 0.02);
  addWindow(group, spot.width / 2 - 1.1, 2.25, spot.depth / 2 + 0.02);

  if (withSign) {
    const sign = makeSignMesh('BOATYARD', 2.8, 0.95, { subtext: 'repairs & mooring' });
    sign.position.set(0, 3.55, spot.depth / 2 + 0.4);
    group.add(sign);
  }

  // Mast leaning against the shed; the cap rides the same tilt so it
  // stays on the mast's tip instead of clipping the wall.
  const mast = new THREE.Group();
  mast.position.set(spot.width / 2 + 0.5, 0, 0.6);
  mast.rotation.set(0.12, 0, 0.18);
  addCylinder(mast, 0.09, 0.12, 5, 6, COLORS.woodDark, [0, 2.5, 0]);
  addCone(mast, 0.12, 0.4, 5, COLORS.ochre, [0, 5.1, 0]);
  group.add(mast);

  return group;
}

export function createBuildings(): WorldPart {
  const group = new THREE.Group();
  group.name = 'buildings';
  const obstacles: AabbObstacle[] = [];

  for (const spot of RORBUS) {
    group.add(createRorbu(spot));
    obstacles.push(footprintObstacle(spot));
  }

  group.add(createBakery());
  obstacles.push(footprintObstacle(BAKERY, 0.5));

  BOATYARD_SHEDS.forEach((spot, index) => {
    group.add(createBoatyardShed(spot, index === 0));
    obstacles.push(footprintObstacle(spot));
  });

  return { group, obstacles };
}
