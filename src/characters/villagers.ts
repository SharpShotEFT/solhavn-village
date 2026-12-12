/**
 * The five villagers: distinct chibi neighbours at their landmarks, each
 * with a floating "..." bubble, an idle animation and a smooth turn to
 * face the player during dialogue.
 */

import * as THREE from 'three';
import { circleObstacle, type CircleObstacle } from '../core/collision';
import { heightAt } from '../core/terrain';
import { VILLAGER_SPOTS, type VillagerSpot } from '../world/layout';
import { COLORS, addBox, addCone, addCylinder, addSphere, flatMaterial } from '../world/lowpoly';
import { animateWalk, buildChibi, type ChibiRig } from './chibi';

const UP = new THREE.Vector3(0, 1, 0);
const BUBBLE_RANGE = 14;

function makeBubbleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas unavailable');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#fffaf0';
  context.strokeStyle = 'rgba(59,47,37,0.35)';
  context.lineWidth = 5;
  const x = 8;
  const y = 8;
  const w = 112;
  const h = 62;
  const r = 26;
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
  context.fill();
  context.stroke();
  // Little tail pointing down at the speaker.
  context.beginPath();
  context.moveTo(52, y + h - 2);
  context.lineTo(64, y + h + 20);
  context.lineTo(76, y + h - 2);
  context.closePath();
  context.fill();
  context.fillStyle = '#3b2f25';
  for (let i = 0; i < 3; i += 1) {
    context.beginPath();
    context.arc(40 + i * 24, y + h / 2, 6, 0, Math.PI * 2);
    context.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface VillagerStyle {
  skin: number;
  hair: number;
  outfit: number;
  accent: number;
  hat: 'beanie' | 'cap' | 'none';
  hatColor: number;
  scarf?: number;
  accessory: 'apron' | 'lantern' | 'net' | 'hammer' | 'watering';
}

const STYLES: Record<VillagerSpot['outfit'], VillagerStyle> = {
  baker: {
    skin: 0xf2c9a6,
    hair: 0x8a5a3b,
    outfit: 0xf3e6cf,
    accent: 0xc8553d,
    hat: 'none',
    hatColor: 0xc8553d,
    scarf: 0xe0a83a,
    accessory: 'apron',
  },
  keeper: {
    skin: 0xe8b98f,
    hair: 0xd9c7a8,
    outfit: 0xd29a3a,
    accent: 0x6b452d,
    hat: 'cap',
    hatColor: 0x8a5a3b,
    scarf: 0x2f8f9d,
    accessory: 'lantern',
  },
  fisher: {
    skin: 0xf0c6a4,
    hair: 0x5b4030,
    outfit: 0x2f8f9d,
    accent: 0xf3ede0,
    hat: 'cap',
    hatColor: 0xe0a83a,
    scarf: 0xc8553d,
    accessory: 'net',
  },
  shipwright: {
    skin: 0xd9a578,
    hair: 0x4a3628,
    outfit: 0x8fa77f,
    accent: 0x8a5a3b,
    hat: 'none',
    hatColor: 0x6b452d,
    scarf: 0xd29a3a,
    accessory: 'hammer',
  },
  botanist: {
    skin: 0xecc2a0,
    hair: 0xc8553d,
    outfit: 0xe9dfc4,
    accent: 0x8fa77f,
    hat: 'cap',
    hatColor: 0x8fa77f,
    scarf: 0xe08a9b,
    accessory: 'watering',
  },
};

function addAccessory(head: THREE.Group, body: THREE.Group, style: VillagerStyle): void {
  switch (style.accessory) {
    case 'apron': {
      addBox(body, [0.46, 0.52, 0.06], 0xfffaf0, [0, 0.72, -0.21]);
      addBox(body, [0.32, 0.2, 0.07], style.accent, [0, 0.62, -0.22]);
      // A little baker's bun peeking out under the hair.
      addSphere(head, 0.16, style.hair, [0, 0.28, 0.16], [1, 0.9, 1], 7);
      break;
    }
    case 'lantern': {
      addCylinder(body, 0.03, 0.03, 0.3, 4, COLORS.woodDark, [0.46, 0.62, -0.14]);
      addBox(body, [0.16, 0.2, 0.16], 0xffcf8a, [0.46, 0.44, -0.14], [0, 0, 0], { emissive: 0xffa540, emissiveIntensity: 1 });
      addCone(body, 0.12, 0.1, 4, COLORS.woodDark, [0.46, 0.56, -0.14]);
      break;
    }
    case 'net': {
      const net = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 4, 10), flatMaterial(0xd9c7a8));
      net.position.set(-0.42, 0.5, 0.1);
      net.rotation.x = 0.4;
      body.add(net);
      addCylinder(body, 0.025, 0.025, 0.7, 4, COLORS.woodLight, [-0.42, 0.75, 0.1], [0.2, 0, 0.2]);
      break;
    }
    case 'hammer': {
      addCylinder(body, 0.025, 0.03, 0.4, 4, COLORS.woodLight, [0.46, 0.6, -0.1], [0.4, 0, 0]);
      addBox(body, [0.18, 0.09, 0.09], COLORS.rockDark, [0.46, 0.78, -0.12]);
      break;
    }
    case 'watering': {
      addCylinder(body, 0.08, 0.1, 0.16, 7, COLORS.sage, [-0.46, 0.5, -0.12]);
      addCylinder(body, 0.02, 0.03, 0.2, 4, COLORS.sage, [-0.6, 0.56, -0.12], [0, 0, 0.9]);
      break;
    }
  }
}

export class Villager {
  readonly spot: VillagerSpot;
  readonly group = new THREE.Group();
  readonly baseY: number;
  private readonly rig: ChibiRig;
  private readonly bubble: THREE.Sprite;
  private targetYaw: number;
  private talking = false;
  private readonly targetQuaternion = new THREE.Quaternion();
  private phase: number;
  private gesture = 0;

  constructor(spot: VillagerSpot) {
    this.spot = spot;
    this.phase = spot.x * 0.3 + spot.z * 0.17;
    this.group.name = `villager-${spot.id}`;
    this.baseY = heightAt(spot.x, spot.z);
    this.group.position.set(spot.x, this.baseY, spot.z);
    this.targetYaw = spot.yaw;
    this.group.rotation.y = spot.yaw;

    const style = STYLES[spot.outfit];
    this.rig = buildChibi({
      skin: style.skin,
      hair: style.hair,
      outfit: style.outfit,
      outfitAccent: style.accent,
      boots: 0x4a3628,
      hat: style.hat,
      hatColor: style.hatColor,
      scarf: style.scarf,
      cheeks: 0xe8a0a0,
      scale: 0.9,
    });
    addAccessory(this.rig.head, this.rig.body, style);
    this.group.add(this.rig.root);

    this.bubble = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeBubbleTexture(), transparent: true, depthWrite: false, opacity: 0 }),
    );
    this.bubble.scale.set(0.78, 0.58, 1);
    this.bubble.position.set(0, 2.35, 0);
    this.bubble.visible = false;
    this.group.add(this.bubble);
  }

  get obstacle(): CircleObstacle {
    return circleObstacle(this.spot.x, this.spot.z, 0.42);
  }

  setTalking(talking: boolean): void {
    this.talking = talking;
    if (!talking) this.targetYaw = this.spot.yaw;
  }

  /** Smoothly slerp the villager's facing towards a point. */
  faceToward(x: number, z: number, delta: number, snap = false): void {
    this.targetYaw = Math.atan2(-(x - this.spot.x), -(z - this.spot.z));
    this.targetQuaternion.setFromAxisAngle(UP, this.targetYaw);
    if (snap) {
      this.group.quaternion.copy(this.targetQuaternion);
    } else {
      this.group.quaternion.slerp(this.targetQuaternion, 1 - Math.exp(-7 * delta));
    }
  }

  update(delta: number, elapsed: number, playerDistance: number): void {
    this.phase += delta;
    // Idle breathing, a small head sway and a wave when the player is close.
    animateWalk(this.rig, this.phase * 0.9, 0.04, 0.012);
    this.rig.body.position.y = Math.sin(elapsed * 1.8 + this.phase) * 0.015;
    this.rig.head.rotation.y = Math.sin(elapsed * 0.6 + this.phase) * 0.18;
    this.rig.head.rotation.z = Math.sin(elapsed * 0.4 + this.phase) * 0.04;
    this.rig.leftArm.rotation.z = 0.05 + Math.sin(elapsed * 1.2 + this.phase) * 0.03;
    this.rig.rightArm.rotation.z = -0.05;

    if (!this.talking && playerDistance < 4 && playerDistance > 1.2) {
      this.gesture = Math.min(1, this.gesture + delta * 2);
      this.rig.rightArm.rotation.z = -0.05 - Math.sin(elapsed * 5) * 0.5 * this.gesture;
    } else {
      this.gesture = Math.max(0, this.gesture - delta * 2);
    }

    if (!this.talking) {
      // Drift back to the resting pose.
      this.targetQuaternion.setFromAxisAngle(UP, this.targetYaw);
      this.group.quaternion.slerp(this.targetQuaternion, 1 - Math.exp(-3 * delta));
    }

    const bubbleScale = playerDistance < BUBBLE_RANGE && !this.talking ? 1 : 0;
    const material = this.bubble.material as THREE.SpriteMaterial;
    material.opacity += (bubbleScale - material.opacity) * Math.min(1, delta * 8);
    this.bubble.visible = material.opacity > 0.02;
    this.bubble.position.y = 2.35 + Math.sin(elapsed * 2.2 + this.phase) * 0.08;
  }
}

export class VillagersSystem {
  readonly group = new THREE.Group();
  readonly villagers: Villager[] = [];
  readonly obstacles: CircleObstacle[] = [];

  constructor() {
    this.group.name = 'villagers';
    for (const spot of VILLAGER_SPOTS) {
      const villager = new Villager(spot);
      this.villagers.push(villager);
      this.obstacles.push(villager.obstacle);
      this.group.add(villager.group);
    }
  }

  byId(id: string): Villager | undefined {
    return this.villagers.find((villager) => villager.spot.id === id);
  }

  update(delta: number, elapsed: number, player: THREE.Vector3, talkingId: string | null): void {
    for (const villager of this.villagers) {
      const distance = Math.hypot(player.x - villager.spot.x, player.z - villager.spot.z);
      if (talkingId === villager.spot.id) {
        villager.faceToward(player.x, player.z, delta);
      }
      villager.update(delta, elapsed, distance);
    }
  }
}
