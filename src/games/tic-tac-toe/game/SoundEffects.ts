let audioCtx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

/** Contexto despierto, o null si el navegador no tiene Web Audio. */
function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) audioCtx = new AudioContextClass();
  }
  if (audioCtx?.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

/** Un segundo de ruido aspero: blanco con saltitos, como la tiza agarrando en los poros. */
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    let grip = 1;
    for (let i = 0; i < data.length; i++) {
      if (i % 90 === 0) grip = 0.35 + Math.random() * 0.65;
      data[i] = (Math.random() * 2 - 1) * grip;
    }
  }
  return noise;
}

/** Roce filtrado: `freq` va de `from` a `to` mientras dura. */
function rub(
  ctx: AudioContext, t: number, dur: number, from: number, to: number, q: number, peak: number,
): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.linearRampToValueAtTime(to, t + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(peak, t + 0.012);
  gain.gain.setValueAtTime(peak * 0.85, t + dur * 0.7);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t, Math.random() * 0.4);
  src.stop(t + dur + 0.01);
}

function tone(ctx: AudioContext, type: OscillatorType, freq: number, t: number, peak: number, decay: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(peak, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + decay + 0.01);
}

/** La punta de la tiza apoyando en la pizarra. */
function tap(ctx: AudioContext, t: number, level = 1): void {
  tone(ctx, "triangle", 310, t, 0.1 * level, 0.035);
  rub(ctx, t, 0.02, 2600, 2000, 1, 0.3 * level);
}

/** Campanita de mano: el timbre del recreo. */
function bell(ctx: AudioContext, t: number, freq: number, peak: number): void {
  tone(ctx, "sine", freq, t, peak, 0.9);
  tone(ctx, "sine", freq * 2.76, t, peak * 0.45, 0.45);
  tone(ctx, "sine", freq * 5.4, t, peak * 0.2, 0.16);
}

/** Efectos sintetizados con Web Audio (sin assets). */
export class SoundEffects {
  /** Countdown tick (3 / 2 / 1 / YA) — mismo blip que el resto del repo. */
  static playCountdownTick(): void {
    const ctx = audio();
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

  /** Marca con tiza: dos tirones para la X, una vuelta para la O. */
  static playPlace(player: number): void {
    const ctx = audio();
    if (!ctx) return;
    const now = ctx.currentTime;
    tap(ctx, now);
    if (player === 0) {
      rub(ctx, now + 0.01, 0.11, 2300, 3100, 2.2, 0.34);
      tap(ctx, now + 0.135, 0.7);
      rub(ctx, now + 0.14, 0.12, 2500, 3400, 2.2, 0.34);
    } else {
      rub(ctx, now + 0.01, 0.13, 2000, 2900, 2.2, 0.3);
      rub(ctx, now + 0.12, 0.15, 2900, 2100, 2.2, 0.3);
    }
  }

  /** El borrador se lleva una marca: fieltro, grave y sordo. */
  static playRemove(): void {
    const ctx = audio();
    if (!ctx) return;
    const now = ctx.currentTime;
    rub(ctx, now, 0.1, 620, 480, 0.8, 0.2);
    rub(ctx, now + 0.09, 0.12, 480, 660, 0.8, 0.18);
  }

  /** El borrador pasa por todo el pizarron. */
  static playSweep(): void {
    const ctx = audio();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) rub(ctx, now + i * 0.15, 0.17, i % 2 ? 420 : 700, i % 2 ? 700 : 420, 0.7, 0.26);
  }

  /** El tachado: un solo golpe largo con la tiza apretada. */
  static playStrike(): void {
    const ctx = audio();
    if (!ctx) return;
    const now = ctx.currentTime;
    rub(ctx, now, 0.17, 1700, 3900, 1.6, 0.6);
    tone(ctx, "sine", 110, now + 0.14, 0.26, 0.13);
    tap(ctx, now + 0.15, 1.6);
  }

  /** Timbre del recreo al ganar. */
  static playWin(): void {
    const ctx = audio();
    if (!ctx) return;
    const now = ctx.currentTime + 0.46;
    for (let i = 0; i < 5; i++) bell(ctx, now + i * 0.11, i % 2 ? 1244.5 : 1396.9, 0.1);
  }

  /** Tres golpes de nudillo cada vez mas graves. */
  static playLose(): void {
    const ctx = audio();
    if (!ctx) return;
    const now = ctx.currentTime + 0.5;
    [392, 311.13, 233.08].forEach((f, i) => {
      tone(ctx, "triangle", f, now + i * 0.17, 0.15, 0.3);
      tone(ctx, "sine", f / 2, now + i * 0.17, 0.1, 0.2);
    });
  }
}
