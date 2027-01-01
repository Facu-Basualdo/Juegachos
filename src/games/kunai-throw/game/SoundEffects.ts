import { SOUND_VOLUME } from "./constants";

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function audio(): AudioContext | null {
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

function tone(ctx: AudioContext, type: OscillatorType, from: number, to: number, at: number, dur: number, vol: number, attack = 0.002): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + dur);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(vol, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0006, at + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

function noise(ctx: AudioContext, type: BiquadFilterType, from: number, to: number, q: number, at: number, dur: number, vol: number, attack = 0.002): void {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(vol, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0006, at + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(at, Math.random() * 0.4);
  src.stop(at + dur + 0.02);
}

export class SoundEffects {
  /** Blip de la cuenta regresiva (el mismo de todos los juegos). */
  static playCountdownTick(): void {
    const ctx = audio();
    if (ctx) tone(ctx, "sine", 750, 750, ctx.currentTime, 0.05, 0.08, 0.01);
  }

  /** El aire que corta la hoja. */
  static playThrow(): void {
    const ctx = audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(ctx, "bandpass", 1500, 4200, 1.6, t, 0.11, SOUND_VOLUME * 1.1, 0.02);
    tone(ctx, "sine", 2300, 2900, t, 0.08, SOUND_VOLUME * 0.1, 0.01);
  }

  /** Madera: golpe seco y corto. Se afina apenas a medida que se completa el nivel. */
  static playStick(progress: number): void {
    const ctx = audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const k = 1 + progress * 0.28;
    noise(ctx, "bandpass", 2600, 900, 0.8, t, 0.035, SOUND_VOLUME * 2.4);
    tone(ctx, "triangle", 430 * k, 380 * k, t, 0.075, SOUND_VOLUME * 1.1);
    tone(ctx, "sine", 980 * k, 900 * k, t, 0.045, SOUND_VOLUME * 0.45);
    tone(ctx, "sine", 150, 72, t, 0.13, SOUND_VOLUME * 1.5);
    // La hoja queda vibrando.
    tone(ctx, "sine", 1730 * k, 1700 * k, t + 0.012, 0.2, SOUND_VOLUME * 0.08);
  }

  /** Acero contra acero: parciales que no afinan, cola larga. */
  static playClang(): void {
    const ctx = audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(ctx, "highpass", 3000, 5200, 0.7, t, 0.06, SOUND_VOLUME * 1.6);
    [
      [1180, 0.55, 0.5],
      [1907, 0.45, 0.38],
      [2851, 0.34, 0.3],
      [4120, 0.24, 0.2],
    ].forEach(([f, dur, v]) => tone(ctx, "sine", f, f * 0.985, t, dur, SOUND_VOLUME * v));
    tone(ctx, "sine", 120, 52, t + 0.05, 0.5, SOUND_VOLUME * 1.1);
  }

  /** El tronco que se abre, un golpe de taiko y cuatro cuerdas de koto. */
  static playSplit(): void {
    const ctx = audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 5; i++) noise(ctx, "bandpass", 2400 - i * 320, 700, 1.1, t + i * 0.022 + Math.random() * 0.01, 0.05, SOUND_VOLUME * (2 - i * 0.25));
    noise(ctx, "lowpass", 700, 160, 0.6, t + 0.03, 0.32, SOUND_VOLUME * 1.3);
    tone(ctx, "sine", 128, 54, t + 0.02, 0.5, SOUND_VOLUME * 2.1);
    [440, 466.16, 659.25, 880].forEach((f, i) => {
      const at = t + 0.14 + i * 0.085;
      tone(ctx, "triangle", f * 1.01, f, at, 0.5, SOUND_VOLUME * 0.6);
      tone(ctx, "sine", f * 2, f * 2, at, 0.16, SOUND_VOLUME * 0.2);
    });
  }
}
