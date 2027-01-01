import { CLACK_MS } from "./constants";

let audioCtx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    // Standard and vendor prefixed versions
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx?.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** Un parcial que decae: la base de todo lo que suena a cerámica. */
function partial(ctx: AudioContext, freq: number, at: number, vol: number, decay: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(vol, at + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + decay + 0.02);
}

/** Roce filtrado. */
function scrape(ctx: AudioContext, at: number, dur: number, freq: number, vol: number): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.setValueAtTime(freq * 0.7, at);
  band.frequency.linearRampToValueAtTime(freq, at + dur);
  band.Q.value = 1.1;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(vol, at + dur * 0.25);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(band).connect(gain).connect(ctx.destination);
  src.start(at, Math.random() * 0.2, dur + 0.02);
}

/** Dos placas esmaltadas que se tocan: cuerpo grave corto y parciales inarmónicos. */
function clack(ctx: AudioContext, at: number, vol: number, pitch: number): void {
  partial(ctx, 310 * pitch, at, vol * 0.9, 0.05);
  partial(ctx, 1480 * pitch, at, vol * 0.5, 0.06);
  partial(ctx, 2730 * pitch, at, vol * 0.34, 0.045);
  partial(ctx, 4410 * pitch, at, vol * 0.2, 0.03);
  scrape(ctx, at, 0.014, 5200, vol * 0.7);
}

export class SoundEffects {
  /** Countdown tick (3 / 2 / 1 / YA) — same blip as El Trile. */
  static playCountdownTick(): void {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = "sine";
    osc.frequency.setValueAtTime(750, now);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.start(now);
    osc.stop(now + 0.05);
  }

  /** Roce y golpe; una fila entera suena como varias placas que chocan en cadena. */
  static playSlide(count: number, seated: boolean): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const hit = now + CLACK_MS / 1000;
    scrape(ctx, now, CLACK_MS / 1000 + 0.02, 2100, 0.07 + count * 0.012);
    const pitch = 0.94 + Math.random() * 0.12;
    for (let i = 0; i < count; i++) clack(ctx, hit + i * 0.013, 0.15 * Math.pow(0.72, i), pitch * (1 + i * 0.05));
    // Asentada: la placa queda apoyada y resuena un poco más.
    if (seated) {
      partial(ctx, 1175, hit + 0.015, 0.045, 0.32);
      partial(ctx, 1175 * 2.76, hit + 0.015, 0.014, 0.16);
    }
  }

  /** Ficha trabada: un toque sordo de uña. */
  static playBlocked(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    partial(ctx, 240, ctx.currentTime, 0.09, 0.05);
    partial(ctx, 880, ctx.currentTime, 0.03, 0.03);
  }

  /** Cae la última pieza y el panel entero resuena, de abajo hacia arriba. */
  static playVictory(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    clack(ctx, now + 0.5, 0.26, 0.86);
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((freq, i) => {
      const at = now + 0.58 + i * 0.085;
      partial(ctx, freq, at, 0.11, 0.9);
      partial(ctx, freq * 2.76, at, 0.028, 0.35);
      partial(ctx, freq * 5.4, at, 0.01, 0.12);
    });
  }
}
