/**
 * The terrain mesh: one flat-shaded, vertex-coloured plane sampled from
 * `naturalHeightAt`, with grass, dirt and cobble paths, sand at the shore,
 * rock on steep faces and a darker stream bed.
 */

import * as THREE from 'three';
import { WATER_LEVEL, naturalHeightAt, slopeAt, streamDistance, WORLD_BOUNDS } from '../core/terrain';
import { PATH_HALF_WIDTH, pathDistance } from './layout';
import { COLORS, hashNoise } from './lowpoly';

const MARGIN = 32; // Terrain runs past the playable bounds so edges stay hidden.
const STEP = 1.4;

export function createTerrainMesh(): THREE.Mesh {
  const minX = WORLD_BOUNDS.minX - MARGIN;
  const maxX = WORLD_BOUNDS.maxX + MARGIN;
  const minZ = WORLD_BOUNDS.minZ - MARGIN;
  const maxZ = WORLD_BOUNDS.maxZ + MARGIN;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const segmentsX = Math.round(width / STEP);
  const segmentsZ = Math.round(depth / STEP);

  const geometry = new THREE.PlaneGeometry(width, depth, segmentsX, segmentsZ);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(minX + width / 2, 0, minZ + depth / 2);

  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  const grass = new THREE.Color(COLORS.grass);
  const grassDark = new THREE.Color(COLORS.grassDark);
  const grassLight = new THREE.Color(COLORS.grassLight);
  const dirt = new THREE.Color(COLORS.dirt);
  const cobble = new THREE.Color(COLORS.cobble);
  const sand = new THREE.Color(COLORS.sand);
  const rock = new THREE.Color(COLORS.rock);
  const seabed = new THREE.Color(0x6f8a7a);
  const streamBed = new THREE.Color(0x7d7462);

  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    // The mesh is the ground itself: decks (bridge, pier) stay separate meshes
    // above it, so sampling the walkable height here would wall off the stream.
    const y = naturalHeightAt(x, z);
    position.setY(i, y);

    const noise = hashNoise(x * 0.7, z * 0.7);
    const path = pathDistance(x, z);
    const stream = streamDistance(x, z);
    const slope = slopeAt(x, z, 0.8);

    if (y < WATER_LEVEL - 0.05) {
      color.copy(seabed).lerp(sand, THREE.MathUtils.clamp(1 + y * 0.5, 0, 1));
    } else if (y < 0.55) {
      color.copy(sand).lerp(grass, THREE.MathUtils.smoothstep(y, 0.25, 0.55));
    } else if (stream < 2.4) {
      color.copy(streamBed).lerp(rock, noise * 0.35);
    } else if (path < PATH_HALF_WIDTH + 0.8) {
      const edge = THREE.MathUtils.smoothstep(path, PATH_HALF_WIDTH - 0.4, PATH_HALF_WIDTH + 0.9);
      const nearHarbor = THREE.MathUtils.smoothstep(z, 10, -2);
      const surface = dirt.clone().lerp(cobble, nearHarbor * 0.75 + noise * 0.1);
      color.copy(surface).lerp(grass, edge * 0.55);
    } else if (slope > 1.05) {
      color.copy(rock).lerp(grassDark, THREE.MathUtils.clamp(1.2 - slope * 0.5, 0, 0.5));
    } else {
      color.copy(grassDark).lerp(grass, 0.35 + noise * 0.5);
      color.lerp(grassLight, THREE.MathUtils.smoothstep(noise, 0.7, 1) * 0.4);
      if (y > 9) color.lerp(rock, THREE.MathUtils.smoothstep(y, 9, 14) * 0.4);
    }

    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}
