/**
 * Sonido de La Pared, todo sintetico: cortina de programa de los 80 (bajo, acordes y
 * bateria), tribuna hecha de ruido filtrado, resortes para cada parte del cuerpo y
 * chapuzon. El silencio se guarda en `mg:mute` (tecla M o el boton).
 */

const MUTE_KEY = "mg:mute";

let audioCtx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = localStorage.getItem(MUTE_KEY) === "1";

function ctx(): AudioContext | null {
  if (!audioCtx) {
    const cls = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!cls) return null;
    audioCtx = new cls();
    master = audioCtx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(audioCtx.destination);
  }
  if (audioCtx.state === "suspended") void audioCtx.resume().catch(() => {});
  return audioCtx;
}

export function isMuted(): boolean {
  return muted;
}

export function toggleMute(): boolean {
  muted = !muted;
  localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  if (master && audioCtx) master.gain.setTargetAtTime(muted ? 0 : 1, audioCtx.currentTime, 0.02);
  return muted;
}

function tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, at = 0, attack = 0.006): void {
  const c = ctx();
  if (!c || !master) return;
  const t = Math.max(c.currentTime, at > 100 ? at : c.currentTime + at);
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(vol, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur: number, vol: number, from: number, to: number, type: BiquadFilterType, at = 0, q = 1, attack = 0.002): void {
  const c = ctx();
  if (!c || !master) return;
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = Math.max(c.currentTime, at > 100 ? at : c.currentTime + at);
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

const PITCH = { left: 392, right: 494, lift: 587, open: 330, crouch: 247 } as const;

export class SoundEffects {
  /** Blip del 3 / 2 / 1 / YA, duplicado en todos los juegos del repo. */
  static playCountdownTick(): void {
    tone("sine", 750, 750, 0.05, 0.08);
  }
  /** Resorte: cada parte del cuerpo tiene su nota. */
  static part(p: keyof typeof PITCH): void {
    const f = PITCH[p];
    tone("triangle", f, f * 1.5, 0.09, 0.13);
    tone("sine", f * 2, f * 2.6, 0.06, 0.05, 0.03);
  }
  static ready(): void {
    tone("square", 988, 988, 0.05, 0.03);
    tone("square", 1319, 1319, 0.09, 0.03, 0.05);
  }
  /** La pared arranca: motor de utileria. */
  static rumble(dur: number): void {
    noise(Math.min(dur, 4), 0.1, 90, 260, "lowpass", 0, 1, dur * 0.7);
  }
  static twist(): void {
    tone("sawtooth", 220, 700, 0.18, 0.06);
    tone("sawtooth", 330, 180, 0.22, 0.06, 0.18);
  }
  static reveal(): void {
    noise(0.28, 0.2, 700, 4200, "bandpass");
    tone("triangle", 523, 1046, 0.22, 0.1);
  }
  static pass(margin: number): void {
    const n = margin > 0.55 ? [523, 659, 784, 1046] : margin > 0.15 ? [523, 659, 784] : [659, 622, 784];
    n.forEach((f, i) => tone("square", f, f, 0.12, 0.05, i * 0.06));
    noise(0.3, 0.12, 400, 1800, "bandpass");
    this.crowd(0.5 + margin * 0.6);
  }
  /** Tribuna: soplido de mucha gente, mas largo cuanto mas contenta. */
  static crowd(k: number): void {
    noise(0.5 + k * 0.9, 0.05 + k * 0.07, 700, 1300, "bandpass", 0, 0.8, 0.12);
    for (let i = 0; i < 5 * k + 2; i++) noise(0.025, 0.05, 1800 + Math.random() * 1400, 1200, "bandpass", 0.05 + Math.random() * 0.7 * k, 2);
  }
  static ooh(): void {
    for (const [f, d] of [[294, 0], [330, 0.02], [370, 0.05], [220, 0.03]]) tone("sawtooth", f * 1.12, f * 0.78, 0.75, 0.018, d, 0.12);
    noise(0.8, 0.08, 900, 450, "bandpass", 0, 1.5, 0.1);
  }
  static thump(): void {
    noise(0.16, 0.4, 500, 90, "lowpass");
    tone("sine", 160, 50, 0.24, 0.35);
    // Pito de payaso.
    tone("square", 520, 300, 0.16, 0.05, 0.08);
  }
  static splash(big: boolean): void {
    const k = big ? 1 : 0.45;
    noise(0.12, 0.45 * k, 3000, 700, "lowpass");
    noise(0.9, 0.32 * k, 1500, 350, "bandpass", 0.05, 0.6, 0.03);
    for (let i = 0; i < 6; i++) tone("sine", 500 + Math.random() * 700, 900 + Math.random() * 700, 0.07, 0.03 * k, 0.35 + i * 0.09);
  }
  /** El patito de goma. */
  static quack(vol = 1): void {
    tone("sawtooth", 620, 410, 0.09, 0.05 * vol);
    tone("square", 930, 560, 0.1, 0.025 * vol, 0.01);
    noise(0.2, 0.09 * vol, 1400, 600, "bandpass", 0.03);
  }
  static fanfare(good: boolean): void {
    const n = good ? [523, 523, 523, 698, 880, 784, 880, 1046] : [392, 370, 349, 262];
    const step = good ? [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.7, 0.8] : [0, 0.22, 0.44, 0.66];
    n.forEach((f, i) => {
      tone("sawtooth", f, f, i === n.length - 1 ? 0.6 : 0.15, 0.05, step[i]);
      tone("square", f / 2, f / 2, i === n.length - 1 ? 0.6 : 0.15, 0.035, step[i]);
    });
  }
}

/** Cortina: cuatro compases de tecno-pop bobo que se acelera con las paredes. */
const BASS = [36, 36, 43, 36, 41, 41, 48, 41, 38, 38, 45, 38, 43, 43, 47, 43];
const CHORDS = [[60, 64, 67], [65, 69, 72], [62, 65, 69], [67, 71, 74]];
const LEAD = [76, 0, 79, 0, 81, 79, 0, 76, 77, 0, 81, 0, 84, 81, 0, 77, 74, 0, 77, 0, 81, 77, 0, 74, 79, 0, 83, 0, 86, 83, 79, 0];
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

export class Music {
  private timer = 0;
  private next = 0;
  private step = 0;
  private bpm = 122;

  start(): void {
    const c = ctx();
    if (!c || this.timer) return;
    this.step = 0;
    this.bpm = 122;
    this.next = c.currentTime + 0.05;
    this.timer = window.setInterval(() => this.fill(), 60);
  }

  setWall(i: number): void {
    this.bpm = Math.min(172, 122 + i * 2.6);
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.timer = 0;
  }

  private fill(): void {
    const c = audioCtx;
    if (!c || c.state !== "running" || document.hidden) return;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.02;
    while (this.next < c.currentTime + 0.25) {
      const i = this.step % 32;
      const t = Math.max(this.next, 100.001);
      const at = this.next > 100 ? t : this.next - c.currentTime;
      const d = 60 / this.bpm / 2;
      if (i % 2 === 0) tone("sawtooth", hz(BASS[i / 2]), hz(BASS[i / 2]), d * 1.5, 0.045, at);
      else tone("square", hz(BASS[(i - 1) / 2] + 12), hz(BASS[(i - 1) / 2] + 12), d * 0.7, 0.014, at);
      if (i % 8 === 3 || i % 8 === 6) for (const n of CHORDS[Math.floor(i / 8)]) tone("square", hz(n), hz(n), d * 0.8, 0.011, at);
      if (LEAD[i] && Math.floor(this.step / 32) % 2 === 1) tone("triangle", hz(LEAD[i]), hz(LEAD[i]), d * 1.3, 0.035, at);
      if (i % 4 === 0) tone("sine", 140, 45, 0.12, 0.14, at);
      if (i % 8 === 4) noise(0.12, 0.09, 1800, 900, "highpass", at);
      if (i % 2 === 1) noise(0.03, 0.025, 8000, 6000, "highpass", at);
      this.next += d;
      this.step++;
    }
  }
}
