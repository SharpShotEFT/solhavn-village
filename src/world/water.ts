/**
 * Fjord water: a gently waving turquoise plane, jumping fish, expanding
 * ripple rings, plus the brook and meadow pond running inland.
 */

import * as THREE from 'three';
import { POND, STREAM_POINTS, naturalHeightAt } from '../core/terrain';
import { createRng, range } from '../core/rng';
import { COLORS } from './lowpoly';

interface Fish {
  group: THREE.Group;
  timer: number;
  jumping: boolean;
  progress: number;
  duration: number;
  origin: THREE.Vector3;
  direction: THREE.Vector3;
}

interface Ripple {
  mesh: THREE.Mesh;
  age: number;
}

const FJORD_MIN_Z = -280;
const FJORD_MAX_Z = 30;

export class WaterSystem {
  readonly group = new THREE.Group();
  private readonly fjord: THREE.Mesh;
  private readonly fjordBase: Float32Array;
  private readonly fishes: Fish[] = [];
  private readonly ripples: Ripple[] = [];
  private readonly rng = createRng(731);
  private normalTick = 0;
  private readonly rippleGeometry: THREE.RingGeometry;

  constructor() {
    this.group.name = 'water';

    const width = 420;
    const depth = FJORD_MAX_Z - FJORD_MIN_Z;
    const geometry = new THREE.PlaneGeometry(width, depth, 90, 64);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, 0, FJORD_MIN_Z + depth / 2);
    this.fjordBase = Float32Array.from((geometry.getAttribute('position') as THREE.BufferAttribute).array);

    const colors = new Float32Array(geometry.getAttribute('position').count * 3);
    const shallow = new THREE.Color(0x5fcac0);
    const deep = new THREE.Color(COLORS.waterDeep);
    const position = geometry.getAttribute('position') as THREE.BufferAttribute;
    const color = new THREE.Color();
    for (let i = 0; i < position.count; i += 1) {
      const z = position.getZ(i);
      const t = THREE.MathUtils.clamp((FJORD_MAX_Z - z) / 160, 0, 1);
      color.copy(shallow).lerp(deep, Math.pow(t, 0.6));
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();

    const material = new THREE.MeshPhongMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      shininess: 110,
      specular: 0xbfe6f2,
      flatShading: false,
    });
    this.fjord = new THREE.Mesh(geometry, material);
    this.fjord.receiveShadow = false;
    this.fjord.name = 'fjord';
    this.group.add(this.fjord);

    this.rippleGeometry = new THREE.RingGeometry(0.75, 1, 22);
    this.rippleGeometry.rotateX(-Math.PI / 2);
    for (let i = 0; i < 14; i += 1) {
      const mesh = new THREE.Mesh(
        this.rippleGeometry,
        new THREE.MeshBasicMaterial({ color: 0xd8fbf6, transparent: true, opacity: 0, depthWrite: false }),
      );
      mesh.visible = false;
      this.group.add(mesh);
      this.ripples.push({ mesh, age: 10 });
    }

    this.buildFish();
    this.buildStream();
  }

  private buildFish(): void {
    const bodyMaterial = new THREE.MeshLambertMaterial({ color: 0xbfd8d8, flatShading: true });
    const bellyMaterial = new THREE.MeshLambertMaterial({ color: 0xf3ede0, flatShading: true });
    for (let i = 0; i < 6; i += 1) {
      const fish = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), bodyMaterial);
      body.scale.set(0.7, 0.8, 1.8);
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), bellyMaterial);
      belly.position.y = -0.05;
      belly.scale.set(0.6, 0.6, 1.5);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 4), bodyMaterial);
      tail.rotation.x = -Math.PI / 2;
      tail.position.z = -0.4;
      fish.add(body, belly, tail);
      fish.visible = false;
      this.group.add(fish);
      this.fishes.push({
        group: fish,
        timer: range(this.rng, 1, 6),
        jumping: false,
        progress: 0,
        duration: 1,
        origin: new THREE.Vector3(),
        direction: new THREE.Vector3(),
      });
    }
  }

  private buildStream(): void {
    const material = new THREE.MeshPhongMaterial({
      color: 0x58c6bd,
      transparent: true,
      opacity: 0.88,
      shininess: 70,
      flatShading: true,
    });

    const vertices: number[] = [];
    const halfWidth = 1.5;
    for (let i = 0; i < STREAM_POINTS.length - 1; i += 1) {
      const a = STREAM_POINTS[i];
      const b = STREAM_POINTS[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length = Math.hypot(dx, dz) || 1;
      const nx = -dz / length;
      const nz = dx / length;
      const ay = naturalHeightAt(a.x, a.z) + 0.7;
      const by = naturalHeightAt(b.x, b.z) + 0.7;
      // Counter-clockwise seen from above so the ribbon faces the sky.
      vertices.push(
        a.x + nx * halfWidth, ay, a.z + nz * halfWidth,
        b.x - nx * halfWidth, by, b.z - nz * halfWidth,
        a.x - nx * halfWidth, ay, a.z - nz * halfWidth,
        a.x + nx * halfWidth, ay, a.z + nz * halfWidth,
        b.x + nx * halfWidth, by, b.z + nz * halfWidth,
        b.x - nx * halfWidth, by, b.z - nz * halfWidth,
      );
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    const stream = new THREE.Mesh(geometry, material);
    stream.receiveShadow = true;
    this.group.add(stream);

    const pondY = naturalHeightAt(POND.x, POND.z) + 0.75;
    const pond = new THREE.Mesh(new THREE.CircleGeometry(POND.radius * 0.85, 20), material);
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(POND.x, pondY, POND.z);
    pond.receiveShadow = true;
    this.group.add(pond);
  }

  /** Public ripple for fishing splashes and other water moments. */
  splashAt(x: number, z: number): void {
    this.spawnRipple(x, z);
  }

  private spawnRipple(x: number, z: number): void {
    const ripple = this.ripples.find((r) => r.age >= 1.8);
    if (!ripple) return;
    ripple.age = 0;
    ripple.mesh.position.set(x, 0.07, z);
    ripple.mesh.scale.setScalar(0.4);
    ripple.mesh.visible = true;
    (ripple.mesh.material as THREE.MeshBasicMaterial).opacity = 0.55;
  }

  update(delta: number, elapsed: number): void {
    const position = this.fjord.geometry.getAttribute('position') as THREE.BufferAttribute;
    const base = this.fjordBase;
    for (let i = 0; i < position.count; i += 1) {
      const x = base[i * 3];
      const z = base[i * 3 + 2];
      const wave =
        Math.sin(x * 0.22 + elapsed * 1.15) * 0.09 +
        Math.sin(z * 0.31 - elapsed * 1.5) * 0.07 +
        Math.sin((x + z) * 0.13 + elapsed * 0.8) * 0.05;
      position.setY(i, wave);
    }
    position.needsUpdate = true;
    this.normalTick += 1;
    if (this.normalTick % 4 === 0) this.fjord.geometry.computeVertexNormals();

    for (const fish of this.fishes) {
      if (!fish.jumping) {
        fish.timer -= delta;
        if (fish.timer <= 0) {
          fish.jumping = true;
          fish.progress = 0;
          fish.duration = range(this.rng, 0.9, 1.3);
          fish.origin.set(range(this.rng, -26, 30), 0, range(this.rng, -34, -12));
          fish.direction.set(range(this.rng, -1, 1), 0, range(this.rng, -1, 1)).normalize();
          fish.group.visible = true;
          this.spawnRipple(fish.origin.x, fish.origin.z);
        }
      } else {
        fish.progress += delta / fish.duration;
        const t = Math.min(fish.progress, 1);
        fish.group.position.copy(fish.origin).addScaledVector(fish.direction, t * 2.4);
        fish.group.position.y = Math.sin(t * Math.PI) * 1.5;
        fish.group.rotation.y = Math.atan2(fish.direction.x, fish.direction.z);
        fish.group.rotation.z = Math.cos(t * Math.PI) * 0.5;
        if (fish.progress >= 1) {
          fish.jumping = false;
          fish.group.visible = false;
          fish.timer = range(this.rng, 2.5, 8);
          this.spawnRipple(fish.group.position.x, fish.group.position.z);
        }
      }
    }

    for (const ripple of this.ripples) {
      if (ripple.age >= 1.8) {
        ripple.mesh.visible = false;
        continue;
      }
      ripple.age += delta;
      const t = ripple.age / 1.8;
      ripple.mesh.scale.setScalar(0.4 + t * 3.4);
      (ripple.mesh.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - t);
    }
  }
}
