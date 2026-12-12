/**
 * Versioned save data for Solhavn, kept in localStorage under
 * `solhavn.save.v1`. Storage is injected so tests can use a fake, and a
 * corrupt or half-written save never throws: it falls back to defaults.
 */

import { QUEST_DEFINITIONS, sanitizeQuestLog, type QuestLog } from './quests';

export const SAVE_KEY = 'solhavn.save.v1';
export const SAVE_VERSION = 1;
export const SAVE_MINUTES_PER_DAY = 24 * 60;

export interface SaveData {
  version: number;
  quests: QuestLog;
  stamps: string[];
  discoveries: string[];
  /** In-game clock, in minutes since midnight. */
  minutes: number;
  muted: boolean;
  /** Villager id the compass points at, or null for the active quest. */
  compassTarget: string | null;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface SanitizeOptions {
  questIds?: readonly string[];
  discoveryIds?: readonly string[];
}

export function createDefaultSave(minutes = 8 * 60): SaveData {
  return {
    version: SAVE_VERSION,
    quests: sanitizeQuestLog(null),
    stamps: [],
    discoveries: [],
    minutes,
    muted: true,
    compassTarget: null,
  };
}

function uniqueStrings(value: unknown, allowed?: readonly string[], limit = 32): string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string' || entry.length === 0 || entry.length > 64) continue;
    if (allowed && !allowed.includes(entry)) continue;
    if (!result.includes(entry)) result.push(entry);
    if (result.length >= limit) break;
  }
  return result;
}

/** Coerce anything (parsed JSON, a partial object) into a valid save. */
export function sanitizeSave(value: unknown, options: SanitizeOptions = {}): SaveData {
  const fallback = createDefaultSave();
  if (!value || typeof value !== 'object') return fallback;
  const record = value as Record<string, unknown>;

  const questIds = options.questIds ?? QUEST_DEFINITIONS.map((quest) => quest.id);
  const rawQuests = record.quests && typeof record.quests === 'object' ? (record.quests as Record<string, unknown>) : {};
  const filtered: Record<string, unknown> = {};
  for (const id of questIds) if (id in rawQuests) filtered[id] = rawQuests[id];
  const quests = sanitizeQuestLog(filtered);

  const minutesRaw = record.minutes;
  const minutes =
    typeof minutesRaw === 'number' && Number.isFinite(minutesRaw)
      ? ((Math.floor(minutesRaw) % SAVE_MINUTES_PER_DAY) + SAVE_MINUTES_PER_DAY) % SAVE_MINUTES_PER_DAY
      : fallback.minutes;

  const compassTarget =
    typeof record.compassTarget === 'string' && questIds.includes(record.compassTarget)
      ? record.compassTarget
      : null;

  // Stamps are derived from completed quests, so a tampered list cannot lie.
  const stamps = QUEST_DEFINITIONS.filter((quest) => quests[quest.id]?.status === 'complete').map((quest) => quest.id);

  return {
    version: SAVE_VERSION,
    quests,
    stamps,
    discoveries: uniqueStrings(record.discoveries, options.discoveryIds),
    minutes,
    muted: typeof record.muted === 'boolean' ? record.muted : true,
    compassTarget,
  };
}

/** Parse a raw localStorage string; corrupt JSON or wrong shapes give defaults. */
export function parseSave(text: string | null, options: SanitizeOptions = {}): SaveData {
  if (!text) return createDefaultSave();
  try {
    return sanitizeSave(JSON.parse(text), options);
  } catch {
    return createDefaultSave();
  }
}

export function serializeSave(save: SaveData): string {
  return JSON.stringify({ ...save, version: SAVE_VERSION, stamps: save.stamps.slice() });
}

/** Read a save, tolerating a missing or throwing storage. */
export function loadSave(storage: StorageLike | null | undefined, options: SanitizeOptions = {}): SaveData {
  if (!storage) return createDefaultSave();
  try {
    return parseSave(storage.getItem(SAVE_KEY), options);
  } catch {
    return createDefaultSave();
  }
}

/** Write a save; returns false when storage is missing or refuses the write. */
export function storeSave(storage: StorageLike | null | undefined, save: SaveData): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, serializeSave(save));
    return true;
  } catch {
    return false;
  }
}

export function clearSave(storage: StorageLike | null | undefined): void {
  if (!storage?.removeItem) return;
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    // A storage that refuses removal is not worth crashing the game over.
  }
}
