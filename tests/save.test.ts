import { describe, expect, it } from 'vitest';
import { createQuestLog, startQuest, addQuestProgress, turnInQuest } from '../src/core/quests';
import {
  SAVE_KEY,
  clearSave,
  createDefaultSave,
  loadSave,
  parseSave,
  sanitizeSave,
  serializeSave,
  storeSave,
  type StorageLike,
} from '../src/core/save';

class MemoryStorage implements StorageLike {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
}

function completedIngridSave() {
  let quests = createQuestLog();
  quests = startQuest(quests, 'ingrid');
  quests = addQuestProgress(quests, 'ingrid', 3);
  quests = turnInQuest(quests, 'ingrid');
  return { ...createDefaultSave(600), quests, stamps: ['ingrid'], discoveries: ['puffin'], muted: false };
}

describe('save', () => {
  it('round-trips a save through JSON', () => {
    const save = completedIngridSave();
    const parsed = parseSave(serializeSave(save));
    expect(parsed.quests.ingrid?.status).toBe('complete');
    expect(parsed.stamps).toEqual(['ingrid']);
    expect(parsed.discoveries).toEqual(['puffin']);
    expect(parsed.minutes).toBe(600);
    expect(parsed.muted).toBe(false);
  });

  it('stores and loads under the versioned key', () => {
    const storage = new MemoryStorage();
    const save = completedIngridSave();
    expect(storeSave(storage, save)).toBe(true);
    expect(storage.items.has(SAVE_KEY)).toBe(true);
    expect(loadSave(storage).quests.ingrid?.status).toBe('complete');
    clearSave(storage);
    expect(storage.items.has(SAVE_KEY)).toBe(false);
    expect(loadSave(storage).quests.ingrid?.status).toBe('available');
  });

  it('tolerates corrupt data', () => {
    for (const raw of ['{not json', '', 'null', '[]', '"hello"', '{"quests": "nope", "minutes": "noon"}']) {
      const save = parseSave(raw);
      expect(save.version).toBe(1);
      expect(save.muted).toBe(true);
      expect(save.minutes).toBe(480);
      expect(Object.keys(save.quests)).toHaveLength(5);
    }
  });

  it('clamps and filters loaded values', () => {
    const save = sanitizeSave({
      quests: { odd: { status: 'complete', progress: 99 }, ghost: { status: 'active', progress: 1 } },
      discoveries: ['puffin', 'puffin', 'rune-stone', 42],
      minutes: -10,
      muted: 'yes',
      compassTarget: 'ghost',
    });
    expect(save.quests.odd?.status).toBe('complete');
    expect('ghost' in save.quests).toBe(false);
    expect(save.discoveries).toEqual(['puffin', 'rune-stone']);
    expect(save.minutes).toBe(1430);
    expect(save.muted).toBe(true);
    expect(save.compassTarget).toBeNull();
  });

  it('restricts discoveries to the allowed ids when given', () => {
    const save = sanitizeSave({ discoveries: ['puffin', 'not-a-discovery'] }, { discoveryIds: ['puffin'] });
    expect(save.discoveries).toEqual(['puffin']);
  });

  it('derives stamps from completed quests instead of trusting the file', () => {
    const save = sanitizeSave({ stamps: ['liv', 'ingrid'], quests: { ingrid: { status: 'complete', progress: 3 } } });
    expect(save.stamps).toEqual(['ingrid']);
  });

  it('survives a storage that throws', () => {
    const throwing: StorageLike = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {
        throw new Error('denied');
      },
    };
    expect(loadSave(throwing).minutes).toBe(480);
    expect(storeSave(throwing, createDefaultSave())).toBe(false);
    expect(loadSave(null).version).toBe(1);
    expect(storeSave(undefined, createDefaultSave())).toBe(false);
  });

  it('always stamps the current version, whatever was stored', () => {
    expect(sanitizeSave({ version: 99 }).version).toBe(1);
    expect(parseSave(JSON.stringify({ version: 0, minutes: 90 })).version).toBe(1);
    expect(JSON.parse(serializeSave({ ...createDefaultSave(), version: 42 })).version).toBe(1);
  });

  it('keeps a known compass target and drops an unknown one', () => {
    expect(sanitizeSave({ compassTarget: 'odd' }).compassTarget).toBe('odd');
    expect(sanitizeSave({ compassTarget: 'ghost' }).compassTarget).toBeNull();
    expect(sanitizeSave({ compassTarget: 7 }).compassTarget).toBeNull();
  });

  it('drops malformed discovery entries', () => {
    const save = sanitizeSave({ discoveries: ['puffin', '', 'x'.repeat(65), null, { id: 'rune-stone' }, 'rune-stone'] });
    expect(save.discoveries).toEqual(['puffin', 'rune-stone']);
  });

  it('honours injected quest and discovery id lists', () => {
    const save = sanitizeSave(
      { quests: { ingrid: { status: 'active', progress: 1 }, odd: { status: 'complete', progress: 3 } }, discoveries: ['puffin', 'rune-stone'] },
      { questIds: ['ingrid'], discoveryIds: ['rune-stone'] },
    );
    expect(save.quests.ingrid?.status).toBe('active');
    expect(save.stamps).toEqual([]);
    expect(save.discoveries).toEqual(['rune-stone']);
  });
});
