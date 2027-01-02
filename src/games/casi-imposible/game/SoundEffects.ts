let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function audio(): AudioContext | null {
  if (!ctx) {
    const Cls = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Cls) return null;
    ctx = new Cls();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0): void {
  const c = audio();
  if (!c || !master) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Golpe de ruido filtrado: el "clac" de madera laqueada. */
function knock(freq: number, dur: number, vol: number): void {
  const c = audio();
  if (!c || !master) return;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = freq;
  f.Q.value = 1.4;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start();
}

/** Todo sintetizado y con timbre de juguete: madera, vidrio y campanita. */
export class SoundEffects {
  static unlock(): void {
    audio();
  }

  static playCountdownTick(): void {
    tone("sine", 750, 750, 0.05, 0.08);
  }

  static death(): void {
    knock(900, 0.16, 0.7);
    tone("triangle", 260, 70, 0.2, 0.22);
  }

  /** La nota sube con cada moneda del nivel. */
  static coin(n: number): void {
    const f = 880 * 2 ** ([0, 4, 7, 12, 16][Math.min(n, 4)] / 12);
    tone("sine", f, f, 0.22, 0.12);
    tone("sine", f * 2.76, f * 2.76, 0.1, 0.035);
  }

  static save(): void {
    tone("sine", 392, 392, 0.14, 0.08);
    tone("sine", 587, 587, 0.2, 0.08, 0.07);
  }

  static clear(): void {
    [523, 659, 784, 1047].forEach((f, i) => tone("triangle", f, f, 0.26, 0.11, i * 0.075));
    knock(420, 0.12, 0.3);
  }

  static finale(): void {
    [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => tone("triangle", f, f, 0.5, 0.1, i * 0.11));
  }
}
