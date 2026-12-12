/**
 * Simon-says logic for the lighthouse signal minigame. The 3D lanterns
 * only flash what this class says, so the sequence rules stay pure and
 * testable with an injected random source.
 */

export type SignalOutcome = 'correct' | 'wrong' | 'round-complete' | 'won' | 'ignored';
export type SignalPhase = 'idle' | 'showing' | 'input' | 'round-complete' | 'mistake' | 'won';

export interface SignalOptions {
  /** Sequence length per round. */
  rounds?: readonly number[];
  lanternCount?: number;
}

export class SignalGame {
  readonly rounds: readonly number[];
  readonly lanternCount: number;
  private readonly rng: () => number;
  private currentSequence: number[] = [];
  private roundIndex = 0;
  private cursor = 0;
  private state: SignalPhase = 'idle';

  constructor(rng: () => number = Math.random, options: SignalOptions = {}) {
    this.rng = rng;
    this.rounds = options.rounds ?? [3, 4, 5];
    this.lanternCount = options.lanternCount ?? 3;
  }

  get phase(): SignalPhase {
    return this.state;
  }

  get round(): number {
    return this.roundIndex;
  }

  get roundCount(): number {
    return this.rounds.length;
  }

  get sequence(): readonly number[] {
    return this.currentSequence;
  }

  get inputIndex(): number {
    return this.cursor;
  }

  /** Begin the game and return the first sequence to show. */
  start(): number[] {
    this.roundIndex = 0;
    this.state = 'showing';
    return this.buildSequence();
  }

  /** Show the current sequence again after a mistake; input starts over. */
  replay(): number[] {
    this.cursor = 0;
    this.state = 'showing';
    return this.currentSequence;
  }

  /** Move from a finished round to the next one; null once the game is won. */
  nextRound(): number[] | null {
    if (this.state !== 'round-complete') return null;
    this.roundIndex += 1;
    if (this.roundIndex >= this.rounds.length) {
      this.state = 'won';
      return null;
    }
    this.state = 'showing';
    return this.buildSequence();
  }

  /** The player has finished watching the sequence. */
  beginInput(): void {
    if (this.state !== 'showing') return;
    this.cursor = 0;
    this.state = 'input';
  }

  /** The player pressed a lantern. */
  press(lantern: number): SignalOutcome {
    if (this.state !== 'input') return 'ignored';
    if (lantern < 0 || lantern >= this.lanternCount) return 'ignored';
    if (this.currentSequence[this.cursor] !== lantern) {
      this.state = 'mistake';
      return 'wrong';
    }
    this.cursor += 1;
    if (this.cursor < this.currentSequence.length) return 'correct';
    if (this.roundIndex >= this.rounds.length - 1) {
      this.state = 'won';
      return 'won';
    }
    this.state = 'round-complete';
    return 'round-complete';
  }

  private buildSequence(): number[] {
    const length = this.rounds[this.roundIndex] ?? 3;
    const sequence: number[] = [];
    for (let i = 0; i < length; i += 1) {
      sequence.push(Math.min(this.lanternCount - 1, Math.floor(this.rng() * this.lanternCount)));
    }
    this.currentSequence = sequence;
    this.cursor = 0;
    return sequence;
  }
}
