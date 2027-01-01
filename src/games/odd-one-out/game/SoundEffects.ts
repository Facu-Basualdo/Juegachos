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

/** Una nota con ataque y caida. Devuelve nada: se libera sola al terminar. */
function note(ctx: AudioContext, type: OscillatorType, freq: number, at: number, peak: number, dur: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(peak, at + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.start(at);
  osc.stop(at + dur);
}

let noiseBuffer: AudioBuffer | null = null;

/** Roce de papel: ruido filtrado, cortito. */
function paper(ctx: AudioContext, at: number, from: number, to: number, peak: number, dur: number): void {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(peak, at + dur * 0.25);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(at);
  src.stop(at + dur);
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

  /** Acierto: una lamina que se da vuelta y una placa de madera que sube por la escala. */
  static playCorrect(score: number): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();

    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    const freq = scale[Math.min(score, scale.length - 1)];
    const now = ctx.currentTime;
    paper(ctx, now, 1800, 5200, 0.16, 0.13);
    note(ctx, "sine", freq, now, 0.13, 0.2);
    note(ctx, "sine", freq * 4, now, 0.03, 0.05);
  }

  /** Error: golpe sordo de nudillo en la mesa, doble. */
  static playWrong(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();

    const now = ctx.currentTime;
    for (const at of [now, now + 0.085]) {
      note(ctx, "triangle", 118, at, 0.26, 0.09);
      paper(ctx, at, 500, 260, 0.2, 0.05);
    }
  }

  /** Se acabo el tiempo: tres placas que bajan y el muestrario que se cierra. */
  static playGameOver(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();

    const now = ctx.currentTime;
    [523.25, 415.3, 311.13].forEach((freq, i) => {
      note(ctx, "sine", freq, now + i * 0.14, 0.14, 0.34);
      note(ctx, "sine", freq * 4, now + i * 0.14, 0.025, 0.05);
    });
    paper(ctx, now + 0.44, 3600, 900, 0.14, 0.24);
  }
}
