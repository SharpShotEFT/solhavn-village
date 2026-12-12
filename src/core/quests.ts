/**
 * Quest state machine, kept free of Three.js and the DOM so it can be
 * unit tested. Every villager owns one quest; finishing it earns that
 * villager's stamp.
 *
 *   locked -> available -> active -> readyToTurnIn -> complete
 *
 * `locked` is unused for now (every quest is available from the start)
 * but keeps the shape ready for prerequisites later.
 */

export type QuestStatus = 'locked' | 'available' | 'active' | 'readyToTurnIn' | 'complete';

export type QuestKind = 'gather' | 'signal' | 'fishing' | 'salvage' | 'garden';

export interface QuestDefinition {
  /** Same id as the villager who gives it. */
  id: string;
  villagerId: string;
  villagerName: string;
  title: string;
  /** What the compass shows while the quest is active. */
  objective: string;
  /** What the compass shows once every step is done. */
  turnInObjective: string;
  kind: QuestKind;
  /** How many steps (pickups, fish, rounds…) the quest needs. */
  target: number;
}

export const QUEST_DEFINITIONS: readonly QuestDefinition[] = [
  {
    id: 'ingrid',
    villagerId: 'ingrid',
    villagerName: 'Ingrid',
    title: 'Cloudberry crumble',
    objective: 'Gather wild cloudberries on the hillside',
    turnInObjective: 'Bring the cloudberries back to Ingrid',
    kind: 'gather',
    target: 3,
  },
  {
    id: 'odd',
    villagerId: 'odd',
    villagerName: 'Odd',
    title: 'Signal practice',
    objective: 'Repeat the harbour signal at the cliff lanterns',
    turnInObjective: 'Tell Odd the signal is learned',
    kind: 'signal',
    target: 3,
  },
  {
    id: 'sigrid',
    villagerId: 'sigrid',
    villagerName: 'Sigrid',
    title: 'Three good fish',
    objective: 'Catch three fish from the pier',
    turnInObjective: 'Show Sigrid your catch',
    kind: 'fishing',
    target: 3,
  },
  {
    id: 'bjorn',
    villagerId: 'bjorn',
    villagerName: 'Bjorn',
    title: 'Drifting timber',
    objective: 'Salvage timber along the shoreline',
    turnInObjective: 'Return the timber to Bjorn',
    kind: 'salvage',
    target: 3,
  },
  {
    id: 'liv',
    villagerId: 'liv',
    villagerName: 'Liv',
    title: 'A blooming meadow',
    objective: 'Water the flower beds around the meadow',
    turnInObjective: 'Show Liv the blooming garden',
    kind: 'garden',
    target: 3,
  },
];

export interface QuestProgress {
  status: QuestStatus;
  progress: number;
}

export type QuestLog = Readonly<Record<string, QuestProgress>>;

const STATUS_ORDER: readonly QuestStatus[] = ['locked', 'available', 'active', 'readyToTurnIn', 'complete'];

export function statusRank(status: QuestStatus): number {
  return STATUS_ORDER.indexOf(status);
}

export function findQuest(id: string): QuestDefinition | undefined {
  return QUEST_DEFINITIONS.find((quest) => quest.id === id);
}

export function createQuestLog(): QuestLog {
  const log: Record<string, QuestProgress> = {};
  for (const quest of QUEST_DEFINITIONS) log[quest.id] = { status: 'available', progress: 0 };
  return log;
}

export function questProgress(log: QuestLog, id: string): QuestProgress {
  return log[id] ?? { status: 'locked', progress: 0 };
}

export function questStatus(log: QuestLog, id: string): QuestStatus {
  return questProgress(log, id).status;
}

/** Begin an available quest. Nothing happens for any other status. */
export function startQuest(log: QuestLog, id: string): QuestLog {
  const quest = findQuest(id);
  const current = questProgress(log, id);
  if (!quest || current.status !== 'available') return log;
  return { ...log, [id]: { status: 'active', progress: 0 } };
}

/**
 * Count one finished step. Clamps at the target and moves an active quest
 * to `readyToTurnIn` once it is reached.
 */
export function addQuestProgress(log: QuestLog, id: string, amount = 1): QuestLog {
  const quest = findQuest(id);
  const current = questProgress(log, id);
  if (!quest || current.status !== 'active') return log;
  const progress = Math.min(quest.target, current.progress + Math.max(0, amount));
  return {
    ...log,
    [id]: { status: progress >= quest.target ? 'readyToTurnIn' : 'active', progress },
  };
}

/** Complete a quest that is ready, earning the stamp. */
export function turnInQuest(log: QuestLog, id: string): QuestLog {
  const current = questProgress(log, id);
  if (current.status !== 'readyToTurnIn') return log;
  return { ...log, [id]: { status: 'complete', progress: current.progress } };
}

/** Complete a quest regardless of progress; used by debug hooks and tests. */
export function forceCompleteQuest(log: QuestLog, id: string): QuestLog {
  const quest = findQuest(id);
  if (!quest || !log[id]) return log;
  return { ...log, [id]: { status: 'complete', progress: quest.target } };
}

export function isQuestComplete(log: QuestLog, id: string): boolean {
  return questStatus(log, id) === 'complete';
}

export function stampCount(log: QuestLog): number {
  return QUEST_DEFINITIONS.filter((quest) => isQuestComplete(log, quest.id)).length;
}

export function allQuestsComplete(log: QuestLog): boolean {
  return stampCount(log) === QUEST_DEFINITIONS.length;
}

export function activeQuestIds(log: QuestLog): string[] {
  return QUEST_DEFINITIONS.filter((quest) => {
    const status = questStatus(log, quest.id);
    return status === 'active' || status === 'readyToTurnIn';
  }).map((quest) => quest.id);
}

/** The first active or ready quest, in definition order. */
export function activeQuest(log: QuestLog): QuestDefinition | null {
  const id = activeQuestIds(log)[0];
  return id ? findQuest(id) ?? null : null;
}

/** A linear quest meter for the HUD, 0..1. */
export function questRatio(log: QuestLog, id: string): number {
  const quest = findQuest(id);
  if (!quest) return 0;
  return Math.min(1, questProgress(log, id).progress / quest.target);
}

/** Sanitize a quest log loaded from storage against the current definitions. */
export function sanitizeQuestLog(value: unknown): QuestLog {
  const log = createQuestLog();
  if (!value || typeof value !== 'object') return log;
  const record = value as Record<string, unknown>;
  const result: Record<string, QuestProgress> = {};
  for (const quest of QUEST_DEFINITIONS) {
    const entry = record[quest.id];
    if (!entry || typeof entry !== 'object') {
      result[quest.id] = log[quest.id] ?? { status: 'available', progress: 0 };
      continue;
    }
    const { status, progress } = entry as { status?: unknown; progress?: unknown };
    const validStatus =
      typeof status === 'string' && STATUS_ORDER.includes(status as QuestStatus)
        ? (status as QuestStatus)
        : 'available';
    const numeric = typeof progress === 'number' && Number.isFinite(progress) ? Math.floor(progress) : 0;
    const clamped = Math.min(quest.target, Math.max(0, numeric));
    result[quest.id] =
      validStatus === 'readyToTurnIn' || validStatus === 'complete'
        ? { status: validStatus, progress: quest.target }
        : { status: validStatus, progress: clamped };
  }
  return result;
}
