/** Sonidos del parlantito de la PC: onda cuadrada y, para la mina, ruido. */

let audioCtx: AudioContext | null = null;

function context(): AudioContext | null {
  audioCtx ??= typeof AudioContext === "undefined" ? null : new AudioContext();
  if (audioCtx?.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

interface Beep {
  type?: OscillatorType;
  freq: number;
  /** Frecuencia al final, si desliza. */
  to?: number;
  at?: number;
  length: number;
  volume: number;
}

function beep({ type = "square", freq, to, at = 0, length, volume }: Beep): void {
  const ctx = context();
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length);
}

export class SoundEffects {
  /** 3 / 2 / 1 / YA: el mismo blip de todos los juegos. */
  static playCountdownTick(): void {
    beep({ type: "sine", freq: 750, length: 0.05, volume: 0.08 });
  }

  /** Cuantas mas casillas se abren de un saque, mas grave y largo. */
  static playOpen(cells: number): void {
    if (cells <= 1) beep({ freq: 620, length: 0.035, volume: 0.03 });
    else beep({ freq: 420, to: 840, length: 0.06 + Math.min(cells, 60) * 0.002, volume: 0.035 });
  }

  static playFlag(placed: boolean): void {
    beep({ freq: placed ? 980 : 520, length: 0.04, volume: 0.035 });
  }

  static playBoom(): void {
    beep({ freq: 150, to: 36, length: 0.55, volume: 0.14 });
    const ctx = context();
    if (!ctx) return;
    const length = 0.7;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = 0.3;
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start();
  }

  static playWin(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      beep({ freq, at: i * 0.09, length: i === 3 ? 0.35 : 0.1, volume: 0.05 });
    });
  }
}
