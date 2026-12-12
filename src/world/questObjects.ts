/**
 * Interactive quest props: wild cloudberries on the hillside, timber
 * drifting along the shoreline, and the meadow flower beds that bloom
 * when watered. Each one owns its own little animation.
 */

import * as THREE from 'three';
import { heightAt } from '../core/terrain';
import { createRng, range } from '../core/rng';
import { QUEST_PICKUPS, type PickupSpot } from './layout';
import { COLORS, addBox, addCylinder, addIcosahedron, addMesh, addSphere, flatMaterial } from './lowpoly';

export type QuestObjectKind = 'cloudberry' | 'timber' | 'flowerbed';

const KIND_BY_QUEST: Record<string, QuestObjectKind> = {
  ingrid: 'cloudberry',
  bjorn: 'timber',
  liv: 'flowerbed',
};

export class QuestObject {
  readonly id: string;
  readonly quest: string;
  readonly kind: QuestObjectKind;
  readonly x: number;
  readonly z: number;
  readonly group = new THREE.Group();
  collected = false;
  bloomed = false;
  private questActive = false;
  private readonly sparkle: THREE.Mesh;
  private readonly petals: THREE.Object3D[] = [];
  private readonly phase: number;
  private pop = 1;

  constructor(spot: PickupSpot) {
    this.id = spot.id;
    this.quest = spot.quest;
    this.kind = KIND_BY_QUEST[spot.quest] ?? 'cloudberry';
    this.x = spot.x;
    this.z = spot.z;
    this.phase = spot.x * 0.7 + spot.z * 0.3;
    this.group.name = `quest-object-${spot.id}`;

    const groundY = heightAt(spot.x, spot.z);
    const waterY = Math.max(0.12, groundY);
    this.group.position.set(spot.x, this.kind === 'timber' ? waterY : groundY, spot.z);

    if (this.kind === 'cloudberry') {
      this.buildCloudberry();
    } else if (this.kind === 'timber') {
      this.buildTimber();
    } else {
      this.buildFlowerBed();
    }

    this.sparkle = addMesh(
      this.group,
      new THREE.OctahedronGeometry(0.13, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe6a3, transparent: true, opacity: 0.9 }),
      [0, this.kind === 'flowerbed' ? 1.1 : 1.0, 0],
    );
    this.sparkle.castShadow = false;
    this.sparkle.receiveShadow = false;
    this.group.visible = false;
  }

  private buildCloudberry(): void {
    const rng = createRng(this.x * 13 + this.z * 7 + 1000);
    for (let i = 0; i < 4; i += 1) {
      addIcosahedron(
        this.group,
        0.22,
        i % 2 === 0 ? COLORS.leaf : COLORS.leafDark,
        [range(rng, -0.3, 0.3), 0.16, range(rng, -0.3, 0.3)],
        0,
        [1, 0.7, 1],
      );
    }
    for (let i = 0; i < 5; i += 1) {
      const berry = addSphere(
        this.group,
        0.075,
        i % 2 === 0 ? COLORS.berry : 0xe8a83a,
        [range(rng, -0.25, 0.25), 0.28 + range(rng, 0, 0.14), range(rng, -0.25, 0.25)],
        [1, 1, 1],
        5,
      );
      berry.castShadow = false;
    }
  }

  private buildTimber(): void {
    const log = new THREE.Group();
    addCylinder(log, 0.17, 0.2, 1.5, 7, COLORS.woodLight, [0, 0.16, 0], [Math.PI / 2, 0, 0.2]);
    addCylinder(log, 0.12, 0.12, 0.06, 7, 0x9d7b52, [0, 0.16, 0.75], [Math.PI / 2, 0, 0]);
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 4, 9), flatMaterial(0xb49a6a));
    rope.position.set(0, 0.19, 0.1);
    rope.rotation.y = Math.PI / 2;
    log.add(rope);
    addBox(log, [0.12, 0.5, 0.12], COLORS.wood, [0.5, 0.4, 0.3], [0.2, 0, 0.3]);
    this.group.add(log);
  }

  private buildFlowerBed(): void {
    const colors = [COLORS.flowerPink, COLORS.flowerYellow, COLORS.flowerWhite, COLORS.flowerBlue];
    for (let i = 0; i < 6; i += 1) {
      const stem = addCylinder(this.group, 0.02, 0.03, 0.36, 4, COLORS.leaf, [
        -0.5 + (i % 3) * 0.5,
        0.5,
        -0.18 + Math.floor(i / 3) * 0.36,
      ]);
      stem.castShadow = false;
      const petal = addSphere(
        this.group,
        0.11,
        colors[i % colors.length],
        [-0.5 + (i % 3) * 0.5, 0.72, -0.18 + Math.floor(i / 3) * 0.36],
        [1, 1, 1],
        5,
      );
      petal.scale.setScalar(0.001);
      this.petals.push(petal);
    }
  }

  /** Show the prop while its quest is running. */
  setQuestActive(active: boolean): void {
    this.questActive = active;
    this.syncVisibility();
  }

  collect(): void {
    this.collected = true;
    this.syncVisibility();
  }

  bloom(): void {
    this.bloomed = true;
    this.syncVisibility();
  }

  reset(): void {
    this.collected = false;
    this.bloomed = false;
    this.questActive = false;
    this.pop = 1;
    this.syncVisibility();
  }

  private syncVisibility(): void {
    if (this.kind === 'flowerbed') {
      // The bed itself is scenery; only the blossoms and the hint appear.
      this.group.visible = this.questActive || this.bloomed;
    } else {
      this.group.visible = this.questActive && !this.collected;
    }
    this.sparkle.visible = this.questActive && !this.collected && !this.bloomed;
  }

  update(delta: number, elapsed: number): void {
    if (!this.group.visible) return;
    if (this.kind === 'timber') {
      this.group.position.y = Math.max(0.12, heightAt(this.x, this.z)) + Math.sin(elapsed * 1.4 + this.phase) * 0.07;
      this.group.rotation.z = Math.sin(elapsed * 1.1 + this.phase) * 0.08;
      this.group.rotation.x = Math.cos(elapsed * 0.9 + this.phase) * 0.05;
    }
    this.sparkle.position.y =
      (this.kind === 'flowerbed' ? 1.1 : 1.0) + Math.sin(elapsed * 2.4 + this.phase) * 0.1;
    this.sparkle.rotation.y = elapsed * 1.8 + this.phase;
    this.sparkle.rotation.x = elapsed * 0.9;

    if (this.kind === 'flowerbed') {
      const target = this.bloomed ? 1 : 0.001;
      for (const petal of this.petals) {
        const scale = petal.scale.x + (target - petal.scale.x) * Math.min(1, delta * 4);
        petal.scale.setScalar(scale);
      }
    }

    if (this.collected) {
      this.pop = Math.max(0, this.pop - delta * 3);
      this.group.scale.setScalar(this.pop);
      if (this.pop <= 0) this.group.visible = false;
    }
  }
}

export class QuestObjectsSystem {
  readonly group = new THREE.Group();
  readonly objects: QuestObject[] = [];

  constructor() {
    this.group.name = 'quest-objects';
    for (const spot of QUEST_PICKUPS) {
      const object = new QuestObject(spot);
      this.objects.push(object);
      this.group.add(object.group);
    }
  }

  byId(id: string): QuestObject | undefined {
    return this.objects.find((object) => object.id === id);
  }

  forQuest(quest: string): QuestObject[] {
    return this.objects.filter((object) => object.quest === quest);
  }

  /** Remaining, uncollected/unbloomed props of a quest. */
  remaining(quest: string): QuestObject[] {
    return this.forQuest(quest).filter((object) => {
      const done = object.kind === 'flowerbed' ? object.bloomed : object.collected;
      return !done;
    });
  }

  setQuestActive(quest: string, active: boolean): void {
    for (const object of this.forQuest(quest)) object.setQuestActive(active);
  }

  reset(): void {
    for (const object of this.objects) object.reset();
  }

  update(delta: number, elapsed: number): void {
    for (const object of this.objects) object.update(delta, elapsed);
  }
}
