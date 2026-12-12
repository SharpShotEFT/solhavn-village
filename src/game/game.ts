/**
 * Gameplay orchestration: villagers, quest props, dialogue, quests and
 * minigames, the HUD/modals, compass and persistence. `main.ts` builds
 * the world and the loop; this class owns everything that happens in it.
 */

import * as THREE from 'three';
import type { AudioEngine } from '../audio/audio';
import {
  QUEST_DEFINITIONS,
  activeQuest,
  findQuest,
  questProgress,
  questStatus,
  type QuestDefinition,
} from '../core/quests';
import { VillagersSystem } from '../characters/villagers';
import { DISCOVERIES, FISHING_SPOT, SIGNAL_LANTERNS, VILLAGER_SPOTS, WIND_CHIMES } from '../world/layout';
import { QuestObjectsSystem, type QuestObject } from '../world/questObjects';
import type { World } from '../world/world';
import { DialogueUI } from '../ui/dialogue';
import { Hud, type CompassData } from '../ui/hud';
import { JournalModal } from '../ui/journal';
import { MapModal, type MapData } from '../ui/map';
import { PauseMenu } from '../ui/menu';
import type { OrbitCamera } from './camera';
import type { InputFrame } from './input';
import { InteractionSystem, type NearestTarget } from './interaction';
import { FishingMinigame, SignalMinigame } from './minigames';
import type { Player } from './player';
import type { GameSession } from './session';

const TALK_RADIUS = 2.6;
const PICKUP_RADIUS = 2.4;

const FLAVOR: Record<string, readonly string[]> = {
  ingrid: [
    'The bakery smells of cardamom and warm butter. Mind the cloudberry stains.',
    'I bake for the whole harbour, but the berries must be picked by hand.',
    'If the fog rolls in, follow the smell of cinnamon home.',
  ],
  odd: [
    'Three lanterns and a long night: that is the keeper\u2019s life.',
    'The lighthouse blinks to the boats. The lanterns answer back.',
    'I once kept the light burning through a storm that lasted a week.',
  ],
  sigrid: [
    'The fjord gives generously if you are patient with the line.',
    'I have named three of the boats and none of the fish.',
    'Listen for the splash. That is where the good ones are.',
  ],
  bjorn: [
    'Every plank in this yard has a story. Most of them are about rain.',
    'A boat is just a good argument with the water.',
    'If you find drifting timber, bring it back. The sea borrows too freely.',
  ],
  liv: [
    'The meadow blooms twice a year if you ask it nicely.',
    'Wind chimes are a garden\u2019s way of humming.',
    'Mind the bees. They are small but they keep a strict schedule.',
  ],
};

const DISCOVERY_VERBS: Record<string, string> = {
  puffin: 'Watch the puffin',
  'lighthouse-bench': 'Sit on the bench',
  'rune-stone': 'Touch the rune stone',
  'old-anchor': 'Inspect the old anchor',
};

export class Game {
  readonly villagers: VillagersSystem;
  readonly questObjects: QuestObjectsSystem;
  readonly interaction = new InteractionSystem();
  readonly hud: Hud;
  readonly dialogue: DialogueUI;
  readonly map: MapModal;
  readonly journal: JournalModal;
  readonly menu: PauseMenu;
  readonly signal: SignalMinigame;
  readonly fishing: FishingMinigame;

  private talkingId: string | null = null;
  private nearest: NearestTarget | null = null;
  private flavorIndex: Record<string, number> = {};
  private compassTimer = 0;

  constructor(
    scene: THREE.Scene,
    world: World,
    private readonly player: Player,
    private readonly session: GameSession,
    private readonly audio: AudioEngine,
  ) {
    this.villagers = new VillagersSystem();
    scene.add(this.villagers.group);
    // The player holds the same obstacle array, so villagers block walking too.
    world.obstacles.push(...this.villagers.obstacles);

    this.questObjects = new QuestObjectsSystem();
    scene.add(this.questObjects.group);

    this.hud = new Hud({
      onMap: () => this.toggleMap(),
      onJournal: () => this.toggleJournal(),
      onSound: () => this.toggleSound(),
      onPause: () => this.togglePause(),
    });
    this.dialogue = new DialogueUI();
    this.map = new MapModal((id) => this.selectCompass(id));
    this.journal = new JournalModal();
    this.menu = new PauseMenu({
      onResume: () => this.menu.close(),
      onReset: () => this.resetProgress(),
      onSound: () => this.toggleSound(),
    });

    const callbacks = {
      onSignalWin: () => {
        this.session.progressQuest('odd', 3);
        this.hud.toast('The signal is learned. Talk to Odd.', 'quest');
      },
      onFishCaught: () => {
        if (this.session.progressQuest('sigrid', 1)) {
          const progress = questProgress(this.session.quests, 'sigrid');
          this.hud.toast(`Fish landed: ${progress.progress}/3`, 'quest');
        }
      },
      onFishingDone: () => {
        this.hud.toast('Three good fish. Sigrid will be pleased.', 'quest');
      },
      onClose: () => {
        this.clearPrompt();
        this.hud.setHintHidden(false);
      },
    };
    this.signal = new SignalMinigame(world.lighthouse, audio, callbacks);
    this.fishing = new FishingMinigame(world.water, audio, callbacks);

    this.registerTargets();
    this.session.subscribe(() => this.applyState());
    this.applyState();
    this.hud.setClock(this.session.clock.format());
    this.hud.setSoundMuted(this.session.muted);
    this.audio.setMuted(this.session.muted);
  }

  /** True while a dialogue, modal or minigame should hold the player still. */
  isBlockingInput(): boolean {
    return (
      this.dialogue.isOpen ||
      this.map.isOpen ||
      this.journal.isOpen ||
      this.menu.isOpen ||
      this.signal.active ||
      this.fishing.active
    );
  }

  update(delta: number, elapsed: number, frame: InputFrame, player: Player, orbit: OrbitCamera): void {
    this.villagers.update(delta, elapsed, player.position, this.talkingId);
    this.questObjects.update(delta, elapsed);
    this.audio.update(delta);
    this.signal.update(delta);
    this.fishing.update(delta);

    if (this.talkingId) {
      const spot = VILLAGER_SPOTS.find((villager) => villager.id === this.talkingId);
      if (spot) player.lookAtPoint(spot.x, spot.z, delta);
    }

    if (!this.isBlockingInput()) {
      this.nearest = this.interaction.nearest(player.position.x, player.position.z);
      this.hud.setPrompt(this.nearest ? this.nearest.target.label : null);
    } else {
      this.nearest = null;
      this.hud.setPrompt(null);
    }

    if (frame.digits.length && this.signal.active) {
      for (const digit of frame.digits) this.signal.press(digit - 1);
    }
    if (frame.interact) {
      if (this.fishing.active) this.fishing.strike();
      else if (!this.isBlockingInput()) this.nearest?.target.activate();
    }
    if (frame.strike && this.fishing.active) this.fishing.strike();

    if (frame.map) this.toggleMap();
    if (frame.journal) this.toggleJournal();
    if (frame.pause) this.togglePause();

    if (player.speed > 0.2) this.hud.fadeHint();

    this.compassTimer -= delta;
    if (this.compassTimer <= 0) {
      this.compassTimer = 0.15;
      this.hud.setCompass(this.compassData(player, orbit));
    }
    this.hud.setClock(this.session.clock.format());
    this.session.tick();
  }

  // -- Dialogue and quests -------------------------------------------------

  talkTo(id: string): void {
    const villager = this.villagers.byId(id);
    const spot = VILLAGER_SPOTS.find((entry) => entry.id === id);
    const quest = findQuest(id);
    if (!villager || !spot || !quest) return;
    this.closeOverlays();
    this.endTalking();
    this.talkingId = id;
    villager.setTalking(true);
    if (this.session.compassTarget === id) this.session.setCompassTarget(null);

    const progress = questProgress(this.session.quests, id);
    if (progress.status === 'available') {
      this.dialogue.open({
        speaker: spot.name,
        role: `${spot.role} · ${spot.landmark}`,
        text: `${this.flavor(id)} ${this.introLine(id)}`,
        choices: [
          {
            label: `Help with: ${quest.title}`,
            tone: 'primary',
            onSelect: () => {
              this.session.startQuest(id);
              this.audio.chime('ui');
              this.hud.toast(`Quest started: ${quest.title}`, 'quest');
              this.dialogue.close();
              this.endTalking();
              this.afterQuestStart(quest);
            },
          },
          { label: 'Just saying hello', onSelect: () => this.showFlavor(id) },
        ],
      });
      return;
    }
    if (progress.status === 'active') {
      const choices: { label: string; tone?: 'primary' | 'ghost'; onSelect: () => void }[] = [];
      if (quest.kind === 'signal') {
        choices.push({
          label: 'Practice the signal',
          onSelect: () => {
            this.dialogue.close();
            this.endTalking();
            this.startSignal();
          },
        });
      }
      if (quest.kind === 'fishing') {
        choices.push({
          label: 'Fish from the pier',
          onSelect: () => {
            this.dialogue.close();
            this.endTalking();
            this.startFishing();
          },
        });
      }
      choices.push({ label: 'On my way', onSelect: () => this.closeDialogue() });
      this.dialogue.open({
        speaker: spot.name,
        role: `${spot.role} · ${spot.landmark}`,
        text: `${quest.objective}. You have ${progress.progress} of ${quest.target} so far.`,
        choices,
      });
      return;
    }
    if (progress.status === 'readyToTurnIn') {
      this.dialogue.open({
        speaker: spot.name,
        role: `${spot.role} · ${spot.landmark}`,
        text: this.turnInLine(id),
        choices: [
          {
            label: `Hand over: ${quest.title}`,
            tone: 'primary',
            onSelect: () => {
              this.session.turnInQuest(id);
              this.audio.chime('stamp');
              this.hud.toast(`Stamp earned: ${spot.name}`, 'stamp');
              this.showThanks(id);
            },
          },
          { label: 'In a moment', onSelect: () => this.closeDialogue() },
        ],
      });
      return;
    }
    this.dialogue.open({
      speaker: spot.name,
      role: `${spot.role} · ${spot.landmark}`,
      text: this.flavor(id),
      choices: [
        { label: 'Ask about the village', onSelect: () => this.showFlavor(id) },
        { label: 'See you later', onSelect: () => this.closeDialogue() },
      ],
    });
  }

  private afterQuestStart(quest: QuestDefinition): void {
    if (quest.kind === 'signal') this.startSignal();
    else if (quest.kind === 'fishing') this.startFishing();
    else this.hud.toast(quest.objective, 'quest');
  }

  private showFlavor(id: string): void {
    const spot = VILLAGER_SPOTS.find((entry) => entry.id === id);
    if (!spot) return;
    this.dialogue.open({
      speaker: spot.name,
      role: `${spot.role} · ${spot.landmark}`,
      text: this.flavor(id),
      choices: [{ label: 'Lovely. See you later', onSelect: () => this.closeDialogue() }],
    });
  }

  private showThanks(id: string): void {
    const spot = VILLAGER_SPOTS.find((entry) => entry.id === id);
    if (!spot) return;
    this.dialogue.open({
      speaker: spot.name,
      role: `${spot.role} · ${spot.landmark}`,
      text: this.thanksLine(id),
      choices: [{ label: 'Glad to help', onSelect: () => this.closeDialogue() }],
    });
  }

  private closeDialogue(): void {
    this.dialogue.close();
    this.endTalking();
  }

  private endTalking(): void {
    if (this.talkingId) this.villagers.byId(this.talkingId)?.setTalking(false);
    this.talkingId = null;
  }

  private flavor(id: string): string {
    const lines = FLAVOR[id] ?? ['A lovely day in Solhavn.'];
    const index = this.flavorIndex[id] ?? 0;
    this.flavorIndex[id] = index + 1;
    return lines[index % lines.length] ?? lines[0] ?? '';
  }

  private introLine(id: string): string {
    const quest = findQuest(id);
    return quest ? `Could you help me with something? I call it ${quest.title}.` : '';
  }

  private turnInLine(id: string): string {
    switch (id) {
      case 'ingrid':
        return 'Cloudberries! Enough for a crumble and then some. You have my stamp.';
      case 'odd':
        return 'You repeated the whole signal. The light is in good hands.';
      case 'sigrid':
        return 'Three good fish. The fjord likes you.';
      case 'bjorn':
        return 'That timber will patch two hulls. Thank you kindly.';
      case 'liv':
        return 'The whole meadow is blooming. Listen to the chimes!';
      default:
        return 'Thank you for your help.';
    }
  }

  private thanksLine(id: string): string {
    switch (id) {
      case 'ingrid':
        return 'Come by the bakery later. The first slice is yours.';
      case 'odd':
        return 'The lanterns will burn a little warmer tonight.';
      case 'sigrid':
        return 'I will save you the best spot on the pier.';
      case 'bjorn':
        return 'If you ever want a boat, I owe you a good one.';
      case 'liv':
        return 'The garden will remember you in every flower.';
      default:
        return 'Thank you.';
    }
  }

  // -- Interaction targets -------------------------------------------------

  private registerTargets(): void {
    for (const villager of VILLAGER_SPOTS) {
      this.interaction.add({
        id: `talk-${villager.id}`,
        kind: 'villager',
        label: `Talk to ${villager.name}`,
        x: villager.x,
        z: villager.z,
        radius: TALK_RADIUS,
        available: () => true,
        activate: () => this.talkTo(villager.id),
      });
    }

    for (const object of this.questObjects.objects) {
      this.interaction.add({
        id: object.id,
        kind: object.kind === 'flowerbed' ? 'flowerbed' : 'pickup',
        label:
          object.kind === 'cloudberry'
            ? 'Gather cloudberries'
            : object.kind === 'timber'
              ? 'Salvage the drifting timber'
              : 'Water the flower bed',
        x: object.x,
        z: object.z,
        radius: PICKUP_RADIUS,
        available: () => {
          if (questStatus(this.session.quests, object.quest) !== 'active') return false;
          return object.kind === 'flowerbed' ? !object.bloomed : !object.collected;
        },
        activate: () => this.collect(object),
      });
    }

    this.interaction.add({
      id: 'fishing-spot',
      kind: 'fishing',
      label: 'Fish from the pier',
      x: FISHING_SPOT.x,
      z: FISHING_SPOT.z,
      radius: 2.8,
      available: () => questStatus(this.session.quests, 'sigrid') === 'active',
      activate: () => this.startFishing(),
    });

    const lanternMid = SIGNAL_LANTERNS[1] ?? { x: 0, z: 0 };
    this.interaction.add({
      id: 'signal-lanterns',
      kind: 'signal',
      label: 'Practice the signal',
      x: lanternMid.x,
      z: lanternMid.z,
      radius: 3.2,
      available: () => questStatus(this.session.quests, 'odd') === 'active',
      activate: () => this.startSignal(),
    });

    WIND_CHIMES.forEach((spot, index) => {
      this.interaction.add({
        id: `wind-chime-${index}`,
        kind: 'chime',
        label: 'Ring the wind chimes',
        x: spot.x,
        z: spot.z,
        radius: 2.4,
        available: () => true,
        activate: () => {
          this.audio.chime('ui');
          this.hud.toast('The chimes hum in the sea breeze.', 'info');
        },
      });
    });

    for (const discovery of DISCOVERIES) {
      this.interaction.add({
        id: `discovery-${discovery.id}`,
        kind: 'discovery',
        label: DISCOVERY_VERBS[discovery.id] ?? 'Look closer',
        x: discovery.x,
        z: discovery.z,
        radius: 2.6,
        available: () => !this.session.discoveries.has(discovery.id),
        activate: () => {
          if (!this.session.discover(discovery.id)) return;
          this.audio.chime('discovery');
          this.hud.toast(`Discovery: ${discovery.name}`, 'discovery');
          this.journal.update(this.session.quests, this.session.discoveries);
        },
      });
    }
  }

  private collect(object: QuestObject): void {
    if (object.kind === 'flowerbed') object.bloom();
    else object.collect();
    this.audio.chime('pickup');
    this.session.progressQuest(object.quest, 1);
    const quest = findQuest(object.quest);
    const progress = questProgress(this.session.quests, object.quest);
    if (quest) {
      this.hud.toast(`${quest.title}: ${progress.progress}/${quest.target}`, 'quest');
      if (progress.status === 'readyToTurnIn') this.hud.toast(`Return to ${quest.villagerName}`, 'quest');
    }
  }

  // -- Minigames -----------------------------------------------------------

  startSignal(): void {
    this.closeAll();
    this.hud.setHintHidden(true);
    this.signal.start();
  }

  startFishing(): void {
    this.closeAll();
    this.hud.setHintHidden(true);
    const remaining = Math.max(1, 3 - questProgress(this.session.quests, 'sigrid').progress);
    this.fishing.start(remaining);
  }

  startMinigame(id: string): void {
    if (id === 'odd' || id === 'signal') {
      this.startSignal();
      return;
    }
    if (id === 'sigrid' || id === 'fishing') {
      this.startFishing();
      return;
    }
    if (questStatus(this.session.quests, id) === 'available') this.session.startQuest(id);
    this.talkTo(id);
  }

  // -- Modals --------------------------------------------------------------

  openMap(): void {
    this.closeAll();
    this.map.show(this.mapData());
  }

  openJournal(): void {
    this.closeAll();
    this.journal.show(this.session.quests, this.session.discoveries);
  }

  openMenu(): void {
    this.closeAll();
    this.menu.show(this.session.muted);
  }

  toggleMap(): void {
    if (this.map.isOpen) this.map.close();
    else if (!this.dialogue.isOpen && !this.signal.active && !this.fishing.active) this.openMap();
  }

  toggleJournal(): void {
    if (this.journal.isOpen) this.journal.close();
    else if (!this.dialogue.isOpen && !this.signal.active && !this.fishing.active) this.openJournal();
  }

  togglePause(): void {
    if (this.isBlockingInput()) {
      this.closeAll();
      return;
    }
    this.openMenu();
  }

  closeAll(): void {
    this.closeOverlays();
    if (this.dialogue.isOpen) this.closeDialogue();
  }

  private closeOverlays(): void {
    this.map.close();
    this.journal.close();
    this.menu.close();
    this.signal.close(false);
    this.fishing.close(false);
  }

  setTime(minutes: number): void {
    this.session.clock.set(minutes);
    this.hud.setClock(this.session.clock.format());
    this.session.save();
  }

  // -- Compass and HUD state ----------------------------------------------

  private compassData(player: Player, orbit: OrbitCamera): CompassData | null {
    const target = this.compassTarget(player);
    if (!target) return null;
    const dx = target.x - player.position.x;
    const dz = target.z - player.position.z;
    const distance = Math.hypot(dx, dz);
    const nx = distance > 1e-4 ? dx / distance : 0;
    const nz = distance > 1e-4 ? dz / distance : 1;
    const forward = orbit.forward;
    const right = orbit.right;
    const bearing = Math.atan2(nx * right.x + nz * right.z, nx * forward.x + nz * forward.z);
    return { title: target.title, objective: target.objective, distance, bearing, ratio: target.ratio };
  }

  private compassTarget(player: Player): { x: number; z: number; title: string; objective: string; ratio: number } | null {
    const manual = this.session.compassTarget;
    if (manual) {
      const spot = VILLAGER_SPOTS.find((villager) => villager.id === manual);
      if (spot) {
        const progress = questProgress(this.session.quests, manual);
        const definition = findQuest(manual);
        return {
          x: spot.x,
          z: spot.z,
          title: spot.name,
          objective: `${spot.role} · ${spot.landmark}`,
          ratio: definition ? progress.progress / definition.target : 0,
        };
      }
    }
    const quest = activeQuest(this.session.quests);
    if (!quest) return null;
    const progress = questProgress(this.session.quests, quest.id);
    const ratio = progress.progress / quest.target;
    if (progress.status === 'readyToTurnIn') {
      const spot = VILLAGER_SPOTS.find((villager) => villager.id === quest.id);
      if (!spot) return null;
      return { x: spot.x, z: spot.z, title: quest.title, objective: quest.turnInObjective, ratio: 1 };
    }
    if (quest.kind === 'gather' || quest.kind === 'salvage' || quest.kind === 'garden') {
      const remaining = this.questObjects.remaining(quest.id);
      if (remaining.length) {
        let best = remaining[0];
        let bestDistance = Number.POSITIVE_INFINITY;
        for (const object of remaining) {
          const distance = Math.hypot(object.x - player.position.x, object.z - player.position.z);
          if (distance < bestDistance) {
            bestDistance = distance;
            best = object;
          }
        }
        if (best) {
          return {
            x: best.x,
            z: best.z,
            title: quest.title,
            objective: `${quest.objective} (${progress.progress}/${quest.target})`,
            ratio,
          };
        }
      }
    }
    if (quest.kind === 'signal') {
      const lantern = SIGNAL_LANTERNS[1] ?? { x: 0, z: 0 };
      return { x: lantern.x, z: lantern.z, title: quest.title, objective: quest.objective, ratio };
    }
    if (quest.kind === 'fishing') {
      return { x: FISHING_SPOT.x, z: FISHING_SPOT.z, title: quest.title, objective: quest.objective, ratio };
    }
    return null;
  }

  private mapData(): MapData {
    return {
      playerX: this.player.position.x,
      playerZ: this.player.position.z,
      playerYaw: this.player.yaw,
      villagers: VILLAGER_SPOTS.map((villager) => ({
        id: villager.id,
        name: villager.name,
        role: villager.role,
        stamped: questStatus(this.session.quests, villager.id) === 'complete',
      })),
      selected: this.session.compassTarget,
    };
  }

  private selectCompass(id: string): void {
    this.session.setCompassTarget(id);
    this.map.update(this.mapData());
    const spot = VILLAGER_SPOTS.find((villager) => villager.id === id);
    this.hud.toast(`Compass set: ${spot?.name ?? id}`, 'info');
    this.audio.chime('ui');
  }

  private toggleSound(): void {
    this.session.setMuted(!this.session.muted);
    this.audio.setMuted(this.session.muted);
    this.hud.setSoundMuted(this.session.muted);
    this.menu.setMuted(this.session.muted);
  }

  private resetProgress(): void {
    this.session.reset();
    this.questObjects.reset();
    this.applyState();
    this.menu.close();
    this.hud.toast('Progress reset. A fresh morning in Solhavn.', 'info');
  }

  private applyState(): void {
    for (const quest of QUEST_DEFINITIONS) {
      this.questObjects.setQuestActive(quest.id, questStatus(this.session.quests, quest.id) === 'active');
    }
    this.hud.setJournalCount(this.session.stamps, this.session.stampTotal);
    this.hud.setSoundMuted(this.session.muted);
    if (this.journal.isOpen) this.journal.update(this.session.quests, this.session.discoveries);
    if (this.map.isOpen) this.map.update(this.mapData());
  }

  private clearPrompt(): void {
    this.nearest = null;
    this.hud.setPrompt(null);
  }
}
