let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let noise: AudioBuffer | null = null;

/** Contexto listo para sonar, con una salida comun comprimida; null si no hay Web Audio. */
function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (!ctx) {
    if (!window.AudioContext) return null;
    ctx = new AudioContext();
    out = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    out.connect(limiter);
    limiter.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return { ctx, out: out! };
}

interface Tone {
  type: OscillatorType;
  from: number;
  to?: number;
  gain: number;
  time: number;
  delay?: number;
  /** Corte del pasabajos (Hz): con eso la sierra suena a sintetizador y no a chicharra. */
  cutoff?: number;
}

function tone({ type, from, to, gain, time, delay = 0, cutoff }: Tone): void {
  const a = audio();
  if (!a) return;
  const now = a.ctx.currentTime + delay;
  const osc = a.ctx.createOscillator();
  const amp = a.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, now);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, now + time);
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.linearRampToValueAtTime(gain, now + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + time);
  if (cutoff) {
    const filter = a.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, now);
    filter.frequency.exponentialRampToValueAtTime(cutoff * 0.3, now + time);
    osc.connect(filter).connect(amp);
  } else osc.connect(amp);
  amp.connect(a.out);
  osc.start(now);
  osc.stop(now + time + 0.02);
}

/** Soplido: ruido por un pasabanda que barre de `from` a `to`. */
function whoosh(from: number, to: number, gain: number, time: number): void {
  const a = audio();
  if (!a) return;
  if (!noise) {
    noise = a.ctx.createBuffer(1, a.ctx.sampleRate, a.ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const now = a.ctx.currentTime;
  const source = a.ctx.createBufferSource();
  const filter = a.ctx.createBiquadFilter();
  const amp = a.ctx.createGain();
  source.buffer = noise;
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(from, now);
  filter.frequency.exponentialRampToValueAtTime(to, now + time);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + time);
  source.connect(filter).connect(amp).connect(a.out);
  source.start(now);
  source.stop(now + time);
}

const semitones = (root: number, n: number): number => root * 2 ** (n / 12);

/** Sonidos sintetizados. Pasar discos toca, nota a nota, el arpegio de la zona. */
export const SoundEffects = {
  /** Cuenta 3 / 2 / 1 / YA: el mismo blip de todos los juegos. */
  countdownTick(): void {
    tone({ type: "sine", from: 750, gain: 0.08, time: 0.06 });
  },

  jump(): void {
    whoosh(500, 2600, 0.12, 0.2);
    tone({ type: "triangle", from: 260, to: 620, gain: 0.07, time: 0.16 });
  },

  gate(root: number, notes: readonly number[], step: number): void {
    const freq = semitones(root, notes[step % notes.length]);
    tone({ type: "sawtooth", from: freq * 2, gain: 0.05, time: 0.24, cutoff: 2600 });
    tone({ type: "sine", from: freq * 2, gain: 0.035, time: 0.3, delay: 0.11 });
    if (step % 4 === 0) tone({ type: "sawtooth", from: root / 2, gain: 0.08, time: 0.34, cutoff: 700 });
  },

  orb(root: number): void {
    [12, 19, 24].forEach((n, i) => tone({ type: "triangle", from: semitones(root, n) * 2, gain: 0.07, time: 0.22, delay: i * 0.05 }));
  },

  eye(root: number): void {
    whoosh(900, 5000, 0.1, 0.25);
    [0, 7, 12].forEach((n) => tone({ type: "triangle", from: semitones(root, n) * 2, gain: 0.05, time: 0.4 }));
  },

  zone(root: number): void {
    whoosh(300, 3200, 0.12, 0.7);
    [0, 7, 12, 16].forEach((n) => tone({ type: "sawtooth", from: semitones(root, n), gain: 0.035, time: 1.1, cutoff: 1800 }));
  },

  crash(): void {
    whoosh(2400, 120, 0.5, 0.5);
    tone({ type: "square", from: 180, to: 38, gain: 0.18, time: 0.5, cutoff: 900 });
  },
};
