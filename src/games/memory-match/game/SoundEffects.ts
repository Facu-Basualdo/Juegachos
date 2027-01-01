let audioCtx: AudioContext | null = null;
let paperNoise: AudioBuffer | null = null;

function resumed(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

/** Nota corta con ataque suave. */
function note(ctx: AudioContext, freq: number, at: number, duration: number, volume: number, type: OscillatorType = "sine"): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.start(at);
  osc.stop(at + duration);
}

/** Roce de papel: ruido filtrado que barre de `from` a `to` Hz. */
function paper(ctx: AudioContext, at: number, duration: number, from: number, to: number, volume: number): void {
  if (!paperNoise) {
    paperNoise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.4), ctx.sampleRate);
    const data = paperNoise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = paperNoise;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.9;
  band.frequency.setValueAtTime(from, at);
  band.frequency.exponentialRampToValueAtTime(to, at + duration);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(volume, at + duration * 0.25);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  src.connect(band);
  band.connect(gain);
  gain.connect(ctx.destination);
  src.start(at, Math.random() * 0.15, duration);
}

/** Efectos sintetizados (Web Audio): papel, madera y una campanita. */
export class SoundEffects {
  /** Cuenta 3 / 2 / 1 / YA: el mismo blip de todos los juegos. */
  static playCountdownTick(): void {
    const ctx = resumed();
    if (!ctx) return;
    note(ctx, 750, ctx.currentTime, 0.05, 0.08);
  }

  /** Carta que se da vuelta: roce del papel y golpecito en la mesa. */
  static playFlip(): void {
    const ctx = resumed();
    if (!ctx) return;
    const now = ctx.currentTime;
    paper(ctx, now, 0.13, 1400, 4200, 0.3);
    paper(ctx, now + 0.14, 0.04, 900, 400, 0.38);
    note(ctx, 170, now + 0.14, 0.07, 0.12);
  }

  /** Par encontrado. */
  static playMatch(): void {
    const ctx = resumed();
    if (!ctx) return;
    const now = ctx.currentTime + 0.12;
    [659.25, 987.77].forEach((freq, i) => {
      note(ctx, freq, now + i * 0.08, 0.42, 0.13);
      note(ctx, freq * 3, now + i * 0.08, 0.16, 0.025);
    });
  }

  /** Las cartas no eran par: dos golpes sordos en la madera. */
  static playFail(): void {
    const ctx = resumed();
    if (!ctx) return;
    const now = ctx.currentTime + 0.1;
    note(ctx, 196, now, 0.14, 0.16, "triangle");
    note(ctx, 147, now + 0.11, 0.2, 0.16, "triangle");
  }

  /** Fin de la partida. */
  static playVictory(): void {
    const ctx = resumed();
    if (!ctx) return;
    const now = ctx.currentTime + 0.3;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      note(ctx, freq, now + i * 0.09, 0.55, 0.13);
      note(ctx, freq * 3, now + i * 0.09, 0.2, 0.02);
    });
  }
}
