import type * as THREE from 'three';
import type { Obstacle } from '../core/collision';

/** A chunk of the village: its meshes, its blockers and its per-frame animation. */
export interface WorldPart {
  group: THREE.Group;
  obstacles: Obstacle[];
  update?: (delta: number, elapsed: number) => void;
}
