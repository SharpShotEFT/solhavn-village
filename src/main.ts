/**
 * Solhavn bootstrap: renderer, world, player, orbit camera, input, the
 * gameplay layer and the debug hook used by screenshots and tests.
 */

import './style.css';
import * as THREE from 'three';
import { AudioEngine } from './audio/audio';
import { Game } from './game/game';
import { OrbitCamera } from './game/camera';
import { Input } from './game/input';
import { Player } from './game/player';
import { GameSession } from './game/session';
import type { StorageLike } from './core/save';
import { OPENING_CAMERA, SPAWN, VILLAGER_SPOTS } from './world/layout';
import { World } from './world/world';

export interface SolhavnDebug {
  ready: boolean;
  teleport(x: number, z: number, yaw?: number): void;
  setCamera(yaw: number, pitch: number, distance: number): void;
  talkTo(id: string): void;
  startMinigame(id: string): void;
  holdLantern(index: number, seconds?: number): void;
  openMap(): void;
  openJournal(): void;
  closeAll(): void;
  setTime(minutes: number): void;
}

declare global {
  interface Window {
    __solhavn?: SolhavnDebug;
  }
}

function safeStorage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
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
const session = new GameSession(safeStorage());
const audio = new AudioEngine(session.muted);
const game = new Game(scene, world, player, session, audio);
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
    game.talkTo(id);
  },
  startMinigame(id) {
    game.startMinigame(id);
  },
  holdLantern(index, seconds = 8) {
    world.lighthouse.flashLantern(index, seconds);
    game.signal.panel.flash(index, seconds * 1000);
  },
  openMap() {
    game.openMap();
  },
  openJournal() {
    game.openJournal();
  },
  closeAll() {
    game.closeAll();
  },
  setTime(minutes) {
    game.setTime(minutes);
  },
};
window.__solhavn = debug;

// Start the opening shot on the path, looking down the hill.
player.teleport(SPAWN.x, SPAWN.z, SPAWN.yaw);

// Audio may only start after a gesture; the first one unlocks it.
const unlockAudio = (): void => {
  audio.unlock();
  window.removeEventListener('pointerdown', unlockAudio);
  window.removeEventListener('keydown', unlockAudio);
};
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);
window.addEventListener('pagehide', () => session.save());

/**
 * Debug views for screenshots and tests, e.g. `?view=map` or
 * `?view=talk-ingrid`. They only drive the same debug hook the console
 * uses, and change nothing when the parameter is absent.
 */
function applyDebugView(view: string): void {
  const nearVillager = (id: string, distance = 3.2): void => {
    const spot = VILLAGER_SPOTS.find((villager) => villager.id === id);
    if (!spot) return;
    const x = spot.x;
    const z = spot.z + distance;
    const yaw = Math.atan2(-(spot.x - x), -(spot.z - z));
    player.teleport(x, z, yaw);
    orbit.set(yaw, 0.18, 6.5);
    orbit.update(0.016, player.position, true);
  };
  if (view === 'map') game.openMap();
  else if (view === 'journal') game.openJournal();
  else if (view === 'signal') game.startMinigame('odd');
  else if (view === 'fishing') game.startMinigame('sigrid');
  else if (view.startsWith('talk-')) {
    const id = view.slice(5);
    nearVillager(id);
    game.talkTo(id);
  } else if (view.startsWith('walk-')) {
    nearVillager(view.slice(5));
  }
}

const debugView = new URLSearchParams(window.location.search).get('view');
if (debugView) requestAnimationFrame(() => applyDebugView(debugView));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function frame(): void {
  requestAnimationFrame(frame);
  const delta = Math.min(frameClock.getDelta(), 0.05);
  const elapsed = frameClock.elapsedTime;
  session.clock.update(delta);
  world.update(delta);

  const inputFrame = input.consume();
  const blocked = game.isBlockingInput();
  const moveFrame = blocked ? { ...inputFrame, moveX: 0, moveY: 0, jog: false } : inputFrame;
  if (!blocked) {
    orbit.rotate(inputFrame.lookX, inputFrame.lookY);
    orbit.zoom(inputFrame.zoom);
  }
  player.update(delta, moveFrame, orbit.forward, orbit.right);
  game.update(delta, elapsed, inputFrame, player, orbit);
  orbit.update(delta, player.position);

  renderer.render(scene, camera);
  if (!debug.ready) debug.ready = true;
}

frame();
