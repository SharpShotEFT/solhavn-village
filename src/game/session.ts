/**
 * The living game state: quest log, stamps, discoveries, mute, the
 * in-game clock and the compass target, mirrored to localStorage under
 * `solhavn.save.v1` whenever something changes.
 */

import { GameClock } from '../core/clock';
import {
  addQuestProgress,
  createQuestLog,
  forceCompleteQuest,
  stampCount,
  startQuest,
  turnInQuest,
  type QuestLog,
} from '../core/quests';
import {
  clearSave,
  createDefaultSave,
  loadSave,
  storeSave,
  type SaveData,
  type StorageLike,
} from '../core/save';
import { DISCOVERIES, VILLAGER_SPOTS } from '../world/layout';

export type SessionEvent =
  | { type: 'quest'; id: string }
  | { type: 'discovery'; id: string }
  | { type: 'mute'; muted: boolean }
  | { type: 'compass'; target: string | null }
  | { type: 'reset' };

type Listener = (event: SessionEvent) => void;

const DISCOVERY_IDS = DISCOVERIES.map((discovery) => discovery.id);
const VILLAGER_IDS = VILLAGER_SPOTS.map((villager) => villager.id);

export class GameSession {
  quests: QuestLog = createQuestLog();
  discoveries = new Set<string>();
  muted = true;
  compassTarget: string | null = null;
  readonly clock = new GameClock();
  private readonly storage: StorageLike | null;
  private readonly listeners = new Set<Listener>();
  private lastSavedBucket = -1;

  constructor(storage: StorageLike | null = null) {
    this.storage = storage;
    this.load();
  }

  get stamps(): number {
    return stampCount(this.quests);
  }

  get stampTotal(): number {
    return VILLAGER_IDS.length;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  startQuest(id: string): boolean {
    const next = startQuest(this.quests, id);
    if (next === this.quests) return false;
    this.quests = next;
    this.emit({ type: 'quest', id });
    this.save();
    return true;
  }

  progressQuest(id: string, amount = 1): boolean {
    const next = addQuestProgress(this.quests, id, amount);
    if (next === this.quests) return false;
    this.quests = next;
    this.emit({ type: 'quest', id });
    this.save();
    return true;
  }

  turnInQuest(id: string): boolean {
    const next = turnInQuest(this.quests, id);
    if (next === this.quests) return false;
    this.quests = next;
    this.emit({ type: 'quest', id });
    this.save();
    return true;
  }

  completeQuest(id: string): void {
    this.quests = forceCompleteQuest(this.quests, id);
    this.emit({ type: 'quest', id });
    this.save();
  }

  discover(id: string): boolean {
    if (this.discoveries.has(id) || !DISCOVERY_IDS.includes(id)) return false;
    this.discoveries.add(id);
    this.emit({ type: 'discovery', id });
    this.save();
    return true;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.emit({ type: 'mute', muted });
    this.save();
  }

  setCompassTarget(target: string | null): void {
    this.compassTarget = target && VILLAGER_IDS.includes(target) ? target : null;
    this.emit({ type: 'compass', target: this.compassTarget });
    this.save();
  }

  /** Save the clock every ten in-game minutes and on demand. */
  tick(): void {
    const bucket = Math.floor(this.clock.totalMinutes / 10);
    if (bucket !== this.lastSavedBucket) {
      this.lastSavedBucket = bucket;
      this.save();
    }
  }

  reset(): void {
    clearSave(this.storage);
    this.quests = createQuestLog();
    this.discoveries.clear();
    this.compassTarget = null;
    this.clock.set(8 * 60);
    this.lastSavedBucket = -1;
    this.emit({ type: 'reset' });
    this.save();
  }

  toSaveData(): SaveData {
    return {
      ...createDefaultSave(),
      quests: this.quests,
      stamps: VILLAGER_SPOTS.filter((villager) => this.quests[villager.id]?.status === 'complete').map(
        (villager) => villager.id,
      ),
      discoveries: [...this.discoveries],
      minutes: this.clock.totalMinutes,
      muted: this.muted,
      compassTarget: this.compassTarget,
    };
  }

  save(): boolean {
    return storeSave(this.storage, this.toSaveData());
  }

  private load(): void {
    const data = loadSave(this.storage, { discoveryIds: DISCOVERY_IDS, questIds: VILLAGER_IDS });
    this.quests = data.quests;
    this.discoveries = new Set(data.discoveries);
    this.muted = data.muted;
    this.compassTarget = data.compassTarget;
    this.clock.set(data.minutes);
    this.lastSavedBucket = Math.floor(data.minutes / 10);
  }

  private emit(event: SessionEvent): void {
    for (const listener of this.listeners) listener(event);
  }
}
