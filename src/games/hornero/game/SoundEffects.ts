import { MUTE_KEY } from "./constants";

let audio: AudioContext | null = null;
let out: GainNode | null = null;
let muted = localStorage.getItem(MUTE_KEY) === "1";

function ctx(): AudioContext | null {
  if (!audio) {
    const cls = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!cls) return null;
    audio = new cls();
    out = audio.createGain();
    out.gain.value = muted ? 0 : 1;
    out.connect(audio.destination);
  }
  if (audio.state === "suspended") void audio.resume();
  return audio;
}

function tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0): void {
  const c = ctx();
  if (!c || !out || muted) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

let hiss: AudioBuffer | null = null;

/** Ruido filtrado; el buffer se arma una vez y se reusa (romper una hilera pide 14 seguidos). */
function noise(dur: number, vol: number, hz: number, type: BiquadFilterType = "lowpass", delay = 0): void {
  const c = ctx();
  if (!c || !out || muted) return;
  if (!hiss) {
    hiss = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = hiss;
  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = hz;
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(out);
  src.start(t, Math.random() * 0.7, dur + 0.02);
}

/** Sonidos y musica de Hornero, todos sinteticos. */
export class SoundEffects {
  private static musicTimer = 0;
  private static beat = 0;
  private static nextAt = 0;
  private static night = false;

  static get muted(): boolean {
    return muted;
  }

  static toggleMute(): boolean {
    muted = !muted;
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    if (out) out.gain.value = muted ? 0 : 1;
    return muted;
  }

  /** Blip del 3 / 2 / 1 / YA, duplicado en todos los juegos del repo. */
  static playCountdownTick(): void {
    tone("sine", 750, 750, 0.05, 0.08);
  }

  static peck(): void {
    tone("square", 1500, 700, 0.03, 0.025);
  }

  /** Cada bloque de la hilera suena un poco mas agudo que el anterior. */
  static build(n: number): void {
    tone("sine", 150 + n * 14, 90 + n * 10, 0.08, 0.13);
    noise(0.05, 0.07, 700);
  }

  static crack(n: number, baked: boolean): void {
    noise(0.09, 0.13, baked ? 2600 : 1000, baked ? "bandpass" : "lowpass");
    tone("triangle", (baked ? 420 : 230) - n * 10, 90, 0.07, 0.07);
  }

  static eat(combo: number): void {
    const scale = [0, 2, 4, 7, 9];
    const n = Math.min(19, combo - 1);
    const f = 440 * 2 ** ((scale[n % 5] + 12 * Math.floor(n / 5)) / 12);
    tone("triangle", f, f, 0.12, 0.1);
    tone("sine", f * 2, f * 2, 0.08, 0.035, 0.03);
  }

  static trap(): void {
    noise(0.5, 0.18, 1400, "bandpass");
    [392, 523, 659].forEach((f, i) => tone("triangle", f, f, 0.2, 0.09, i * 0.07));
  }

  static power(): void {
    [523, 659, 784, 1047].forEach((f, i) => tone("sine", f, f, 0.16, 0.08, i * 0.05));
  }

  static alert(): void {
    tone("sawtooth", 520, 880, 0.16, 0.045);
  }

  static die(): void {
    tone("sawtooth", 620, 90, 0.5, 0.09);
    noise(0.25, 0.14, 900);
  }

  static wave(): void {
    [587, 784].forEach((f, i) => tone("triangle", f, f, 0.16, 0.08, i * 0.09));
  }

  static clear(): void {
    [392, 494, 587, 784, 988].forEach((f, i) => tone("triangle", f, f, 0.26, 0.1, i * 0.09));
  }

  static nightfall(): void {
    tone("sine", 420, 300, 0.4, 0.12);
    tone("sine", 420, 280, 0.6, 0.12, 0.5);
  }

  static over(): void {
    [440, 370, 311, 220].forEach((f, i) => tone("triangle", f, f, 0.3, 0.1, i * 0.16));
  }

  static fail(): void {
    tone("square", 140, 110, 0.05, 0.035);
  }

  /**
   * Un punteo propio en 6/8, bajito: el bajo marca y la melodia se sortea sobre una
   * escala, asi no se repite igual. De noche baja de tono y se queda sin melodia.
   */
  static startMusic(): void {
    if (this.musicTimer) return;
    const c = ctx();
    if (!c) return;
    this.beat = 0;
    this.nextAt = c.currentTime + 0.1;
    const roots = [0, 0, 5, 7];
    const scale = [0, 2, 4, 7, 9, 12, 14];
    let note = 3;
    this.musicTimer = window.setInterval(() => {
      const now = c.currentTime;
      // Al volver de una pestaña dormida no se toca lo atrasado.
      if (this.nextAt < now - 0.3) this.nextAt = now + 0.05;
      while (this.nextAt < now + 0.2) {
        const at = this.nextAt - now;
        const pulse = this.beat % 6;
        const root = roots[Math.floor(this.beat / 12) % roots.length] - (this.night ? 3 : 0);
        const hz = (semi: number) => 196 * 2 ** ((root + semi) / 12);
        if (pulse === 0) tone("triangle", hz(-12), hz(-12), 0.3, 0.055, at);
        if (pulse === 3) tone("triangle", hz(-5), hz(-5), 0.22, 0.035, at);
        if (!this.night && (pulse % 2 === 0 || Math.random() < 0.25) && Math.random() < 0.72) {
          note = Math.max(0, Math.min(scale.length - 1, note + Math.floor(Math.random() * 5) - 2));
          tone("triangle", hz(scale[note] + 12), hz(scale[note] + 12), 0.2, 0.026, at);
        }
        this.beat++;
        this.nextAt += this.night ? 0.24 : 0.175;
      }
    }, 60);
  }

  static setNight(on: boolean): void {
    this.night = on;
  }

  static stopMusic(): void {
    window.clearInterval(this.musicTimer);
    this.musicTimer = 0;
  }
}
