let audioCtx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx?.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

/** Modo propio de una barra de madera: golpea y se apaga enseguida. */
function mode(ctx: AudioContext, freq: number, at: number, vol: number, decay: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.setValueAtTime(freq * 1.04, at);
  osc.frequency.exponentialRampToValueAtTime(freq, at + 0.02);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(vol, at + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + decay + 0.02);
}

function rub(ctx: AudioContext, at: number, dur: number, from: number, to: number, vol: number): void {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 1.4;
  band.frequency.setValueAtTime(from, at);
  band.frequency.exponentialRampToValueAtTime(to, at + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.012, dur * 0.3));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(band).connect(gain).connect(ctx.destination);
  src.start(at, Math.random() * 0.2, dur + 0.02);
}

/** Golpe de taco: modos inarmónicos de madera más el chasquido del contacto. */
function knock(ctx: AudioContext, at: number, pitch: number, vol: number): void {
  mode(ctx, 196 * pitch, at, vol, 0.13);
  mode(ctx, 540 * pitch, at, vol * 0.55, 0.075);
  mode(ctx, 1060 * pitch, at, vol * 0.26, 0.045);
  rub(ctx, at, 0.022, 2600 * pitch, 900, vol * 0.8);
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

  /** Levantar: el agujero roza la varilla y sale. */
  static playPick(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    rub(ctx, now, 0.13, 700, 1900, 0.11);
    mode(ctx, 430, now, 0.07, 0.04);
  }

  /** El disco toca la pila. Más grande, más grave; más velocidad, más fuerte. */
  static playDrop(size: number, speed: number): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const pitch = Math.pow(0.915, size - 1) * 1.28 * (0.98 + Math.random() * 0.04);
    const vol = 0.13 + Math.min(1, speed / 22) * 0.24;
    knock(ctx, ctx.currentTime, pitch, vol);
    knock(ctx, ctx.currentTime + 0.085, pitch * 1.05, vol * 0.24);
  }

  /** Movimiento inválido: dos golpes secos y apagados, "no-no". */
  static playInvalid(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const [dt, p] of [[0, 0.62], [0.11, 0.52]]) {
      mode(ctx, 250 * p, now + dt, 0.3, 0.1);
      mode(ctx, 660 * p, now + dt, 0.1, 0.05);
      rub(ctx, now + dt, 0.04, 800, 300, 0.16);
    }
  }

  /** Xilofón de tacos, después de que cae el último disco. */
  static playVictory(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.42;
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      const at = now + i * 0.085;
      mode(ctx, freq, at, 0.17, 0.34);
      mode(ctx, freq * 3.93, at, 0.045, 0.09);
      rub(ctx, at, 0.012, 3200, 1800, 0.05);
    });
  }
}
