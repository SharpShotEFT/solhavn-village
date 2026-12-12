/**
 * Procedural Web Audio for Solhavn: a soft waves-and-wind ambience, gull
 * chirps, UI chimes, one pitch per signal lantern, and fishing splashes.
 * Nothing is downloaded: every sound is an oscillator or filtered noise.
 *
 * Muted by default. The AudioContext is only created or resumed from a
 * user gesture, so browsers never block it.
 */

export type ChimeKind = 'ui' | 'pickup' | 'stamp' | 'discovery' | 'splash' | 'miss' | 'catch';

/** A pentatonic ladder so every chime sounds at home in the village. */
const LANTERN_TONES = [523.25, 659.25, 783.99];
const CHIME_NOTES: Record<ChimeKind, number[]> = {
  ui: [660],
  pickup: [784, 988],
  stamp: [523.25, 659.25, 783.99, 1046.5],
  discovery: [587.33, 880],
  splash: [],
  miss: [220],
  catch: [659.25, 880],
};

export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambient: { gain: GainNode; sources: AudioScheduledSourceNode[] } | null = null;
  private mutedState: boolean;
  private unlockedState = false;
  private gullTimer = 5;

  constructor(muted = true) {
    this.mutedState = muted;
  }

  get muted(): boolean {
    return this.mutedState;
  }

  /** Call from a pointerdown/keydown handler so audio may start later. */
  unlock(): void {
    this.unlockedState = true;
    if (!this.mutedState) this.activate();
  }

  setMuted(muted: boolean): void {
    this.mutedState = muted;
    if (muted) {
      this.stopAmbient();
      if (this.master && this.context) this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.08);
    } else if (this.unlockedState) {
      // A saved unmuted session must not start audio before any gesture.
      this.activate();
    }
  }

  private activate(): void {
    const context = this.ensureContext();
    if (!context || !this.master) return;
    this.master.gain.setTargetAtTime(0.9, context.currentTime, 0.1);
    void context.resume();
    this.startAmbient();
  }

  update(delta: number): void {
    if (this.mutedState || !this.context) return;
    this.gullTimer -= delta;
    if (this.gullTimer <= 0) {
      this.gull();
      this.gullTimer = 7 + Math.random() * 9;
    }
  }

  /** Tone for one of the three signal lanterns. */
  lanternTone(index: number): void {
    const frequency = LANTERN_TONES[index % LANTERN_TONES.length] ?? 523.25;
    this.tone(frequency, 0.55, 'sine', 0.16);
    this.tone(frequency * 2, 0.24, 'triangle', 0.05);
  }

  chime(kind: ChimeKind): void {
    const notes = CHIME_NOTES[kind];
    notes.forEach((note, index) => {
      window.setTimeout(() => this.tone(note, 0.4, 'triangle', 0.12), index * 90);
    });
  }

  gull(): void {
    if (this.mutedState) return;
    const context = this.context;
    if (!context || !this.master) return;
    for (let chirp = 0; chirp < 2; chirp += 1) {
      const start = context.currentTime + chirp * 0.22;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(1250 + Math.random() * 250, start);
      oscillator.frequency.exponentialRampToValueAtTime(680, start + 0.16);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.05, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
      oscillator.connect(gain).connect(this.master);
      oscillator.start(start);
      oscillator.stop(start + 0.24);
    }
  }

  splash(): void {
    if (this.mutedState) return;
    const context = this.context;
    if (!context || !this.master) return;
    const length = Math.floor(context.sampleRate * 0.35);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const decay = 1 - i / length;
      data[i] = (Math.random() * 2 - 1) * decay * decay * 0.7;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.8;
    const gain = context.createGain();
    gain.gain.value = 0.3;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
  }

  private tone(frequency: number, duration: number, type: OscillatorType, volume: number): void {
    const context = this.context;
    if (!context || !this.master || this.mutedState) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    const now = context.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.05);
  }

  private ensureContext(): AudioContext | null {
    if (!this.context) {
      try {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(this.context.destination);
      } catch {
        return null;
      }
    }
    return this.context;
  }

  private startAmbient(): void {
    const context = this.context;
    if (!context || !this.master || this.ambient) return;

    const gain = context.createGain();
    gain.gain.value = 0.0001;
    gain.gain.setTargetAtTime(1, context.currentTime, 1.2);
    gain.connect(this.master);

    const sources: AudioScheduledSourceNode[] = [];

    // Waves: looping filtered noise with a slow swell.
    const noise = context.createBufferSource();
    const length = Math.floor(context.sampleRate * 4);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.015 * white) / 1.015;
      data[i] = last * 3.2;
    }
    noise.buffer = buffer;
    noise.loop = true;
    const lowpass = context.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 520;
    const waveGain = context.createGain();
    waveGain.gain.value = 0.055;
    const swell = context.createOscillator();
    const swellGain = context.createGain();
    swell.frequency.value = 0.12;
    swellGain.gain.value = 0.03;
    swell.connect(swellGain).connect(waveGain.gain);
    noise.connect(lowpass).connect(waveGain).connect(gain);
    noise.start();
    swell.start();
    sources.push(noise, swell);

    // Wind pad: two quiet detuned sines.
    for (const [frequency, volume] of [
      [110, 0.012],
      [164.81, 0.008],
    ] as const) {
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      const padGain = context.createGain();
      padGain.gain.value = volume;
      const lfo = context.createOscillator();
      const lfoGain = context.createGain();
      lfo.frequency.value = 0.06 + frequency * 0.0002;
      lfoGain.gain.value = volume * 0.6;
      lfo.connect(lfoGain).connect(padGain.gain);
      oscillator.connect(padGain).connect(gain);
      oscillator.start();
      lfo.start();
      sources.push(oscillator, lfo);
    }

    this.ambient = { gain, sources };
  }

  private stopAmbient(): void {
    if (!this.ambient || !this.context) return;
    const { gain, sources } = this.ambient;
    gain.gain.setTargetAtTime(0.0001, this.context.currentTime, 0.2);
    window.setTimeout(() => {
      for (const source of sources) {
        try {
          source.stop();
        } catch {
          // Already stopped.
        }
      }
      gain.disconnect();
    }, 500);
    this.ambient = null;
  }
}
