let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let wind: GainNode | null = null;

function audio(): AudioContext | null {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

interface Tone {
  type?: OscillatorType;
  from: number;
  to?: number;
  at?: number;
  time: number;
  gain: number;
}

function tone({ type = "sine", from, to, at = 0, time, gain }: Tone): void {
  const c = audio();
  if (!c || !master) return;
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + time + 0.02);
}

let noiseBuffer: AudioBuffer | null = null;
function noise(c: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  noiseBuffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = noiseBuffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

function hiss(time: number, gain: number, freq: number, to: number): void {
  const c = audio();
  if (!c || !master) return;
  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(to, t + time);
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random());
  src.stop(t + time);
}

/** Pentatonica: los saltos son el compas, asi que cada pisada toca la nota que sigue. */
const SCALE = [0, 2, 4, 7, 9];
const MELODY = [0, 2, 4, 2, 3, 5, 4, 2, 1, 3, 5, 3, 4, 2, 1, 0];
const ROOTS = [262, 233, 196, 220, 294];

function degree(root: number, n: number): number {
  return root * Math.pow(2, (SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12);
}

/** Efectos sintetizados (Web Audio), sin archivos. */
export const SoundEffects = {
  /** Blip de la cuenta regresiva, el mismo de todos los juegos. */
  playCountdownTick(): void {
    tone({ from: 750, time: 0.05, gain: 0.08 });
  },

  /** `step` = cuantas islas van; `mood` = momento del dia, cambia la tonalidad. */
  playHop(step: number, mood: number): void {
    const f = degree(ROOTS[mood % ROOTS.length], MELODY[step % MELODY.length]);
    tone({ type: "triangle", from: f, time: 0.24, gain: 0.1 });
    tone({ from: f * 2, time: 0.1, gain: 0.035 });
    tone({ from: 150, to: 70, time: 0.09, gain: 0.11 });
  },

  playSpring(): void {
    tone({ from: 190, to: 760, time: 0.32, gain: 0.13 });
    tone({ type: "triangle", from: 285, to: 1140, at: 0.03, time: 0.3, gain: 0.05 });
  },

  playCrumble(): void {
    hiss(0.34, 0.22, 900, 180);
    tone({ type: "square", from: 110, to: 55, time: 0.13, gain: 0.05 });
  },

  /** Suben de nota mientras se agarran seguidas. */
  playGem(streak: number): void {
    const f = degree(784, Math.min(streak, 9));
    tone({ from: f, time: 0.2, gain: 0.08 });
    tone({ from: f * 1.5, at: 0.05, time: 0.26, gain: 0.06 });
  },

  playFall(thorn: boolean): void {
    if (thorn) tone({ type: "sawtooth", from: 900, to: 160, time: 0.16, gain: 0.1 });
    tone({ from: 620, to: 90, at: thorn ? 0.12 : 0, time: 0.75, gain: 0.14 });
    hiss(0.9, 0.09, 1400, 220);
  },

  /** Viento de fondo: 0 lo apaga. */
  setWind(level: number): void {
    if (level === 0 && !wind) return;
    const c = audio();
    if (!c || !master) return;
    if (!wind) {
      const src = c.createBufferSource();
      src.buffer = noise(c);
      src.loop = true;
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 520;
      wind = c.createGain();
      wind.gain.value = 0;
      src.connect(f).connect(wind).connect(master);
      src.start();
    }
    wind.gain.setTargetAtTime(level * 0.05, c.currentTime, 0.4);
  },
};
