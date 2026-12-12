/**
 * Sky, warm sun, drifting clouds and the snow-capped fjord mountains
 * that close off the horizon. Also owns the scene lights and fog.
 */

import * as THREE from 'three';
import { createRng, range } from '../core/rng';
import { COLORS } from './lowpoly';

interface Cloud {
  group: THREE.Group;
  speed: number;
}

export class SkySystem {
  readonly group = new THREE.Group();
  readonly sunLight: THREE.DirectionalLight;
  private readonly clouds: Cloud[] = [];
  private readonly rng = createRng(1907);

  constructor(scene: THREE.Scene) {
    this.group.name = 'sky';
    scene.add(this.group);

    scene.fog = new THREE.Fog(0xfdf3dc, 55, 230);
    scene.background = new THREE.Color(COLORS.sky);

    this.buildDome();
    this.buildSun();
    this.buildMountains();
    this.buildClouds();

    const hemisphere = new THREE.HemisphereLight(0xcfeaf5, 0x8ba86b, 0.85);
    scene.add(hemisphere);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.1);
    this.sunLight.position.set(-46, 62, 38);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 190;
    this.sunLight.shadow.camera.left = -60;
    this.sunLight.shadow.camera.right = 60;
    this.sunLight.shadow.camera.top = 60;
    this.sunLight.shadow.camera.bottom = -60;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.03;
    this.sunLight.target.position.set(0, 0, 0);
    scene.add(this.sunLight, this.sunLight.target);

    const fill = new THREE.DirectionalLight(0xbfe6f2, 0.35);
    fill.position.set(40, 25, -50);
    scene.add(fill);
  }

  private buildDome(): void {
    const geometry = new THREE.SphereGeometry(400, 24, 16);
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x9fd8ea) },
        bottomColor: { value: new THREE.Color(0xfdf3dc) },
        offset: { value: 24 },
        exponent: { value: 0.75 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float offset;
        uniform float exponent;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
          gl_FragColor = vec4(mix(bottomColor, topColor, pow(max(h, 0.0), exponent)), 1.0);
        }
      `,
    });
    const dome = new THREE.Mesh(geometry, material);
    dome.name = 'sky-dome';
    dome.frustumCulled = false;
    this.group.add(dome);
  }

  private buildSun(): void {
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(9, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff3cf, fog: false }),
    );
    sun.position.set(-150, 170, 120);
    this.group.add(sun);

    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(15, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe9b8, transparent: true, opacity: 0.25, fog: false, depthWrite: false }),
    );
    halo.position.copy(sun.position);
    this.group.add(halo);
  }

  private buildMountains(): void {
    const rockColors = [0x7f8f96, 0x89979c, 0x74858e];
    const ranges: { x: number; z: number; height: number; radius: number }[] = [];
    for (let i = 0; i < 16; i += 1) {
      ranges.push({
        x: -170 + i * 22 + range(this.rng, -6, 6),
        z: range(this.rng, -150, -105),
        height: range(this.rng, 24, 46),
        radius: range(this.rng, 20, 34),
      });
    }
    // Side ranges frame the valley.
    for (let i = 0; i < 6; i += 1) {
      ranges.push({
        x: range(this.rng, -190, -140),
        z: -40 + i * 30,
        height: range(this.rng, 18, 32),
        radius: range(this.rng, 18, 30),
      });
      ranges.push({
        x: range(this.rng, 140, 190),
        z: -40 + i * 30,
        height: range(this.rng, 18, 32),
        radius: range(this.rng, 18, 30),
      });
    }

    for (const mountain of ranges) {
      const rock = new THREE.Mesh(
        new THREE.ConeGeometry(mountain.radius, mountain.height, 6),
        new THREE.MeshLambertMaterial({
          color: rockColors[Math.floor(this.rng() * rockColors.length) % rockColors.length],
          flatShading: true,
        }),
      );
      rock.position.set(mountain.x, mountain.height / 2 - 4, mountain.z);
      rock.rotation.y = this.rng() * Math.PI;
      this.group.add(rock);

      const capHeight = mountain.height * 0.34;
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(mountain.radius * 0.34, capHeight, 6),
        new THREE.MeshLambertMaterial({ color: COLORS.snowCap, flatShading: true }),
      );
      cap.position.set(mountain.x, mountain.height - capHeight / 2 - 4, mountain.z);
      cap.rotation.y = rock.rotation.y;
      this.group.add(cap);
    }
  }

  private buildClouds(): void {
    const material = new THREE.MeshLambertMaterial({ color: 0xfffaf0, flatShading: true, emissive: 0x9fb8c0, emissiveIntensity: 0.18 });
    for (let i = 0; i < 9; i += 1) {
      const cloud = new THREE.Group();
      const puffs = 3 + Math.floor(this.rng() * 3);
      for (let p = 0; p < puffs; p += 1) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(range(this.rng, 2.5, 4.5), 0), material);
        puff.position.set(p * range(this.rng, 2.4, 3.6), range(this.rng, -0.6, 1), range(this.rng, -1.5, 1.5));
        puff.scale.y = range(this.rng, 0.45, 0.7);
        cloud.add(puff);
      }
      cloud.position.set(range(this.rng, -160, 120), range(this.rng, 28, 48), range(this.rng, -140, -30));
      cloud.scale.setScalar(range(this.rng, 0.8, 1.6));
      this.group.add(cloud);
      this.clouds.push({ group: cloud, speed: range(this.rng, 0.25, 0.7) });
    }
  }

  update(delta: number): void {
    for (const cloud of this.clouds) {
      cloud.group.position.x += cloud.speed * delta;
      if (cloud.group.position.x > 150) cloud.group.position.x = -170;
    }
  }
}
