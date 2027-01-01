/** Efectos sintetizados con Web Audio: golpes sordos de papel y un xilofon que sube con la racha. */

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function audio(): AudioContext | null {
  if (!audioCtx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

function tone(type: OscillatorType, from: number, to: number, at: number, length: number, volume: number): void {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

/** Roce de papel: ruido filtrado que se desliza de una frecuencia a otra. */
function rustle(from: number, to: number, at: number, length: number, volume: number, q = 0.9): void {
  const ctx = audio();
  if (!ctx) return;
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t, Math.random() * 0.5, length + 0.05);
}

/** Pentatonica mayor: cada perfecto seguido es la nota siguiente. */
const SCALE = [0, 2, 4, 7, 9];
const TOP_NOTE = 14;

function note(step: number): number {
  const s = Math.min(step, TOP_NOTE);
  return 392 * Math.pow(2, (Math.floor(s / SCALE.length) * 12 + SCALE[s % SCALE.length]) / 12);
}

export class SoundEffects {
  /** Blip de la cuenta regresiva, el mismo en todos los juegos. */
  static playCountdownTick(): void {
    tone("sine", 750, 750, 0, 0.05, 0.08);
  }

  /** Bloque que asienta, con el tijeretazo del pedazo que sobra. */
  static playPlace(cutWidth: number): void {
    tone("sine", 150, 62, 0, 0.16, 0.3);
    rustle(900, 260, 0, 0.09, 0.3);
    rustle(2400, 5200, 0.015, 0.1 + Math.min(0.12, cutWidth / 700), 0.16, 1.6);
  }

  /** Encastre perfecto: la nota sube con la racha. */
  static playPerfect(streak: number, grew: boolean): void {
    const f = note(streak - 1);
    tone("sine", 150, 66, 0, 0.14, 0.26);
    tone("triangle", f, f, 0.01, 0.36, 0.17);
    tone("sine", f * 4, f * 4, 0.01, 0.12, 0.045);
    if (grew) {
      tone("triangle", f * 1.5, f * 1.5, 0.085, 0.4, 0.11);
      rustle(700, 3200, 0.03, 0.22, 0.09);
    }
  }

  /** Franja nueva: dos notas suaves. */
  static playBand(): void {
    tone("sine", 523.25, 523.25, 0.12, 0.5, 0.06);
    tone("sine", 784, 784, 0.24, 0.7, 0.06);
  }

  /** Error: el bloque se va como un bollo. */
  static playMiss(): void {
    for (let i = 0; i < 5; i++) rustle(2600 - i * 380, 900 - i * 110, i * 0.06, 0.09, 0.24, 1.3);
    tone("triangle", 220, 58, 0.03, 0.6, 0.22);
    tone("sine", 92, 44, 0.42, 0.34, 0.26);
  }
}
