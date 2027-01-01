/** Sonidos sintetizados (Web Audio). Nada se carga de afuera. */

/** Escala pentatonica mayor: la racha sube como una cajita de musica. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const BASE = 523.25;

interface Tone {
  type: OscillatorType;
  from: number;
  to?: number;
  volume: number;
  duration: number;
  delay?: number;
}

export class SoundEffects {
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;

  /** Cuenta regresiva (3 / 2 / 1 / YA): el mismo blip de todos los juegos. */
  playCountdownTick(): void {
    this.tone({ type: "sine", from: 750, volume: 0.08, duration: 0.05 });
  }

  bounce(): void {
    const pitch = 190 + Math.random() * 30;
    this.tone({ type: "sine", from: pitch, to: pitch * 1.9, volume: 0.16, duration: 0.13 });
    this.hiss(1800, 600, 0.035, 0.06);
  }

  pass(combo: number): void {
    const f = BASE * 2 ** (SCALE[Math.min(combo - 1, SCALE.length - 1)] / 12);
    this.tone({ type: "triangle", from: f, volume: 0.13, duration: 0.24 });
    this.tone({ type: "sine", from: f * 2, volume: 0.05, duration: 0.16 });
  }

  fire(): void {
    this.hiss(300, 2600, 0.16, 0.3);
    this.tone({ type: "triangle", from: 330, to: 880, volume: 0.1, duration: 0.25 });
  }

  shatter(): void {
    this.hiss(1500, 180, 0.26, 0.26);
    this.tone({ type: "triangle", from: 170, to: 45, volume: 0.32, duration: 0.22 });
    this.tone({ type: "square", from: 620, to: 210, volume: 0.03, duration: 0.09 });
  }

  levelUp(): void {
    [0, 4, 7, 12].forEach((semi, i) =>
      this.tone({ type: "triangle", from: BASE * 2 ** (semi / 12), volume: 0.1, duration: 0.22, delay: i * 0.07 }),
    );
  }

  /** Globo que se pincha y se desinfla. */
  death(): void {
    this.hiss(3200, 400, 0.3, 0.12);
    this.tone({ type: "sawtooth", from: 420, to: 70, volume: 0.1, duration: 0.5, delay: 0.04 });
  }

  private context(): AudioContext | null {
    if (!this.ctx && typeof AudioContext !== "undefined") this.ctx = new AudioContext();
    if (this.ctx?.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private tone({ type, from, to, volume, duration, delay = 0 }: Tone): void {
    const ctx = this.context();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, start + duration);
    osc.connect(envelope(ctx, start, volume, duration)).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration);
  }

  private hiss(from: number, to: number, volume: number, duration: number): void {
    const ctx = this.context();
    if (!ctx) return;
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const start = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + duration);
    source.connect(filter).connect(envelope(ctx, start, volume, duration)).connect(ctx.destination);
    source.start(start);
    source.stop(start + duration);
  }
}

function envelope(ctx: AudioContext, start: number, volume: number, duration: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.012, duration / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  return gain;
}
