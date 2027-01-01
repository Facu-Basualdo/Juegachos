let audioCtx: AudioContext | null = null;

function ctx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const cls =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (cls) audioCtx = new cls();
  }
  if (audioCtx && audioCtx.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

/** Desde donde se escucha algo: `pan` -1 izquierda / 1 derecha, `gain` 0..1. */
export interface Ear {
  pan: number;
  gain: number;
}

function out(c: AudioContext, ear?: Ear): AudioNode {
  if (!ear || typeof c.createStereoPanner !== "function") return c.destination;
  const p = c.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, ear.pan));
  p.connect(c.destination);
  return p;
}

function tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, at = 0, ear?: Ear): void {
  const c = ctx();
  const v = vol * (ear?.gain ?? 1);
  if (!c || v < 0.0008) return;
  const t = c.currentTime + Math.max(0, at);
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(v, t + Math.min(0.01, dur * 0.3));
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(out(c, ear));
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

let noiseBuffer: AudioBuffer | null = null;

function noise(
  dur: number,
  vol: number,
  fromHz: number,
  toHz: number,
  type: BiquadFilterType = "lowpass",
  at = 0,
  ear?: Ear,
  q = 1,
): void {
  const c = ctx();
  const v = vol * (ear?.gain ?? 1);
  if (!c || v < 0.0008) return;
  if (!noiseBuffer) {
    noiseBuffer = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + Math.max(0, at);
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(fromHz, t);
  filter.frequency.exponentialRampToValueAtTime(toHz, t + dur);
  const gain = c.createGain();
  gain.gain.setValueAtTime(v, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(out(c, ear));
  src.start(t, Math.random() * 0.5, dur + 0.02);
}

/**
 * Sonidos de Camaleon, todos sintetizados. La casa esta en silencio (es la hora de la
 * siesta), asi que cada ruido dice algo: los pasos del que busca se oyen venir, el
 * chiflido se oye de donde sale y el corazon late cuando lo tenes encima.
 */
export class SoundEffects {
  /** En el celu el audio arranca recien con un toque: se llama en el primero. */
  static unlock(): void {
    ctx();
  }

  /** Blip del 3 / 2 / 1 / YA, duplicado en todos los juegos del repo. */
  static playCountdownTick(): void {
    tone("sine", 750, 750, 0.05, 0.08);
  }

  // ---------- Pintarse ----------

  /** Gotero. */
  static playPick(): void {
    tone("sine", 380, 920, 0.08, 0.09);
    tone("sine", 1240, 1240, 0.04, 0.03, 0.05);
  }

  /** Pincelada: un roce corto, mas agudo cuanto mas fino el pincel. */
  static playBrush(brush: number): void {
    const hz = [3600, 2400, 1500][brush] ?? 2400;
    noise(0.07, 0.018 + brush * 0.008, hz, hz * 0.7, "bandpass", 0, undefined, 0.8);
  }

  /** Balde (una pieza) o baño entero. */
  static playSplash(big: boolean): void {
    noise(big ? 0.4 : 0.2, big ? 0.14 : 0.08, 1400, 260);
    tone("sine", big ? 210 : 300, big ? 80 : 130, big ? 0.28 : 0.14, 0.1);
  }

  static playUndo(): void {
    tone("triangle", 520, 330, 0.09, 0.07);
  }

  static playTool(): void {
    tone("triangle", 640, 640, 0.035, 0.05);
  }

  /** Las articulaciones de madera al cambiar de pose. */
  static playPose(): void {
    for (let i = 0; i < 3; i++) {
      noise(0.03, 0.12, 1500 - i * 240, 900, "bandpass", i * 0.055, undefined, 3);
      tone("triangle", 330 - i * 40, 220, 0.045, 0.06, i * 0.055);
    }
  }

  /** "Asi no entras aca". */
  static playNope(): void {
    tone("triangle", 180, 150, 0.09, 0.12);
    tone("triangle", 160, 130, 0.11, 0.12, 0.11);
  }

  static playReady(on: boolean): void {
    if (on) [523, 784].forEach((f, i) => tone("triangle", f, f, 0.14, 0.09, i * 0.07));
    else tone("triangle", 440, 330, 0.12, 0.07);
  }

  // ---------- Moverse ----------

  static playJump(): void {
    tone("sine", 190, 330, 0.12, 0.05);
  }

  static playLand(): void {
    noise(0.08, 0.1, 420, 120);
  }

  /** Paso. Los propios, bajitos; los del que busca, segun que tan cerca esta. */
  static playStep(ear?: Ear): void {
    noise(0.055, 0.075, 520, 170, "lowpass", 0, ear);
    tone("sine", 105, 62, 0.07, 0.085, 0, ear);
  }

  // ---------- Buscar ----------

  static playShot(ear?: Ear): void {
    noise(0.09, 0.2, 2600, 500, "bandpass", 0, ear, 0.7);
    tone("sine", 320, 90, 0.11, 0.16, 0, ear);
  }

  static playSplat(ear?: Ear): void {
    noise(0.13, 0.22, 1100, 180, "lowpass", 0, ear);
    tone("sine", 240, 70, 0.09, 0.12, 0, ear);
  }

  /** Gatillo sin bolitas. */
  static playDry(): void {
    noise(0.03, 0.1, 2400, 1800, "bandpass", 0, undefined, 4);
  }

  /** Piedra libre: el golpe en la piedra y tres notas que suben. */
  static playFound(): void {
    noise(0.05, 0.26, 1900, 700, "bandpass", 0, undefined, 2);
    [523, 659, 784, 1047].forEach((f, i) => tone("triangle", f, f, 0.22, 0.12, 0.06 + i * 0.075));
  }

  /** Me encontraron a mi. */
  static playCaught(): void {
    noise(0.16, 0.26, 1200, 160);
    [440, 370, 311, 233].forEach((f, i) => tone("triangle", f, f * 0.97, 0.24, 0.12, 0.08 + i * 0.12));
  }

  /** Chiflido de vereda: "fiu-fiuuu", con el soplido atras. */
  static playWhistle(ear?: Ear): void {
    const c = ctx();
    if (!c) return;
    const vol = 0.17 * (ear?.gain ?? 1);
    if (vol < 0.001) return;
    const to = out(c, ear);
    const t0 = c.currentTime + 0.01;
    for (const [at, dur, a, b, z] of [
      [0, 0.17, 1350, 2250, 2100],
      [0.24, 0.42, 1500, 2350, 1250],
    ] as const) {
      const osc = c.createOscillator();
      const vib = c.createOscillator();
      const depth = c.createGain();
      const gain = c.createGain();
      osc.frequency.setValueAtTime(a, t0 + at);
      osc.frequency.linearRampToValueAtTime(b, t0 + at + dur * 0.45);
      osc.frequency.linearRampToValueAtTime(z, t0 + at + dur);
      vib.frequency.value = 23;
      depth.gain.value = 16;
      vib.connect(depth);
      depth.connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, t0 + at);
      gain.gain.linearRampToValueAtTime(vol, t0 + at + 0.03);
      gain.gain.setValueAtTime(vol, t0 + at + dur * 0.7);
      gain.gain.linearRampToValueAtTime(0.0001, t0 + at + dur);
      osc.connect(gain);
      gain.connect(to);
      osc.start(t0 + at);
      vib.start(t0 + at);
      osc.stop(t0 + at + dur + 0.02);
      vib.stop(t0 + at + dur + 0.02);
      noise(dur, 0.05, b, z, "bandpass", at, ear, 5);
    }
  }

  // ---------- Tension ----------

  /** Dos golpes graves; `level` 0..1. */
  static playHeart(level: number): void {
    const v = 0.1 + level * 0.2;
    tone("sine", 64, 42, 0.13, v);
    tone("sine", 56, 38, 0.15, v * 0.8, 0.17);
  }

  /** Ultimos segundos: el tic del reloj de la cocina. */
  static playTick(odd: boolean): void {
    noise(0.022, 0.11, odd ? 2900 : 2300, 1500, "bandpass", 0, undefined, 5);
  }

  /** Punto y coma: la campanita de la escuela. */
  static playBell(): void {
    for (const [f, v] of [[1318, 0.1], [2637, 0.05], [3520, 0.03]] as const) {
      tone("sine", f, f, 0.9, v);
      tone("sine", f, f, 0.9, v * 0.8, 0.2);
    }
  }

  // ---------- Final ----------

  /** Aparece uno que se salvo. */
  static playSaved(step: number): void {
    const base = 392 * Math.pow(2, (step % 5) / 12);
    [1, 1.25, 1.5, 2].forEach((k, i) => tone("triangle", base * k, base * k, 0.26, 0.09, i * 0.07));
  }

  static playTable(): void {
    [330, 415, 494].forEach((f, i) => tone("triangle", f, f, 0.2, 0.07, i * 0.05));
  }

  static playEnd(won: boolean): void {
    const notes = won ? [523, 659, 784, 1047, 784, 1047] : [392, 494, 587];
    notes.forEach((f, i) => tone("triangle", f, f, 0.26, 0.1, i * 0.11));
  }
}
