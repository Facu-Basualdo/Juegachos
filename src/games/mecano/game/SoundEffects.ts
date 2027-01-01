let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  return audioCtx;
}

function tone(freq: number, type: OscillatorType, peak: number, dur: number, sweepTo?: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume();

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (sweepTo !== undefined) osc.frequency.exponentialRampToValueAtTime(sweepTo, now + dur);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  osc.start(now);
  osc.stop(now + dur);
}

let noise: AudioBuffer | null = null;

/** Golpe mecanico: un chasquido de ruido filtrado mas el cuerpo grave de la maquina. */
function clack(bright: number, peak: number, body: number, dur: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume();
  if (!noise) {
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = bright;
  filter.Q.value = 1.1;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peak, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now, Math.random() * 0.1);
  src.stop(now + dur);
  tone(body, "triangle", peak * 0.35, dur * 1.4, body * 0.6);
}

/** Synthesized sound effects (Web Audio API, no assets). */
export class SoundEffects {
  /** Countdown tick (3 / 2 / 1 / YA) — same blip as El Trile. */
  static playCountdownTick(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();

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

  /** Letra correcta: el cabezal contra la hoja, nunca dos golpes iguales. */
  static playKey(): void {
    clack(2300 + Math.random() * 900, 0.3, 190 + Math.random() * 30, 0.045);
  }

  /** Palabra confirmada sin errores: la campanita, bajita. */
  static playWord(): void {
    tone(1975, "sine", 0.045, 0.32);
    tone(3960, "sine", 0.015, 0.16);
  }

  /** Letra equivocada: golpe sordo y grave, se distingue sin mirar. */
  static playError(): void {
    clack(520, 0.5, 120, 0.1);
    tone(160, "sawtooth", 0.045, 0.1, 90);
  }

  /** Barra espaciadora y retroceso: traba mecanica, sin golpe en la hoja. */
  static playSpace(): void {
    clack(900, 0.22, 110, 0.05);
  }

  /** Fin: dos campanadas y la hoja que sale del rodillo. */
  static playFinish(): void {
    tone(1318.5, "sine", 0.1, 0.5);
    setTimeout(() => tone(1975.5, "sine", 0.1, 0.7), 130);
    for (let i = 0; i < 6; i++) setTimeout(() => clack(1500, 0.1, 140, 0.03), 260 + i * 45);
  }
}
