let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let lastGlass = 0;

function getCtx(): AudioContext | null {
  if (!audioCtx) {
    const cls = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (cls) audioCtx = new cls();
  }
  if (audioCtx?.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

/** Un parcial: ataque corto y caida exponencial. */
function tone(type: OscillatorType, from: number, to: number, vol: number, dur: number, delay = 0): void {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(type: BiquadFilterType, freq: number, vol: number, dur: number): void {
  const ctx = getCtx();
  if (!ctx) return;
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t, 0, dur);
}

/** Pentatonica: la cadena sube por la escala y nunca desafina. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const note = (i: number): number => 587 * 2 ** (SCALE[Math.min(SCALE.length - 1, i)] / 12);

/** Efectos sintetizados con Web Audio: vidrio, piedra y campanas. */
export class SoundEffects {
  static playCountdownTick(): void {
    tone("sine", 750, 750, 0.08, 0.06);
  }

  /** Vidrio que se rompe: campanita afinada segun la cadena + astillas. */
  static playGlass(chain: number): void {
    const now = performance.now();
    if (now - lastGlass < 22) return;
    lastGlass = now;
    const f = note(chain - 1);
    tone("sine", f, f, 0.1, 0.32);
    tone("sine", f * 2.76, f * 2.76, 0.035, 0.18);
    tone("sine", f * 5.4, f * 5.4, 0.018, 0.09);
    noise("highpass", 5200, 0.05, 0.1);
  }

  static playCrack(): void {
    noise("bandpass", 2600, 0.14, 0.06);
    tone("triangle", 920, 640, 0.07, 0.1);
  }

  static playIron(): void {
    tone("square", 310, 300, 0.025, 0.14);
    tone("sine", 842, 842, 0.05, 0.22);
  }

  static playExplosion(): void {
    noise("lowpass", 900, 0.32, 0.45);
    tone("sine", 150, 38, 0.3, 0.42);
  }

  static playPaddle(): void {
    tone("triangle", 250, 175, 0.16, 0.11);
    tone("sine", 500, 500, 0.04, 0.1);
  }

  static playWall(): void {
    tone("sine", 320, 280, 0.045, 0.05);
  }

  static playPower(): void {
    [0, 2, 4, 5].forEach((n, i) => tone("sine", note(n), note(n), 0.08, 0.28, i * 0.055));
  }

  static playCandleOut(): void {
    tone("triangle", 392, 130, 0.16, 0.5);
    noise("lowpass", 1400, 0.07, 0.35);
  }

  static playWaveClear(): void {
    // Acorde de organo que se abre.
    [0, 2, 3, 5, 7].forEach((n, i) => {
      tone("triangle", note(n) / 2, note(n) / 2, 0.06, 1.1, i * 0.07);
      tone("sine", note(n), note(n), 0.035, 0.9, i * 0.07);
    });
  }

  static playLose(): void {
    [392, 330, 262, 196].forEach((f, i) => tone("triangle", f, f * 0.985, 0.13, 0.6, i * 0.16));
  }
}
