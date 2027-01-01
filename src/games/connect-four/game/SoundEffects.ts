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

/** Medio segundo de ruido blanco, compartido por todos los golpes. */
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

function tone(ctx: AudioContext, type: OscillatorType, freq: number, t: number, peak: number, decay: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(peak, t + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + decay + 0.01);
}

function burst(ctx: AudioContext, freq: number, q: number, t: number, peak: number, decay: number): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t, Math.random() * 0.2);
  src.stop(t + decay + 0.01);
}

/** Plastico contra plastico: dos resonancias cortas y un chasquido. */
function clack(ctx: AudioContext, pitch: number, t: number, level: number): void {
  const p = pitch * (0.97 + Math.random() * 0.06);
  tone(ctx, "sine", p, t, 0.16 * level, 0.055);
  tone(ctx, "triangle", p * 2.37, t, 0.07 * level, 0.03);
  burst(ctx, 3400, 0.8, t, 0.3 * level, 0.02);
}

/** Nota de pianito de juguete. */
function toyNote(ctx: AudioContext, freq: number, t: number, peak = 0.13): void {
  tone(ctx, "sine", freq, t, peak, 0.55);
  tone(ctx, "sine", freq * 3.01, t, peak * 0.35, 0.2);
  tone(ctx, "sine", freq * 6.1, t, peak * 0.14, 0.07);
}

/** La roja suena un poco mas grave que la amarilla. */
const PITCH = [640, 820];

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

  /** La ficha entra en la ranura y roza el plastico al bajar (suena al jugar). */
  static playDrop(player: number): void {
    const ctx = audio();
    if (!ctx) return;
    const now = ctx.currentTime;
    clack(ctx, PITCH[player] * 1.5, now, 0.35);
    burst(ctx, 1500, 0.7, now + 0.01, 0.05, 0.22);
  }

  /** La ficha toca la de abajo: mas fuerte cuanto mas rapido venia (casillas/s). */
  static playLand(player: number, speed: number): void {
    const ctx = audio();
    if (ctx) clack(ctx, PITCH[player], ctx.currentTime, Math.min(1, 0.15 + speed / 30));
  }

  /** La ficha suelta pega contra la madera de la mesa. */
  static playTable(player: number, speed: number): void {
    const ctx = audio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const level = Math.min(1, speed / 40) * 0.5;
    tone(ctx, "sine", 190 + Math.random() * 50, now, 0.14 * level, 0.07);
    clack(ctx, PITCH[player] * 0.8, now, level * 0.7);
  }

  /** La traba de la base se corre de golpe. */
  static playRelease(): void {
    const ctx = audio();
    if (!ctx) return;
    const now = ctx.currentTime;
    burst(ctx, 900, 1.2, now, 0.3, 0.07);
    clack(ctx, 380, now + 0.05, 0.9);
  }

  /** Pianito de juguete hacia arriba. */
  static playWin(): void {
    const ctx = audio();
    if (!ctx) return;
    const now = ctx.currentTime + 0.3;
    [783.99, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => toyNote(ctx, f, now + i * 0.085));
  }

  /** El mismo pianito, para abajo. */
  static playLose(): void {
    const ctx = audio();
    if (!ctx) return;
    const now = ctx.currentTime + 0.3;
    [783.99, 659.25, 622.25, 466.16].forEach((f, i) => toyNote(ctx, f, now + i * 0.15));
  }

  /** Empate (tablero lleno): dos notas iguales. */
  static playDraw(): void {
    const ctx = audio();
    if (!ctx) return;
    const now = ctx.currentTime + 0.3;
    [659.25, 659.25].forEach((f, i) => toyNote(ctx, f, now + i * 0.18, 0.11));
  }
}
