let audioCtx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (!audioCtx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) audioCtx = new Ctor();
  }
  return audioCtx;
}

/** Dos segundos de ruido blanco, compartidos por lluvia, goma, pared y viento. */
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noise;
}

function tone(freq: number, type: OscillatorType, peak: number, dur: number, startAt = 0, slideTo = freq): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  const now = ctx.currentTime + startAt;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo !== freq) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.start(now);
  osc.stop(now + dur);
}

/** Soplido de ruido filtrado que barre de una frecuencia a otra. */
function whoosh(from: number, to: number, peak: number, dur: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.1;
  filter.frequency.setValueAtTime(from, now);
  filter.frequency.exponentialRampToValueAtTime(to, now + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peak, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(now);
  src.stop(now + dur);
}

/** Efectos sueltos, sintetizados (Web Audio, sin archivos). */
export class SoundEffects {
  /** Cuenta regresiva: el mismo blip de 750 Hz en todos los juegos. */
  static playCountdownTick(): void {
    tone(750, "sine", 0.08, 0.05);
  }

  static playLap(): void {
    tone(659.25, "triangle", 0.14, 0.12);
    tone(880, "triangle", 0.14, 0.14, 0.1);
  }

  /** Sector: sube si vas ganando, baja si vas perdiendo. */
  static playSplit(ahead: boolean | null): void {
    tone(620, "triangle", 0.07, 0.07);
    if (ahead !== null) tone(ahead ? 830 : 465, "triangle", 0.07, 0.1, 0.07);
  }

  static playFinish(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, "sine", 0.15, 0.3, i * 0.11));
  }

  /** La carga subio a otro nivel: cada uno suena mas agudo y con mas notas. */
  static playCharge(level: number): void {
    for (let i = 0; i < level; i++) tone(520 * Math.pow(1.335, level - 1 + i * 0.4), "square", 0.032, 0.07, i * 0.045);
  }

  static playTurbo(level: number): void {
    whoosh(420, 1500 + level * 900, 0.1 + level * 0.05, 0.3 + level * 0.14);
    tone(90 + level * 15, "sawtooth", 0.06 + level * 0.02, 0.26 + level * 0.08, 0, 240 + level * 70);
  }

  static playBoostPad(): void {
    whoosh(700, 3400, 0.16, 0.42);
    tone(330, "square", 0.04, 0.2, 0, 990);
  }

  static playHit(strength: number): void {
    const k = Math.min(1, strength / 320);
    tone(150, "sine", 0.1 + 0.2 * k, 0.16, 0, 46);
    whoosh(1800, 420, 0.06 + 0.16 * k, 0.14);
  }

  /** Se perdio un derrape cargado. */
  static playLost(): void {
    tone(330, "square", 0.04, 0.16, 0, 150);
  }
}

/**
 * Sonido continuo del auto: motor con cambios, goma que chilla, roce contra la pared y
 * viento (turbo y rebufo). Los nodos viven toda la pagina; lo que cambia son las
 * ganancias, siempre con rampa para que no haga clics.
 */
export class EngineSound {
  private nodes: {
    ctx: AudioContext;
    master: GainNode;
    oscA: OscillatorNode;
    oscB: OscillatorNode;
    tone: BiquadFilterNode;
    skid: GainNode;
    scrape: GainNode;
    wind: GainNode;
  } | null = null;

  constructor() {
    // Con la pestania tapada no hay cuadros que bajen el volumen: se calla aca.
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.stop();
    });
  }

  private ensure(): NonNullable<typeof this.nodes> | null {
    if (this.nodes) return this.nodes;
    const ctx = getAudioContext();
    if (!ctx) return null;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 3;
    const motor = ctx.createGain();
    motor.gain.value = 0.05;
    filter.connect(motor).connect(master);
    const osc = (type: OscillatorType): OscillatorNode => {
      const o = ctx.createOscillator();
      o.type = type;
      o.connect(filter);
      o.start();
      return o;
    };
    const hiss = (type: BiquadFilterType, freq: number, q: number): GainNode => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(ctx);
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(f).connect(g).connect(master);
      src.start();
      return g;
    };
    this.nodes = {
      ctx,
      master,
      oscA: osc("sawtooth"),
      oscB: osc("square"),
      tone: filter,
      skid: hiss("bandpass", 1150, 4.5),
      scrape: hiss("bandpass", 3100, 1.4),
      wind: hiss("bandpass", 620, 0.7),
    };
    return this.nodes;
  }

  /** speed y slip en px/s; wind de 0 a 1. */
  update(speed: number, throttle: boolean, slip: number, scraping: boolean, wind: number): void {
    const n = this.ensure();
    if (!n) return;
    const now = n.ctx.currentTime;
    const v = Math.abs(speed);
    // Cinco marchas: el tono sube dentro de cada una y cae al pasar.
    const g = Math.min(4, Math.floor(v / 112));
    const rev = Math.min(1.25, (v - g * 112) / 112);
    const hz = 46 + g * 9 + rev * (44 + g * 4);
    n.oscA.frequency.setTargetAtTime(hz, now, 0.035);
    n.oscB.frequency.setTargetAtTime(hz * 0.502, now, 0.035);
    n.tone.frequency.setTargetAtTime(240 + v * 1.5 + (throttle ? 420 : 0), now, 0.06);
    n.skid.gain.setTargetAtTime(slip > 62 ? Math.min(0.13, slip * 0.0004) : 0, now, 0.05);
    n.scrape.gain.setTargetAtTime(scraping ? 0.12 : 0, now, 0.025);
    n.wind.gain.setTargetAtTime(0.012 + wind * 0.1, now, 0.1);
    n.master.gain.setTargetAtTime(1, now, 0.08);
  }

  stop(): void {
    if (!this.nodes) return;
    this.nodes.master.gain.setTargetAtTime(0, this.nodes.ctx.currentTime, 0.12);
  }
}
