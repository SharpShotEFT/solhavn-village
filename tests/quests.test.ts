import { describe, expect, it } from 'vitest';
import {
  QUEST_DEFINITIONS,
  activeQuest,
  activeQuestIds,
  addQuestProgress,
  allQuestsComplete,
  createQuestLog,
  findQuest,
  forceCompleteQuest,
  isQuestComplete,
  questProgress,
  questRatio,
  questStatus,
  sanitizeQuestLog,
  stampCount,
  startQuest,
  statusRank,
  turnInQuest,
} from '../src/core/quests';

describe('quest log', () => {
  it('starts with every quest available and no stamps', () => {
    const log = createQuestLog();
    expect(QUEST_DEFINITIONS).toHaveLength(5);
    for (const quest of QUEST_DEFINITIONS) expect(questStatus(log, quest.id)).toBe('available');
    expect(stampCount(log)).toBe(0);
    expect(activeQuest(log)).toBeNull();
  });

  it('walks a quest from available to complete', () => {
    let log = createQuestLog();
    log = startQuest(log, 'ingrid');
    expect(questStatus(log, 'ingrid')).toBe('active');
    expect(activeQuest(log)?.id).toBe('ingrid');

    log = addQuestProgress(log, 'ingrid');
    log = addQuestProgress(log, 'ingrid');
    expect(questRatio(log, 'ingrid')).toBeCloseTo(2 / 3, 6);
    expect(questStatus(log, 'ingrid')).toBe('active');

    log = addQuestProgress(log, 'ingrid');
    expect(questStatus(log, 'ingrid')).toBe('readyToTurnIn');
    expect(stampCount(log)).toBe(0);

    log = turnInQuest(log, 'ingrid');
    expect(questStatus(log, 'ingrid')).toBe('complete');
    expect(stampCount(log)).toBe(1);
    expect(questRatio(log, 'ingrid')).toBe(1);
  });

  it('ignores progress for a quest that has not started and clamps at the target', () => {
    let log = createQuestLog();
    log = addQuestProgress(log, 'sigrid');
    expect(questStatus(log, 'sigrid')).toBe('available');

    log = startQuest(log, 'sigrid');
    for (let i = 0; i < 10; i += 1) log = addQuestProgress(log, 'sigrid');
    expect(log.sigrid?.progress).toBe(3);
    expect(questStatus(log, 'sigrid')).toBe('readyToTurnIn');
  });

  it('only turns in a ready quest', () => {
    let log = createQuestLog();
    log = turnInQuest(log, 'liv');
    expect(questStatus(log, 'liv')).toBe('available');
    log = startQuest(log, 'liv');
    log = turnInQuest(log, 'liv');
    expect(questStatus(log, 'liv')).toBe('active');
  });

  it('does not restart a finished quest', () => {
    let log = createQuestLog();
    log = forceCompleteQuest(log, 'odd');
    log = startQuest(log, 'odd');
    expect(questStatus(log, 'odd')).toBe('complete');
  });

  it('tracks several active quests and all-complete', () => {
    let log = createQuestLog();
    log = startQuest(log, 'ingrid');
    log = startQuest(log, 'bjorn');
    expect(activeQuestIds(log)).toEqual(['ingrid', 'bjorn']);
    for (const quest of QUEST_DEFINITIONS) log = forceCompleteQuest(log, quest.id);
    expect(allQuestsComplete(log)).toBe(true);
    expect(stampCount(log)).toBe(5);
  });
});

describe('quest helpers', () => {
  it('looks up definitions by id', () => {
    expect(findQuest('odd')?.villagerName).toBe('Odd');
    expect(findQuest('nobody')).toBeUndefined();
  });

  it('treats an unknown quest as locked with no progress', () => {
    const log = createQuestLog();
    expect(questProgress(log, 'nobody')).toEqual({ status: 'locked', progress: 0 });
    expect(questStatus(log, 'nobody')).toBe('locked');
    expect(questRatio(log, 'nobody')).toBe(0);
  });

  it('orders statuses from locked to complete', () => {
    expect(statusRank('locked')).toBeLessThan(statusRank('available'));
    expect(statusRank('available')).toBeLessThan(statusRank('active'));
    expect(statusRank('active')).toBeLessThan(statusRank('readyToTurnIn'));
    expect(statusRank('readyToTurnIn')).toBeLessThan(statusRank('complete'));
  });

  it('ignores zero or negative progress', () => {
    let log = startQuest(createQuestLog(), 'ingrid');
    log = addQuestProgress(log, 'ingrid', 0);
    expect(log.ingrid?.progress).toBe(0);
    log = addQuestProgress(log, 'ingrid', -5);
    expect(log.ingrid?.progress).toBe(0);
    expect(questStatus(log, 'ingrid')).toBe('active');
  });

  it('ignores unknown ids for force-complete and start', () => {
    const log = createQuestLog();
    expect(forceCompleteQuest(log, 'nobody')).toBe(log);
    expect(startQuest(log, 'nobody')).toBe(log);
    expect(isQuestComplete(log, 'nobody')).toBe(false);
  });
});

describe('sanitizeQuestLog', () => {
  it('fills missing entries and drops unknown quests', () => {
    const log = sanitizeQuestLog({ ingrid: { status: 'complete', progress: 1 }, ghost: { status: 'active', progress: 2 } });
    expect(questStatus(log, 'ingrid')).toBe('complete');
    expect(log.ingrid?.progress).toBe(3);
    expect('ghost' in log).toBe(false);
    expect(questStatus(log, 'liv')).toBe('available');
  });

  it('survives garbage values', () => {
    const log = sanitizeQuestLog({ sigrid: { status: 'exploded', progress: Number.NaN }, odd: 42 });
    expect(questStatus(log, 'sigrid')).toBe('available');
    expect(log.sigrid?.progress).toBe(0);
    expect(questStatus(log, 'odd')).toBe('available');
    expect(sanitizeQuestLog('nonsense')).toEqual(createQuestLog());
  });
});
