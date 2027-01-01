let audioCtx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const cls = window.AudioContext || (window as any).webkitAudioContext;
    if (cls) audioCtx = new cls();
  }
  if (audioCtx?.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** Golpecito de metal: ruido pasado por un filtro resonante. */
function click(ctx: AudioContext, at: number, freq: number, q: number, volume: number, length: number): void {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(at, Math.random() * 0.3, length + 0.02);
}

/** Campana: parciales no armonicos, los agudos se apagan antes. */
function bell(ctx: AudioContext, at: number, freq: number, volume: number, length: number): void {
  for (const [ratio, level, decay] of [[1, 1, 1], [2.76, 0.42, 0.55], [5.4, 0.2, 0.28]] as const) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq * ratio;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume * level, at + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length * decay);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + length * decay + 0.02);
  }
}

/** Escala de la campanita: sube con los aciertos dentro de un acorde, sin desafinar. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];

export class SoundEffects {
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

  /** Escape: un tic por cada hora que cruza la aguja, alternando tic y tac. */
  static playTick(odd: boolean): void {
    const ctx = getAudioContext();
    if (ctx) click(ctx, ctx.currentTime, odd ? 2500 : 3300, 9, 0.16, 0.028);
  }

  static playHit(hits: number, perfect: boolean, streak: number): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const note = 660 * Math.pow(2, SCALE[hits % SCALE.length] / 12);
    click(ctx, now, 1900, 4, 0.22, 0.03);
    bell(ctx, now, note, 0.1, 0.55);
    if (perfect) {
      bell(ctx, now + 0.07, note * 1.5, 0.1, 0.8);
      if (streak >= 3) bell(ctx, now + 0.14, note * 2, 0.07, 0.9);
    }
  }

  /** La aguja pega contra el tope de acero. */
  static playBounce(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    click(ctx, ctx.currentTime, 900, 6, 0.5, 0.07);
    click(ctx, ctx.currentTime + 0.02, 3600, 12, 0.2, 0.05);
  }

  /** La ventana paso de largo. */
  static playPass(): void {
    const ctx = getAudioContext();
    if (ctx) click(ctx, ctx.currentTime, 420, 5, 0.26, 0.08);
  }

  /** Trinquete y dos campanas: se abre una complicacion. */
  static playStage(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 9; i++) click(ctx, now + 0.05 + i * 0.045, 1500 + i * 110, 8, 0.2, 0.03);
    bell(ctx, now + 0.5, 392, 0.1, 1.2);
    bell(ctx, now + 0.66, 523.25, 0.1, 1.4);
  }

  /** La cuerda se suelta: raspado que baja y un golpe final. */
  static playMiss(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    click(ctx, now, 300, 2, 0.6, 0.12);
    let at = now + 0.05;
    for (let i = 0; i < 15; i++) {
      click(ctx, at, 2300 - i * 115, 7, 0.26 - i * 0.012, 0.035);
      at += 0.018 + i * 0.0036;
    }
    bell(ctx, at, 146.8, 0.13, 1);
  }
}
