/**
 * Assembles the whole village: terrain, water, sky, buildings, pier,
 * lighthouse, props, vegetation, birds and animals, and ticks their
 * animations. Also owns the combined obstacle list for the player.
 */

import * as THREE from 'three';
import type { Obstacle } from '../core/collision';
import { createAnimals } from '../characters/animals';
import { createBirds } from './birds';
import { createBuildings } from './buildings';
import { LighthouseSystem } from './lighthouse';
import { createPier } from './pier';
import { createProps } from './props';
import { SkySystem } from './sky';
import { createTerrainMesh } from './terrainMesh';
import type { WorldPart } from './types';
import { createVegetation } from './vegetation';
import { WaterSystem } from './water';

export class World {
  readonly group = new THREE.Group();
  readonly obstacles: Obstacle[] = [];
  readonly lighthouse: LighthouseSystem;
  readonly water: WaterSystem;
  private readonly sky: SkySystem;
  private readonly parts: WorldPart[] = [];
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.group.name = 'world';
    scene.add(this.group);

    this.sky = new SkySystem(scene);

    const terrain = createTerrainMesh();
    this.group.add(terrain);

    this.water = new WaterSystem();
    this.group.add(this.water.group);

    this.lighthouse = new LighthouseSystem();

    const parts: WorldPart[] = [
      createBuildings(),
      createPier(),
      createProps(),
      createVegetation(),
      createBirds(),
      createAnimals(),
      this.lighthouse,
    ];

    for (const part of parts) {
      this.group.add(part.group);
      this.obstacles.push(...part.obstacles);
      this.parts.push(part);
    }
  }

  update(delta: number): void {
    this.elapsed += delta;
    this.sky.update(delta);
    this.water.update(delta, this.elapsed);
    for (const part of this.parts) part.update?.(delta, this.elapsed);
  }
}
