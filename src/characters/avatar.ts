/**
 * The playable traveler: knit beanie with a pom-pom, a scarf that sways,
 * a warm parka, leather backpack and boots, with a smooth walk/jog cycle.
 */

import * as THREE from 'three';
import { clamp } from '../core/terrain';
import { COLORS } from '../world/lowpoly';
import { animateWalk, buildChibi, type ChibiRig } from './chibi';

export class Avatar {
  readonly group = new THREE.Group();
  private readonly rig: ChibiRig;
  private phase = 0;

  constructor() {
    this.group.name = 'avatar';
    this.rig = buildChibi({
      skin: 0xf0c6a4,
      hair: 0x5b4030,
      outfit: 0x4f7f7a,
      outfitAccent: 0xe9dfc4,
      boots: 0x4a3628,
      hat: 'beanie',
      hatColor: 0xd9a13a,
      scarf: 0xc8553d,
      backpack: COLORS.wood,
      cheeks: 0xe8a0a0,
      scale: 0.95,
    });
    this.group.add(this.rig.root);
  }

  update(delta: number, speed: number, elapsed: number): void {
    const moving = speed > 0.05;
    this.phase += delta * (moving ? 3.2 + speed * 1.6 : 0);
    const amount = moving ? clamp(0.22 + speed * 0.1, 0.22, 0.75) : 0;
    animateWalk(this.rig, this.phase, amount, moving ? 0.055 : 0.012);

    if (!moving) {
      this.rig.body.position.y = Math.sin(elapsed * 1.7) * 0.012;
      this.rig.head.rotation.y = Math.sin(elapsed * 0.45) * 0.16;
      this.rig.head.rotation.x = Math.sin(elapsed * 0.7) * 0.04;
      this.rig.leftArm.rotation.z = 0.04;
      this.rig.rightArm.rotation.z = -0.04;
    } else {
      this.rig.head.rotation.y = 0;
      this.rig.head.rotation.x = 0;
      this.rig.leftArm.rotation.z = 0;
      this.rig.rightArm.rotation.z = 0;
    }

    const scarf = this.rig.scarfTail;
    if (scarf) {
      scarf.rotation.x = -0.15 - speed * 0.08 + Math.sin(elapsed * 3.1 + this.phase * 0.4) * (moving ? 0.2 : 0.07);
      scarf.rotation.z = Math.sin(this.phase * 0.5 + elapsed * 0.8) * 0.12;
    }
    if (this.rig.pom) {
      this.rig.pom.position.x = Math.sin(this.phase + elapsed) * 0.03;
      this.rig.pom.position.z = Math.cos(this.phase * 0.8 + elapsed) * 0.02;
    }
  }
}
