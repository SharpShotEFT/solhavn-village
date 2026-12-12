import { describe, expect, it } from 'vitest';
import { SignalGame } from '../src/core/signal';

/** A tiny scripted RNG so sequences are exactly predictable. */
function scripted(values: number[]): () => number {
  let index = 0;
  return () => values[index++ % values.length] ?? 0;
}

describe('SignalGame', () => {
  it('builds sequences of the configured lengths from the RNG', () => {
    const game = new SignalGame(scripted([0, 0.4, 0.9, 0.1]), { rounds: [3, 4], lanternCount: 3 });
    expect(game.start()).toEqual([0, 1, 2]);
    expect(game.phase).toBe('showing');
  });

  it('clamps a lantern index at the top of the range', () => {
    const game = new SignalGame(() => 1, { rounds: [2], lanternCount: 3 });
    expect(game.start()).toEqual([2, 2]);
  });

  it('accepts the sequence, then completes the round', () => {
    const game = new SignalGame(scripted([0, 0.4, 0.9]), { rounds: [3], lanternCount: 3 });
    const sequence = game.start();
    expect(game.press(sequence[0] ?? 0)).toBe('ignored');
    game.beginInput();
    expect(game.press(sequence[0] ?? 0)).toBe('correct');
    expect(game.press(sequence[1] ?? 0)).toBe('correct');
    expect(game.press(sequence[2] ?? 0)).toBe('won');
    expect(game.phase).toBe('won');
  });

  it('reports a wrong press and replays the same sequence', () => {
    const game = new SignalGame(scripted([0, 0.4, 0.9]), { rounds: [3, 3], lanternCount: 3 });
    const sequence = game.start();
    game.beginInput();
    const wrong = ((sequence[0] ?? 0) + 1) % 3;
    expect(game.press(wrong)).toBe('wrong');
    expect(game.phase).toBe('mistake');
    expect(game.press(sequence[0] ?? 0)).toBe('ignored');

    expect(game.replay()).toEqual(sequence as number[]);
    expect(game.phase).toBe('showing');
    game.beginInput();
    for (const lantern of sequence) game.press(lantern);
    expect(game.phase).toBe('round-complete');

    const next = game.nextRound();
    expect(next).toHaveLength(3);
    expect(game.round).toBe(1);
  });

  it('moves through every round to a win', () => {
    const game = new SignalGame(scripted([0, 0.4, 0.9]), { rounds: [3, 4, 5], lanternCount: 3 });
    let sequence = game.start();
    for (let round = 0; round < 3; round += 1) {
      game.beginInput();
      for (const lantern of sequence) game.press(lantern);
      if (round < 2) {
        sequence = game.nextRound() ?? [];
        expect(sequence).toHaveLength(4 + round);
      }
    }
    expect(game.phase).toBe('won');
    expect(game.nextRound()).toBeNull();
  });

  it('exposes the sequence and round bookkeeping', () => {
    const game = new SignalGame(() => 0, { rounds: [2, 3], lanternCount: 3 });
    expect(game.roundCount).toBe(2);
    expect(game.sequence).toEqual([]);
    expect(game.start()).toEqual([0, 0]);
    expect(game.sequence).toEqual([0, 0]);
    expect(game.round).toBe(0);
    game.beginInput();
    expect(game.inputIndex).toBe(0);
    game.press(0);
    expect(game.inputIndex).toBe(1);
  });

  it('ignores presses outside the input phase or lantern range', () => {
    const game = new SignalGame(() => 0, { rounds: [2], lanternCount: 3 });
    expect(game.press(0)).toBe('ignored');
    game.beginInput();
    expect(game.phase).toBe('idle');
    game.start();
    game.beginInput();
    expect(game.phase).toBe('input');
    expect(game.press(3)).toBe('ignored');
    expect(game.press(-1)).toBe('ignored');
    expect(game.inputIndex).toBe(0);
  });

  it('replays the same sequence and resets the cursor', () => {
    const game = new SignalGame(() => 0, { rounds: [3], lanternCount: 3 });
    const sequence = game.start();
    game.beginInput();
    game.press(0);
    expect(game.inputIndex).toBe(1);
    expect(game.replay()).toEqual(sequence);
    expect(game.phase).toBe('showing');
    expect(game.inputIndex).toBe(0);
  });
});
