let audioCtx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function audio(): AudioContext | null {
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

interface Tone {
  from: number;
  to?: number;
  at?: number;
  length: number;
  gain: number;
  type?: OscillatorType;
  attack?: number;
}

function tone({ from, to, at = 0, length, gain, type = "sine", attack = 0.008 }: Tone): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

/** Soplo filtrado: alas, papel, pincel. */
function hiss(freqFrom: number, freqTo: number, length: number, gain: number, at = 0): void {
  const ctx = audio();
  if (!ctx) return;
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.9;
  band.frequency.setValueAtTime(freqFrom, t);
  band.frequency.exponentialRampToValueAtTime(freqTo, t + length);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + length * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(band).connect(g).connect(ctx.destination);
  src.start(t, Math.random() * 0.5);
  src.stop(t + length + 0.02);
}

/** Escala pentatonica: cada columna sube un escalon y vuelve a empezar por tramo. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];

/** Efectos sintetizados (Web Audio, sin archivos). */
export const SoundEffects = {
  /** Tic de la cuenta 3 / 2 / 1 / YA, el mismo en todos los juegos. */
  playCountdownTick(): void {
    tone({ from: 750, length: 0.05, gain: 0.08, attack: 0.01 });
  },
  playFlap(): void {
    hiss(900, 2300, 0.11, 0.16);
    tone({ from: 330, to: 560, length: 0.09, gain: 0.05, type: "triangle" });
  },
  /** `step`: que columna del tramo es. */
  playScore(step: number): void {
    const f = 523.25 * Math.pow(2, SCALE[step % SCALE.length] / 12);
    tone({ from: f, length: 0.22, gain: 0.09 });
    tone({ from: f * 4, length: 0.06, gain: 0.025 });
  },
  playFruit(): void {
    tone({ from: 660, to: 1180, length: 0.09, gain: 0.1, type: "triangle" });
    tone({ from: 1568, at: 0.07, length: 0.16, gain: 0.07 });
  },
  /** La pincelada que trae un paisaje nuevo. */
  playStage(): void {
    hiss(500, 2600, 0.9, 0.09);
    [523.25, 659.25, 784, 1046.5].forEach((f, i) => tone({ from: f, at: 0.15 + i * 0.09, length: 0.5, gain: 0.05, type: "triangle" }));
  },
  playHit(): void {
    hiss(1800, 260, 0.22, 0.34);
    tone({ from: 190, to: 52, length: 0.3, gain: 0.24, type: "triangle", attack: 0.004 });
    tone({ from: 880, to: 300, at: 0.14, length: 0.4, gain: 0.05 });
  },
  playThud(): void {
    tone({ from: 120, to: 48, length: 0.13, gain: 0.16, attack: 0.004 });
  },
  /** El sello de la medalla sobre el papel. */
  playStamp(): void {
    hiss(700, 200, 0.1, 0.3);
    tone({ from: 150, to: 60, length: 0.12, gain: 0.22, type: "triangle", attack: 0.003 });
  },
};
