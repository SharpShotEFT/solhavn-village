/**
 * The timber pier reaching into the fjord, with bobbing fishing boats,
 * barrels, crates and coiled rope.
 */

import * as THREE from 'three';
import { circleObstacle, type CircleObstacle } from '../core/collision';
import { PIER, WATER_LEVEL } from '../core/terrain';
import { COLORS, addBox, addCone, addCylinder, flatMaterial } from './lowpoly';
import type { WorldPart } from './types';

interface Boat {
  group: THREE.Group;
  phase: number;
  speed: number;
  baseY: number;
}

function createBoat(color: number, sailColor: number): THREE.Group {
  const boat = new THREE.Group();
  // Hull: a box with tapered bow and stern.
  addBox(boat, [1.15, 0.45, 3.0], color, [0, 0.18, 0]);
  addCone(boat, 0.6, 1.0, 4, color, [0, 0.18, 1.9], [Math.PI / 2, Math.PI / 4, 0]);
  addBox(boat, [0.95, 0.12, 2.7], COLORS.woodLight, [0, 0.42, 0]);
  addBox(boat, [1.2, 0.1, 3.0], COLORS.cream, [0, 0.44, 0]);
  // Thwart seats.
  for (const z of [-0.7, 0.5]) addBox(boat, [1.1, 0.08, 0.22], COLORS.wood, [0, 0.5, z]);
  // Mast and furled sail.
  addCylinder(boat, 0.05, 0.07, 2.6, 6, COLORS.woodDark, [0, 1.7, -0.2]);
  addBox(boat, [0.12, 0.1, 1.3], sailColor, [0.18, 2.3, -0.2], [0, 0, 0.05]);
  addBox(boat, [0.1, 0.7, 0.1], COLORS.woodDark, [0, 1.0, 0.7]);
  // Oars resting across the gunwales.
  addCylinder(boat, 0.035, 0.035, 2.2, 4, COLORS.woodLight, [0.3, 0.52, 0.1], [0, 0, Math.PI / 2 - 0.08]);
  return boat;
}

export function createPier(): WorldPart {
  const group = new THREE.Group();
  group.name = 'pier';
  const obstacles: CircleObstacle[] = [];
  const boats: Boat[] = [];

  const width = PIER.maxX - PIER.minX;
  const centerX = (PIER.minX + PIER.maxX) / 2;

  // Planks across the pier.
  for (let z = PIER.maxZ; z >= PIER.minZ; z -= 0.62) {
    addBox(group, [width, 0.16, 0.55], COLORS.woodLight, [centerX, PIER.deckY, z]);
  }
  // Side beams.
  addBox(group, [0.24, 0.24, PIER.maxZ - PIER.minZ], COLORS.woodDark, [PIER.minX + 0.2, PIER.deckY - 0.12, (PIER.minZ + PIER.maxZ) / 2]);
  addBox(group, [0.24, 0.24, PIER.maxZ - PIER.minZ], COLORS.woodDark, [PIER.maxX - 0.2, PIER.deckY - 0.12, (PIER.minZ + PIER.maxZ) / 2]);

  // Support posts down into the water.
  for (let z = PIER.maxZ - 1; z >= PIER.minZ + 1; z -= 4) {
    for (const x of [PIER.minX + 0.4, centerX, PIER.maxX - 0.4]) {
      addCylinder(group, 0.18, 0.2, 3.2, 6, COLORS.woodDark, [x, PIER.deckY - 1.6, z]);
    }
  }

  // Railings, with gaps for mooring.
  for (const x of [PIER.minX + 0.25, PIER.maxX - 0.25]) {
    for (let z = PIER.maxZ - 0.5; z >= PIER.minZ + 0.5; z -= 2.5) {
      addCylinder(group, 0.07, 0.09, 0.9, 5, COLORS.woodDark, [x, PIER.deckY + 0.45, z]);
    }
    addBox(group, [0.12, 0.12, PIER.maxZ - PIER.minZ - 1], COLORS.wood, [x, PIER.deckY + 0.9, (PIER.minZ + PIER.maxZ) / 2]);
  }

  // Pier-end lantern post.
  addCylinder(group, 0.09, 0.12, 2.2, 6, COLORS.woodDark, [PIER.maxX - 0.5, PIER.deckY + 1.1, PIER.minZ + 1]);
  addBox(group, [0.7, 0.1, 0.1], COLORS.woodDark, [PIER.maxX - 0.8, PIER.deckY + 2.1, PIER.minZ + 1]);
  const lantern = addBox(group, [0.28, 0.34, 0.28], COLORS.lantern, [PIER.maxX - 1.1, PIER.deckY + 1.95, PIER.minZ + 1], [0, 0, 0], {
    emissive: 0xffa540,
    emissiveIntensity: 0.9,
  });
  lantern.castShadow = false;

  // Fishing clutter, kept off the walking line.
  addCylinder(group, 0.35, 0.4, 0.8, 8, COLORS.wood, [PIER.minX + 0.9, PIER.deckY + 0.48, PIER.maxZ - 2]);
  addCylinder(group, 0.35, 0.4, 0.8, 8, COLORS.wood, [PIER.minX + 1.7, PIER.deckY + 0.48, PIER.maxZ - 2.4]);
  addBox(group, [0.8, 0.6, 0.8], COLORS.woodLight, [PIER.maxX - 1.0, PIER.deckY + 0.38, PIER.maxZ - 3]);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 5, 12), flatMaterial(0xb49a6a));
  rope.rotation.x = Math.PI / 2;
  rope.position.set(PIER.maxX - 1.1, PIER.deckY + 0.18, PIER.maxZ - 4.2);
  rope.castShadow = true;
  group.add(rope);
  obstacles.push(circleObstacle(PIER.minX + 0.9, PIER.maxZ - 2, 0.5));
  obstacles.push(circleObstacle(PIER.minX + 1.7, PIER.maxZ - 2.4, 0.5));
  obstacles.push(circleObstacle(PIER.maxX - 1.0, PIER.maxZ - 3, 0.6));

  // Moored boats bobbing alongside.
  const boatSpecs: { x: number; z: number; color: number; sail: number }[] = [
    { x: PIER.minX - 2.2, z: -15, color: COLORS.red, sail: COLORS.cream },
    { x: PIER.maxX + 2.4, z: -20, color: COLORS.ochre, sail: 0xf3ede0 },
    { x: PIER.minX - 2.0, z: -26, color: COLORS.sage, sail: COLORS.cream },
  ];
  boatSpecs.forEach((spec, index) => {
    const boat = createBoat(spec.color, spec.sail);
    boat.position.set(spec.x, WATER_LEVEL - 0.1, spec.z);
    boat.rotation.y = spec.x > PIER.maxX ? Math.PI * 0.45 : -Math.PI * 0.35;
    group.add(boat);
    boats.push({ group: boat, phase: index * 2.1, speed: 1 + index * 0.15, baseY: WATER_LEVEL - 0.1 });
  });

  // A mooring bollard at the pier head.
  addCylinder(group, 0.18, 0.22, 0.6, 6, COLORS.woodDark, [PIER.minX + 0.6, PIER.deckY + 0.35, PIER.minZ + 0.8]);

  const update = (_delta: number, elapsed: number): void => {
    for (const boat of boats) {
      boat.group.position.y = boat.baseY + Math.sin(elapsed * boat.speed + boat.phase) * 0.1;
      boat.group.rotation.z = Math.sin(elapsed * boat.speed * 1.1 + boat.phase) * 0.04;
      boat.group.rotation.x = Math.cos(elapsed * boat.speed * 0.8 + boat.phase) * 0.03;
    }
  };

  return { group, obstacles, update };
}
