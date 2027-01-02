let audioCtx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) audioCtx = new AudioContextClass();
  }
  if (audioCtx && audioCtx.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

/** Medio segundo de ruido, generado una vez y reutilizado por todos los efectos. */
function getNoise(ctx: AudioContext): AudioBuffer {
  if (!noise) {
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

function tone(ctx: AudioContext, type: OscillatorType, from: number, to: number, at: number, dur: number, vol: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + dur);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(vol, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

function hiss(ctx: AudioContext, from: number, to: number, at: number, dur: number, vol: number, q: number): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.setValueAtTime(q, at);
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(vol, at + dur * 0.3);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(at);
  src.stop(at + dur + 0.02);
}

/** Efectos sintetizados (Web Audio, sin archivos). */
export class SoundEffects {
  /** Countdown tick (3 / 2 / 1 / YA) — shared 750 Hz blip. */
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

  /** La vuelta: un soplido que sube o baja, segun para donde se va el gato. */
  static playFlip(up: boolean): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    hiss(ctx, up ? 700 : 2200, up ? 2400 : 650, now, 0.2, 0.13, 1.4);
    tone(ctx, "triangle", up ? 300 : 520, up ? 560 : 280, now, 0.13, 0.05);
  }

  /** Cuatro patas que apoyan: sordo y corto. */
  static playLand(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    tone(ctx, "sine", 170, 70, now, 0.09, 0.13);
    hiss(ctx, 900, 500, now, 0.05, 0.05, 0.8);
  }

  /** Cada 100 metros: el cascabel. */
  static playMilestone(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      tone(ctx, "sine", 2100 + i * 260, 2080 + i * 260, now + i * 0.055, 0.16, 0.035);
      tone(ctx, "sine", 3350 + i * 260, 3330 + i * 260, now + i * 0.055, 0.1, 0.018);
    }
  }

  /** Perdiste: el golpe (si choco) y un maullido ofendido. */
  static playDeath(crash: boolean): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (crash) {
      tone(ctx, "square", 130, 45, now, 0.16, 0.1);
      hiss(ctx, 1500, 300, now, 0.2, 0.2, 0.6);
    } else hiss(ctx, 1600, 260, now, 0.45, 0.12, 1.2);

    const t = now + (crash ? 0.1 : 0.16);
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(430, t);
    osc.frequency.linearRampToValueAtTime(760, t + 0.12);
    osc.frequency.linearRampToValueAtTime(610, t + 0.3);
    osc.frequency.linearRampToValueAtTime(360, t + 0.52);
    // El filtro que se abre y se cierra es lo que lo vuelve "mi-a-u".
    const mouth = ctx.createBiquadFilter();
    mouth.type = "bandpass";
    mouth.Q.setValueAtTime(3.2, t);
    mouth.frequency.setValueAtTime(900, t);
    mouth.frequency.linearRampToValueAtTime(2300, t + 0.16);
    mouth.frequency.linearRampToValueAtTime(700, t + 0.52);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.17, t + 0.07);
    gain.gain.setValueAtTime(0.17, t + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.54);
    osc.connect(mouth);
    mouth.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.56);
  }
}
