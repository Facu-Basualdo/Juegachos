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

function tone(ctx: AudioContext, type: OscillatorType, from: number, to: number, at: number, dur: number, vol: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + dur);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(vol, at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

/** Ruido filtrado: la red, el viento del tiro, la gente. */
function noise(ctx: AudioContext, type: BiquadFilterType, from: number, to: number, q: number, at: number, dur: number, vol: number, attack = 0.006): void {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(vol, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(at, Math.random() * 0.5);
  src.stop(at + dur + 0.02);
}

export class SoundEffects {
  /** Blip de la cuenta regresiva (el mismo de todos los juegos). */
  static playCountdownTick(): void {
    const ctx = audio();
    if (ctx) tone(ctx, "sine", 750, 750, ctx.currentTime, 0.05, 0.08);
  }

  /** Piolin que se suelta y el aire de la pelota. */
  static playLaunch(speed: number): void {
    const ctx = audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const k = Math.min(1, speed / 1650);
    noise(ctx, "bandpass", 500, 1500 + k * 900, 1.2, t, 0.2, SOUND_VOLUME * (0.5 + k * 0.5), 0.03);
    tone(ctx, "triangle", 190, 330 + k * 120, t, 0.09, SOUND_VOLUME * 0.5);
  }

  /** Pelota contra el cemento: golpe hueco, mas grave que fuerte. */
  static playWall(speed: number): void {
    const ctx = audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const k = Math.min(1, speed / 1100);
    tone(ctx, "sine", 210, 88, t, 0.13, SOUND_VOLUME * (0.4 + k));
    noise(ctx, "lowpass", 1100, 300, 0.7, t, 0.05, SOUND_VOLUME * (0.25 + k * 0.5));
  }

  /** Fierro del aro: parciales que no afinan entre si. */
  static playRim(speed: number): void {
    const ctx = audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const v = SOUND_VOLUME * (0.25 + Math.min(1, speed / 900) * 0.6);
    tone(ctx, "sine", 412, 404, t, 0.34, v);
    tone(ctx, "sine", 1093, 1080, t, 0.24, v * 0.55);
    tone(ctx, "sine", 1871, 1850, t, 0.15, v * 0.35);
    tone(ctx, "triangle", 170, 110, t, 0.07, v);
  }

  /** La red: un chasquido de aire que se cierra. */
  static playNet(k = 1): void {
    const ctx = audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    noise(ctx, "bandpass", 3400, 1300, 0.9, t, 0.2, SOUND_VOLUME * 1.5 * k, 0.018);
    noise(ctx, "highpass", 4200, 5200, 0.5, t + 0.03, 0.1, SOUND_VOLUME * 0.5 * k, 0.02);
  }

  static playScore(): void {
    const ctx = audio();
    if (!ctx) return;
    this.playNet();
    const t = ctx.currentTime + 0.05;
    tone(ctx, "triangle", 523.25, 523.25, t, 0.16, SOUND_VOLUME * 0.55);
    tone(ctx, "triangle", 659.25, 659.25, t + 0.07, 0.2, SOUND_VOLUME * 0.55);
  }

  /** Limpia: la red sola, un arpegio que sube con la racha y, mas arriba, la gente. */
  static playPerfect(streak: number): void {
    const ctx = audio();
    if (!ctx) return;
    this.playNet(1.2);
    const t = ctx.currentTime + 0.04;
    const base = 523.25 * Math.pow(1.06, Math.min(streak, 10));
    [1, 1.25, 1.5, 2].slice(0, streak > 2 ? 4 : 3).forEach((k, i) => tone(ctx, "triangle", base * k, base * k, t + i * 0.06, 0.24, SOUND_VOLUME * 0.7));
    if (streak < 2) return;
    const crowd = Math.min(1, (streak - 1) / 5);
    for (const f of [620, 980, 1500]) noise(ctx, "bandpass", f, f * 1.25, 3.5, t, 0.5 + crowd * 0.6, SOUND_VOLUME * (0.25 + crowd * 0.5), 0.12);
  }

  /** Se fue: tres notas que bajan. */
  static playMiss(): void {
    const ctx = audio();
    if (!ctx) return;
    const t = ctx.currentTime;
    [392, 311.13, 233.08].forEach((f, i) => tone(ctx, "triangle", f, f * 0.97, t + i * 0.13, 0.28, SOUND_VOLUME * 0.7));
  }
}
