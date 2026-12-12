/**
 * Solhavn bootstrap: renderer, world, player, orbit camera, input and the
 * debug hook used by screenshots and later parts.
 */

import './style.css';
import * as THREE from 'three';
import { GameClock } from './core/clock';
import { OrbitCamera } from './game/camera';
import { Input } from './game/input';
import { Player } from './game/player';
import { OPENING_CAMERA, SPAWN } from './world/layout';
import { World } from './world/world';

export interface SolhavnDebug {
  ready: boolean;
  teleport(x: number, z: number, yaw?: number): void;
  setCamera(yaw: number, pitch: number, distance: number): void;
  talkTo(id: string): void;
  startMinigame(id: string): void;
  openMap(): void;
  closeAll(): void;
}

declare global {
  interface Window {
    __solhavn?: SolhavnDebug;
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#scene');
if (!canvas) throw new Error('Missing #scene canvas');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 700);

const world = new World(scene);
const player = new Player(scene, world.obstacles);
const orbit = new OrbitCamera(camera, OPENING_CAMERA.yaw, OPENING_CAMERA.pitch, OPENING_CAMERA.distance);
orbit.update(0.016, player.position, true);

const input = new Input(canvas);
const gameClock = new GameClock();
const frameClock = new THREE.Clock();

const debug: SolhavnDebug = {
  ready: false,
  teleport(x, z, yaw) {
    player.teleport(x, z, yaw ?? player.yaw);
    orbit.update(0.016, player.position, true);
  },
  setCamera(yaw, pitch, distance) {
    orbit.set(yaw, pitch, distance);
    orbit.update(0.016, player.position, true);
  },
  talkTo(id) {
    console.debug(`[solhavn] talkTo(${id}) is wired up in a later part`);
  },
  startMinigame(id) {
    console.debug(`[solhavn] startMinigame(${id}) is wired up in a later part`);
  },
  openMap() {
    console.debug('[solhavn] openMap() is wired up in a later part');
  },
  closeAll() {
    console.debug('[solhavn] closeAll() is wired up in a later part');
  },
};
window.__solhavn = debug;

// Start the opening shot on the path, looking down the hill.
player.teleport(SPAWN.x, SPAWN.z, SPAWN.yaw);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function frame(): void {
  requestAnimationFrame(frame);
  const delta = Math.min(frameClock.getDelta(), 0.05);
  gameClock.update(delta);
  world.update(delta);

  const frameInput = input.consume();
  orbit.rotate(frameInput.lookX, frameInput.lookY);
  orbit.zoom(frameInput.zoom);
  player.update(delta, frameInput, orbit.forward, orbit.right);
  orbit.update(delta, player.position);

  renderer.render(scene, camera);
  if (!debug.ready) debug.ready = true;
}

frame();
