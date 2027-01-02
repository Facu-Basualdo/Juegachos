/**
 * Sonido de Buscaoro, todo sintetico: banjo (cuerda pulsada Karplus-Strong), cadena,
 * pico, polvora y monedas. `Music` es una vuelta corta de banjo que se acelera con
 * cada capa. El silencio se guarda en `mg:mute` (tecla M o el boton del HUD).
 */

const MUTE_KEY = "mg:mute";

let audioCtx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = localStorage.getItem(MUTE_KEY) === "1";
const pluckCache = new Map<number, AudioBuffer>();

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

function tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, at = 0): void {
  const c = ctx();
  if (!c || !master) return;
  const t = c.currentTime + Math.max(0, at);
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur: number, vol: number, from: number, to: number, type: BiquadFilterType, at = 0, q = 1): void {
  const c = ctx();
  if (!c || !master) return;
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + Math.max(0, at);
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

/** Cuerda pulsada: ruido corto en una linea de retardo con promedio (banjo). */
function pluckBuffer(c: AudioContext, midi: number): AudioBuffer {
  const hit = pluckCache.get(midi);
  if (hit) return hit;
  const freq = 440 * 2 ** ((midi - 69) / 12);
  const sr = c.sampleRate;
  const n = Math.max(2, Math.round(sr / freq));
  const len = Math.floor(sr * 0.7);
  const buf = c.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  const line = new Float32Array(n);
  let seed = midi * 7919;
  for (let i = 0; i < n; i++) {
    seed = (seed * 16807) % 2147483647;
    line[i] = (seed / 2147483647) * 2 - 1;
  }
  let p = 0;
  for (let i = 0; i < len; i++) {
    const next = (p + 1) % n;
    line[p] = (line[p] * 0.52 + line[next] * 0.48) * 0.9925;
    d[i] = line[p] * Math.min(1, (len - i) / 2000);
    p = next;
  }
  pluckCache.set(midi, buf);
  return buf;
}

function pluck(midi: number, vol: number, when: number): void {
  const c = ctx();
  if (!c || !master) return;
  const src = c.createBufferSource();
  src.buffer = pluckBuffer(c, midi);
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(g).connect(master);
  src.start(Math.max(c.currentTime, when));
}

export class SoundEffects {
  /** Blip del 3 / 2 / 1 / YA, duplicado en todos los juegos del repo. */
  static playCountdownTick(): void {
    tone("sine", 750, 750, 0.05, 0.08);
  }
  static launch(): void {
    noise(0.22, 0.12, 900, 3200, "bandpass", 0, 2);
    for (let i = 0; i < 4; i++) tone("square", 1500 + i * 90, 1200, 0.018, 0.012, i * 0.045);
  }
  /** Un diente de la manivela: mas grave cuanto mas pesa lo que sube. */
  static ratchet(weight: number): void {
    tone("square", 520 - weight * 330, 300 - weight * 180, 0.03, 0.022);
    noise(0.03, 0.03 + weight * 0.03, 2600 - weight * 1500, 900, "bandpass", 0, 3);
  }
  static hitGold(big: boolean): void {
    noise(0.08, 0.2, 1800, 500, "bandpass");
    [0, 4, 7].forEach((s, i) => tone("triangle", 660 * 2 ** (s / 12), 660 * 2 ** (s / 12), 0.22, 0.07, i * 0.05));
    if (big) tone("sine", 110, 55, 0.35, 0.25);
  }
  static hitRock(big: boolean): void {
    noise(0.12, 0.3, 700, 180, "lowpass");
    tone("triangle", big ? 95 : 150, big ? 45 : 80, 0.2, 0.22);
  }
  static hitGem(): void {
    [0, 7, 12, 19].forEach((s, i) => tone("sine", 1175 * 2 ** (s / 12), 1175 * 2 ** (s / 12), 0.3, 0.05, i * 0.04));
  }
  static hitMole(): void {
    tone("sawtooth", 700, 1300, 0.09, 0.06);
    tone("sawtooth", 1200, 520, 0.16, 0.05, 0.09);
  }
  static miss(): void {
    noise(0.1, 0.14, 420, 160, "lowpass");
    tone("triangle", 190, 120, 0.12, 0.08);
  }
  static release(): void {
    tone("triangle", 420, 140, 0.2, 0.08);
    noise(0.14, 0.12, 500, 150, "lowpass", 0.12);
  }
  static coins(value: number): void {
    const n = Math.min(7, 1 + Math.floor(value / 90));
    for (let i = 0; i < n; i++) {
      tone("square", 1319, 1319, 0.05, 0.028, i * 0.065);
      tone("square", 1760 + i * 40, 1760 + i * 40, 0.16, 0.03, i * 0.065 + 0.04);
    }
  }
  static junk(): void {
    tone("sawtooth", 233, 220, 0.16, 0.05);
    tone("sawtooth", 196, 165, 0.3, 0.05, 0.17);
  }
  static streak(level: number): void {
    const base = 523 * 2 ** (Math.min(level, 6) / 6);
    tone("triangle", base, base * 1.5, 0.16, 0.06);
  }
  static streakLost(): void {
    tone("triangle", 500, 180, 0.28, 0.06);
  }
  static boom(): void {
    noise(0.9, 0.7, 900, 60, "lowpass");
    tone("sine", 120, 32, 0.6, 0.45);
    noise(0.25, 0.25, 5000, 800, "highpass");
  }
  static bats(): void {
    for (let i = 0; i < 9; i++) tone("square", 2600 + (i % 3) * 500, 1700, 0.03, 0.018, i * 0.06);
  }
  static descend(): void {
    noise(1.1, 0.22, 200, 420, "lowpass");
    for (let i = 0; i < 9; i++) noise(0.05, 0.12, 1500, 500, "bandpass", i * 0.11, 3);
  }
  static clockTick(): void {
    tone("sine", 1250, 1250, 0.03, 0.05);
  }
  static timeUp(): void {
    tone("triangle", 880, 880, 0.5, 0.12);
    tone("triangle", 660, 660, 0.6, 0.1, 0.02);
    noise(0.05, 0.2, 4000, 2000, "bandpass");
  }
  static thud(i: number): void {
    tone("triangle", 150 + (i % 5) * 28, 70, 0.09, 0.1);
  }
  static fanfare(good: boolean): void {
    const c = ctx();
    if (!c) return;
    const notes = good ? [67, 71, 74, 79, 74, 79, 83] : [67, 66, 65, 62];
    notes.forEach((m, i) => pluck(m, 0.35, c.currentTime + i * (good ? 0.09 : 0.2)));
  }
}

/**
 * Vuelta de banjo en sol. Se programa con un cuarto de segundo de anticipacion contra
 * el reloj del audio, asi no depende de los cuadros del juego.
 */
const ROLL: number[][] = [
  [55, 67, 62, 74, 59, 67, 62, 74],
  [55, 67, 62, 76, 59, 67, 62, 74],
  [60, 67, 64, 76, 60, 67, 64, 72],
  [62, 69, 66, 74, 57, 66, 62, 69],
];

export class Music {
  private timer = 0;
  private next = 0;
  private step = 0;
  private bpm = 104;

  start(): void {
    const c = ctx();
    if (!c || this.timer) return;
    this.step = 0;
    this.bpm = 104;
    this.next = c.currentTime + 0.05;
    this.timer = window.setInterval(() => this.fill(), 60);
  }

  setLayer(layer: number): void {
    this.bpm = 104 + layer * 14;
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.timer = 0;
  }

  private fill(): void {
    const c = audioCtx;
    if (!c || c.state !== "running" || document.hidden) return;
    // Al volver de otra pestaña no se recupera lo que no sono.
    if (this.next < c.currentTime) this.next = c.currentTime + 0.02;
    while (this.next < c.currentTime + 0.25) {
      const bar = ROLL[Math.floor(this.step / 8) % ROLL.length];
      const i = this.step % 8;
      pluck(bar[i], i === 0 ? 0.13 : 0.075, this.next);
      if (i === 0 || i === 4) pluck(bar[0] - 12, 0.12, this.next);
      this.next += 60 / this.bpm / 2;
      this.step++;
    }
  }
}
