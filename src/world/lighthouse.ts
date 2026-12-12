/**
 * The striped cliff lighthouse and the three harbour signal lanterns.
 * The lanterns expose a small flash API so a later part's Simon-says
 * minigame can light them in sequence.
 */

import * as THREE from 'three';
import { circleObstacle, type CircleObstacle } from '../core/collision';
import { heightAt } from '../core/terrain';
import { LIGHTHOUSE, SIGNAL_LANTERNS } from './layout';
import { COLORS, addBox, addCone, addCylinder, addMesh, addSphere, flatMaterial, glowMaterial } from './lowpoly';
import type { WorldPart } from './types';

export interface SignalLantern {
  index: number;
  material: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
}

interface FlashState {
  remaining: number;
  total: number;
}

export class LighthouseSystem implements WorldPart {
  readonly group = new THREE.Group();
  readonly obstacles: CircleObstacle[] = [];
  readonly lanterns: SignalLantern[] = [];
  readonly lampMaterial: THREE.MeshStandardMaterial;
  private readonly flashes = new Map<number, FlashState>();
  private elapsed = 0;

  constructor() {
    this.group.name = 'lighthouse';
    const baseY = heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z);
    this.group.position.set(LIGHTHOUSE.x, baseY, LIGHTHOUSE.z);

    // Stone plinth.
    addCylinder(this.group, 3.2, 3.6, 0.9, 8, COLORS.rock, [0, 0.45, 0]);
    addCylinder(this.group, 2.7, 3.1, 0.5, 8, COLORS.rockDark, [0, 1.05, 0]);

    // Tapered striped tower.
    const segments = 7;
    const segmentHeight = 1.65;
    for (let i = 0; i < segments; i += 1) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const radiusBottom = THREE.MathUtils.lerp(2.25, 1.3, t0);
      const radiusTop = THREE.MathUtils.lerp(2.25, 1.3, t1);
      addCylinder(
        this.group,
        radiusTop,
        radiusBottom,
        segmentHeight,
        10,
        i % 2 === 0 ? COLORS.cream : COLORS.red,
        [0, 1.3 + segmentHeight / 2 + i * segmentHeight, 0],
      );
    }
    const topY = 1.3 + segments * segmentHeight;

    // Door facing the village path (west).
    addBox(this.group, [0.16, 1.8, 1.0], COLORS.woodDark, [-2.05, 2.15, 0]);
    addBox(this.group, [0.2, 0.2, 1.2], COLORS.cream, [-2.02, 3.15, 0]);
    addSphere(this.group, 0.07, COLORS.ochre, [-2.2, 2.0, 0.3], [1, 1, 1], 5);

    // Gallery deck and railing.
    addCylinder(this.group, 2.0, 2.0, 0.22, 12, COLORS.woodDark, [0, topY + 0.1, 0]);
    for (let i = 0; i < 12; i += 1) {
      const angle = (i / 12) * Math.PI * 2;
      addCylinder(
        this.group,
        0.045,
        0.045,
        0.8,
        4,
        COLORS.ink,
        [Math.cos(angle) * 1.86, topY + 0.6, Math.sin(angle) * 1.86],
      );
    }
    const railing = new THREE.Mesh(
      new THREE.TorusGeometry(1.86, 0.045, 4, 24),
      flatMaterial(COLORS.ink),
    );
    railing.rotation.x = Math.PI / 2;
    railing.position.y = topY + 1.0;
    this.group.add(railing);

    // Lamp room: glass, warm lamp and a red cap.
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.05, 1.5, 10, 1, true),
      new THREE.MeshLambertMaterial({ color: 0xbfe6f2, transparent: true, opacity: 0.35, flatShading: true }),
    );
    glass.position.y = topY + 1.05;
    this.group.add(glass);
    this.lampMaterial = glowMaterial(0xffe0a0, 2.2).clone();
    addSphere(this.group, 0.5, 0xffe0a0, [0, topY + 1.05, 0], [1, 1.2, 1], 8).material = this.lampMaterial;
    addCone(this.group, 1.3, 1.0, 8, COLORS.red, [0, topY + 2.1, 0]);
    addSphere(this.group, 0.12, COLORS.ochre, [0, topY + 2.7, 0], [1, 1, 1], 6);

    this.obstacles.push(circleObstacle(LIGHTHOUSE.x, LIGHTHOUSE.z, 3.3));

    // Three signal lanterns on posts near the cliff path.
    const colors = [0xff8f6b, 0xffd166, 0x8fe3c8];
    SIGNAL_LANTERNS.forEach((spot, index) => {
      const lantern = new THREE.Group();
      const y = heightAt(spot.x, spot.z);
      // The group is already translated to the lighthouse, so lanterns need
      // their world position expressed relative to it, not again in world space.
      lantern.position.set(spot.x - LIGHTHOUSE.x, y - baseY, spot.z - LIGHTHOUSE.z);
      addCylinder(lantern, 0.09, 0.12, 2.1, 6, COLORS.woodDark, [0, 1.05, 0]);
      addBox(lantern, [0.9, 0.1, 0.1], COLORS.woodDark, [0.35, 2.0, 0]);
      // An open frame, not a solid housing: four corner posts and two caps
      // leave the glowing glass visible from every side while the lantern
      // is lit.
      const glassY = 1.7;
      addBox(lantern, [0.36, 0.05, 0.36], COLORS.woodDark, [0.72, glassY - 0.21, 0]);
      addBox(lantern, [0.42, 0.06, 0.42], COLORS.woodDark, [0.72, glassY + 0.22, 0]);
      for (const dx of [-0.16, 0.16]) {
        for (const dz of [-0.16, 0.16]) {
          addBox(lantern, [0.045, 0.42, 0.045], COLORS.woodDark, [0.72 + dx, glassY, dz]);
        }
      }
      const material = new THREE.MeshStandardMaterial({
        color: colors[index],
        emissive: colors[index],
        emissiveIntensity: 0.4,
        roughness: 0.35,
        transparent: true,
        opacity: 0.9,
      });
      addMesh(lantern, new THREE.BoxGeometry(0.3, 0.38, 0.3), material, [0.72, glassY, 0]);
      const light = new THREE.PointLight(colors[index], 0, 9, 2);
      light.position.set(0.72, glassY, 0);
      lantern.add(light);
      addCone(lantern, 0.3, 0.22, 4, COLORS.woodDark, [0.72, glassY + 0.36, 0]);
      this.group.add(lantern);
      this.obstacles.push(circleObstacle(spot.x, spot.z, 0.35));
      this.lanterns.push({ index, material, light });
    });
  }

  /** Light one lantern for a while; the minigame will call this in sequence. */
  flashLantern(index: number, seconds = 0.65): void {
    this.flashes.set(index, { remaining: seconds, total: seconds });
  }

  update(delta: number, elapsed: number): void {
    this.elapsed = elapsed;
    for (const lantern of this.lanterns) {
      const flash = this.flashes.get(lantern.index);
      let intensity = 0.4 + Math.sin(elapsed * 1.4 + lantern.index) * 0.08;
      if (flash) {
        flash.remaining -= delta;
        const t = Math.max(0, flash.remaining / flash.total);
        intensity = 0.4 + t * 3.4;
        lantern.light.intensity = t * 4;
        if (flash.remaining <= 0) this.flashes.delete(lantern.index);
      } else {
        lantern.light.intensity = 0;
      }
      lantern.material.emissiveIntensity = intensity;
    }
    // A slow warm breath from the lighthouse lamp.
    this.lampMaterial.emissiveIntensity = 1.9 + Math.sin(this.elapsed * 0.9) * 0.25;
  }
}
