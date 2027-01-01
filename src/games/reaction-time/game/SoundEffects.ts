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

  /**
   * Bocina de largada, en el mismo cuadro del verde. El ataque es el de siempre (10 ms
   * sobre 880 Hz): el segundo armonico solo le cambia el timbre.
   */
  static playGo(): void {
    tone(880, "sine", 0.14, 0.14);
    tone(1760, "triangle", 0.04, 0.12);
  }

  /** El cronometraje clava el tiempo: un golpe seco de rele y su nota. */
  static playReaction(): void {
    tone(1174.66, "triangle", 0.13, 0.16);
    tone(320, "square", 0.05, 0.03, 120);
  }

  /** Chicharra de salida en falso. */
  static playFoul(): void {
    tone(150, "sawtooth", 0.12, 0.3, 75);
    tone(157, "square", 0.05, 0.3, 79);
  }

  /** Dos notas que suben al mostrar la planilla. */
  static playFinish(): void {
    tone(659.25, "sine", 0.13, 0.18);
    setTimeout(() => tone(987.77, "sine", 0.13, 0.28), 130);
  }
}
