/**
 * Reusable chibi character builder: big head, dot eyes, rosy cheeks,
 * stubby limbs and cozy layers. The avatar, the villagers (later parts),
 * the dog and the puffin all grow from these proportions.
 *
 * Characters are modelled facing -Z, which matches yaw 0 looking north.
 */

import * as THREE from 'three';
import { COLORS, addBox, addCylinder, addSphere, flatMaterial } from '../world/lowpoly';

export interface ChibiOptions {
  skin: number;
  hair: number;
  outfit: number;
  outfitAccent: number;
  boots?: number;
  hat?: 'beanie' | 'cap' | 'none';
  hatColor?: number;
  scarf?: number;
  backpack?: number;
  cheeks?: number;
  scale?: number;
}

export interface ChibiRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  scarfTail: THREE.Group | null;
  pom: THREE.Mesh | null;
  hat: THREE.Mesh | null;
}

function limb(parent: THREE.Object3D, x: number, y: number, color: number, length: number, thickness: number, boot: number): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, 0);
  addBox(pivot, [thickness, length, thickness], color, [0, -length / 2, 0]);
  addBox(pivot, [thickness * 1.15, 0.14, thickness * 1.5], boot, [0, -length - 0.02, -0.04]);
  parent.add(pivot);
  return pivot;
}

export function buildChibi(options: ChibiOptions): ChibiRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const boots = options.boots ?? 0x4a3628;

  // Legs.
  const leftLeg = limb(body, -0.16, 0.52, options.outfitAccent, 0.34, 0.17, boots);
  const rightLeg = limb(body, 0.16, 0.52, options.outfitAccent, 0.34, 0.17, boots);

  // Torso: a cozy sweater with a parka hem.
  addBox(body, [0.58, 0.52, 0.38], options.outfit, [0, 0.82, 0]);
  addBox(body, [0.62, 0.14, 0.42], options.outfitAccent, [0, 0.56, 0]);
  addBox(body, [0.2, 0.3, 0.06], options.outfitAccent, [0, 0.84, -0.21]);
  for (let i = 0; i < 3; i += 1) addSphere(body, 0.035, options.outfitAccent, [0, 0.74 + i * 0.1, -0.24], [1, 1, 1], 4);

  // Arms.
  const leftArm = limb(body, -0.36, 1.0, options.outfit, 0.36, 0.15, options.skin);
  const rightArm = limb(body, 0.36, 1.0, options.outfit, 0.36, 0.15, options.skin);

  // Head.
  const head = new THREE.Group();
  head.position.set(0, 1.36, 0);
  body.add(head);
  addSphere(head, 0.36, options.skin, [0, 0, 0], [1, 0.94, 0.96], 10);
  addSphere(head, 0.37, options.hair, [0, 0.1, 0.08], [1.02, 0.72, 1.0], 8);
  addBox(head, [0.34, 0.12, 0.16], options.hair, [0, 0.2, -0.26], [0.25, 0, 0]);

  // Face: dot eyes, cheeks, tiny nose.
  for (const side of [-1, 1]) {
    addSphere(head, 0.045, COLORS.ink, [side * 0.13, 0.02, -0.33], [1, 1.2, 0.6], 5);
    addSphere(head, 0.06, options.cheeks ?? 0xe8a0a0, [side * 0.22, -0.07, -0.3], [1, 0.6, 0.4], 5);
  }
  addSphere(head, 0.03, 0xd9a08f, [0, -0.04, -0.36], [1, 1, 1], 4);

  // Hat.
  let hat: THREE.Mesh | null = null;
  let pom: THREE.Mesh | null = null;
  if (options.hat === 'beanie') {
    const hatColor = options.hatColor ?? 0xc8553d;
    hat = addSphere(head, 0.37, hatColor, [0, 0.16, 0.02], [1, 0.8, 1], 8);
    addCylinder(head, 0.37, 0.37, 0.1, 8, hatColor, [0, 0.02, 0.02]);
    pom = addSphere(head, 0.11, 0xf3ede0, [0, 0.48, 0.02], [1, 1, 1], 6);
  } else if (options.hat === 'cap') {
    const hatColor = options.hatColor ?? COLORS.sage;
    hat = addSphere(head, 0.37, hatColor, [0, 0.14, 0.02], [1, 0.62, 1], 8);
    addBox(head, [0.4, 0.05, 0.22], hatColor, [0, 0.12, -0.36]);
  }

  // Scarf and a swaying tail.
  let scarfTail: THREE.Group | null = null;
  if (options.scarf !== undefined) {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.075, 6, 12), flatMaterial(options.scarf));
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 1.06, 0);
    scarf.castShadow = true;
    body.add(scarf);
    scarfTail = new THREE.Group();
    scarfTail.position.set(0.14, 1.02, -0.1);
    addBox(scarfTail, [0.16, 0.36, 0.06], options.scarf, [0, -0.18, 0]);
    addBox(scarfTail, [0.16, 0.1, 0.07], options.scarf, [0, -0.38, 0]);
    body.add(scarfTail);
  }

  // Backpack on the back (+Z).
  if (options.backpack !== undefined) {
    addBox(body, [0.34, 0.42, 0.2], options.backpack, [0, 0.84, 0.28]);
    addBox(body, [0.36, 0.14, 0.22], options.backpack, [0, 1.02, 0.28]);
    addBox(body, [0.1, 0.06, 0.06], 0xd9b26a, [0, 0.86, 0.4]);
    for (const side of [-1, 1]) addBox(body, [0.05, 0.4, 0.04], 0x6b452d, [side * 0.2, 0.88, -0.16], [0, 0, side * 0.1]);
  }

  root.scale.setScalar(options.scale ?? 1);
  return { root, body, head, leftArm, rightArm, leftLeg, rightLeg, scarfTail, pom, hat };
}

/** Swing arms and legs for a walk cycle, and bob the body. */
export function animateWalk(rig: ChibiRig, phase: number, amount: number, bob = 0.05): void {
  const swing = Math.sin(phase) * amount;
  rig.leftArm.rotation.x = swing;
  rig.rightArm.rotation.x = -swing;
  rig.leftLeg.rotation.x = -swing * 0.9;
  rig.rightLeg.rotation.x = swing * 0.9;
  rig.body.position.y = Math.abs(Math.sin(phase)) * bob;
  rig.head.rotation.z = Math.sin(phase * 0.5) * amount * 0.08;
}
