/**
 * The village dog and the puffin on the shore rocks, both idling.
 */

import * as THREE from 'three';
import { DISCOVERIES } from '../world/layout';
import { heightAt } from '../core/terrain';
import { COLORS, addBox, addCone, addSphere } from '../world/lowpoly';
import type { WorldPart } from '../world/types';

interface Idler {
  group: THREE.Group;
  tail?: THREE.Object3D;
  head?: THREE.Object3D;
  phase: number;
  baseY: number;
}

function buildDog(): { group: THREE.Group; head: THREE.Object3D; tail: THREE.Object3D } {
  const dog = new THREE.Group();
  const fur = 0xc98e56;
  const furLight = 0xe8c79a;

  // Body and chest.
  addBox(dog, [0.44, 0.34, 0.78], fur, [0, 0.42, 0]);
  addBox(dog, [0.46, 0.1, 0.5], furLight, [0, 0.28, -0.05]);
  for (const [x, z] of [
    [-0.15, -0.25],
    [0.15, -0.25],
    [-0.15, 0.28],
    [0.15, 0.28],
  ]) {
    addBox(dog, [0.11, 0.3, 0.11], fur, [x, 0.18, z]);
    addBox(dog, [0.13, 0.06, 0.15], furLight, [x, 0.05, z - 0.02]);
  }

  // Head.
  const head = new THREE.Group();
  head.position.set(0, 0.62, -0.42);
  addSphere(head, 0.24, fur, [0, 0, 0], [1, 0.95, 1], 8);
  addBox(head, [0.2, 0.14, 0.2], furLight, [0, -0.05, -0.2]);
  addSphere(head, 0.05, COLORS.ink, [0, -0.02, -0.32], [1, 1, 1], 5);
  for (const side of [-1, 1]) {
    addSphere(head, 0.035, COLORS.ink, [side * 0.1, 0.06, -0.2], [1, 1, 0.6], 5);
    addCone(head, 0.09, 0.2, 4, 0x8f5f34, [side * 0.15, 0.24, 0.02], [0, 0, side * -0.3]);
  }
  addBox(dog, [0.42, 0.08, 0.42], 0xc8553d, [0, 0.55, -0.36]);
  dog.add(head);

  // Wagging tail.
  const tail = new THREE.Group();
  tail.position.set(0, 0.5, 0.38);
  addBox(tail, [0.08, 0.08, 0.32], fur, [0, 0.08, 0.12], [0.5, 0, 0]);
  addSphere(tail, 0.07, furLight, [0, 0.18, 0.26], [1, 1, 1], 5);
  dog.add(tail);

  return { group: dog, head, tail };
}

function buildPuffin(): THREE.Group {
  const puffin = new THREE.Group();
  addSphere(puffin, 0.18, COLORS.ink, [0, 0.22, 0], [0.9, 1.15, 0.85], 8);
  addSphere(puffin, 0.15, COLORS.cream, [0, 0.2, -0.08], [0.85, 1.05, 0.7], 7);
  addSphere(puffin, 0.13, COLORS.ink, [0, 0.4, -0.02], [1, 0.95, 0.95], 7);
  addSphere(puffin, 0.09, COLORS.cream, [0, 0.4, -0.09], [1, 0.8, 0.5], 6);
  // Beak: orange with a dark tip.
  addCone(puffin, 0.08, 0.2, 4, 0xe07a2f, [0, 0.37, -0.2], [-Math.PI / 2, 0, 0]);
  addCone(puffin, 0.05, 0.08, 4, 0xd0552f, [0, 0.35, -0.3], [-Math.PI / 2, 0, 0]);
  for (const side of [-1, 1]) {
    addSphere(puffin, 0.025, COLORS.cream, [side * 0.045, 0.44, -0.12], [1, 1, 1], 4);
    addCone(puffin, 0.07, 0.18, 4, COLORS.ink, [side * 0.17, 0.24, 0.02], [0, 0, side * 0.4]);
    addBox(puffin, [0.08, 0.04, 0.12], 0xe07a2f, [side * 0.08, 0.02, -0.04]);
  }
  return puffin;
}

export function createAnimals(): WorldPart {
  const group = new THREE.Group();
  group.name = 'animals';
  const idlers: Idler[] = [];

  const dog = buildDog();
  dog.group.position.set(2.4, heightAt(2.4, 37), 37);
  dog.group.rotation.y = 0.7;
  group.add(dog.group);
  idlers.push({ group: dog.group, tail: dog.tail, head: dog.head, phase: 0, baseY: dog.group.position.y });

  const puffinSpot = DISCOVERIES.find((d) => d.id === 'puffin');
  if (puffinSpot) {
    const puffin = buildPuffin();
    puffin.position.set(puffinSpot.x + 0.15, heightAt(puffinSpot.x, puffinSpot.z) + 0.75, puffinSpot.z + 0.2);
    puffin.rotation.y = 2.2;
    group.add(puffin);
    idlers.push({ group: puffin, phase: 1.7, baseY: puffin.position.y });
  }

  const update = (_delta: number, elapsed: number): void => {
    for (const idler of idlers) {
      idler.group.position.y = idler.baseY + Math.sin(elapsed * 1.6 + idler.phase) * 0.025;
      if (idler.tail) idler.tail.rotation.y = Math.sin(elapsed * 7 + idler.phase) * 0.6;
      if (idler.head) idler.head.rotation.z = Math.sin(elapsed * 0.9 + idler.phase) * 0.08;
    }
  };

  return { group, obstacles: [], update };
}
