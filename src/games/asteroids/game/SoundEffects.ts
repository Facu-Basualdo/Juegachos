import { SOUND_VOLUME } from "./constants";
import type { PowerKind } from "./constants";

/**
 * Sonido sintetizado, seco y electrico como el gabinete. Todo pasa por un compresor,
 * asi una cadena de estallidos no satura. El empuje es un ruido continuo con volumen.
 */
let ctx: AudioContext | null = null;
let out: GainNode;
let noise: AudioBuffer;
let thrustGain: GainNode;
let sirenGain: GainNode;

function audio(): AudioContext | null {
  if (!ctx) {
    if (!window.AudioContext) return null;
    ctx = new AudioContext();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 6;
    comp.connect(ctx.destination);
    out = ctx.createGain();
    out.gain.value = SOUND_VOLUME;
    out.connect(comp);

    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    const rumble = ctx.createBufferSource();
    rumble.buffer = noise;
    rumble.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 210;
    thrustGain = ctx.createGain();
    thrustGain.gain.value = 0;
    rumble.connect(low).connect(thrustGain).connect(out);
    rumble.start();

    // Sirena del platillo: dos tonos que se persiguen.
    const siren = ctx.createOscillator();
    siren.type = "triangle";
    siren.frequency.value = 430;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 3.1;
    const depth = ctx.createGain();
    depth.gain.value = 105;
    lfo.connect(depth).connect(siren.frequency);
    sirenGain = ctx.createGain();
    sirenGain.gain.value = 0;
    siren.connect(sirenGain).connect(out);
    siren.start();
    lfo.start();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(type: OscillatorType, from: number, to: number, time: number, vol: number, delay = 0): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + time);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + time + 0.02);
}

function burst(filter: BiquadFilterType, from: number, to: number, time: number, vol: number, q = 0.8): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noise;
  const f = c.createBiquadFilter();
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + time);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.3, time + 0.05);
}

export const SoundEffects = {
  /** Cuenta 3 / 2 / 1 / YA: el mismo blip que los demas juegos. */
  playCountdownTick(): void {
    const c = audio();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.connect(gain).connect(c.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(750, now);
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.start(now);
    osc.stop(now + 0.05);
  },

  /** Volumen continuo del motor y de la sirena (0..1). Se llama una vez por cuadro. */
  setLoops(thrust: boolean, siren: boolean): void {
    if (!ctx) return;
    thrustGain.gain.setTargetAtTime(thrust ? 0.75 : 0, ctx.currentTime, 0.05);
    sirenGain.gain.setTargetAtTime(siren ? 0.05 : 0, ctx.currentTime, 0.12);
  },

  playShot(weapon: "normal" | "triple" | "ray"): void {
    if (weapon === "ray") {
      tone("sawtooth", 1500, 180, 0.24, 0.16);
      burst("bandpass", 3200, 700, 0.2, 0.22, 2);
      return;
    }
    tone("square", weapon === "triple" ? 1150 : 920, 190, 0.11, 0.1);
    if (weapon === "triple") tone("square", 1480, 300, 0.1, 0.06);
  },

  playRock(size: number): void {
    const k = [0, 0.22, 0.34, 0.55, 1][size];
    burst("lowpass", [0, 2400, 1500, 900, 620][size], 70, k, 0.55 + size * 0.1);
    if (size >= 3) tone("triangle", 120, 32, k, 0.5);
    else tone("triangle", size === 1 ? 420 : 260, 70, 0.12, 0.16);
  },

  playHit(): void {
    burst("bandpass", 1800, 900, 0.07, 0.35, 3);
    tone("square", 310, 190, 0.07, 0.07);
  },

  playBump(force: number): void {
    tone("sine", 130, 55, 0.09, Math.min(0.2, force / 900));
  },

  playEnemyBreak(): void {
    burst("bandpass", 2600, 240, 0.4, 0.5, 1.2);
    tone("sawtooth", 720, 60, 0.38, 0.2);
  },

  playEnemyAim(): void {
    tone("square", 620, 620, 0.06, 0.05);
    tone("square", 620, 620, 0.06, 0.05, 0.16);
  },

  playEnemyShot(): void {
    tone("sine", 340, 560, 0.16, 0.18);
  },

  /** El cazador te marca: tres pitidos que suben, el dash llega con el cuarto. */
  playLock(): void {
    for (let i = 0; i < 3; i++) tone("square", 480 + i * 170, 480 + i * 170, 0.09, 0.08, i * 0.22);
  },

  playDash(): void {
    burst("bandpass", 500, 2600, 0.34, 0.45, 1.4);
  },

  playMineArmed(): void {
    for (let i = 0; i < 6; i++) tone("square", 1050, 1050, 0.045, 0.07, 0.95 * (1 - Math.pow(1 - i / 6, 1.7)));
  },

  playBlast(big: boolean): void {
    burst("lowpass", big ? 2200 : 1500, 50, big ? 0.9 : 0.5, 0.9);
    tone("sine", big ? 190 : 140, 28, big ? 0.8 : 0.45, 0.55);
  },

  playPower(kind: PowerKind): void {
    const notes = kind === "slow" ? [880, 660, 440] : [520, 780, 1040];
    notes.forEach((f, i) => tone("triangle", f, f * 1.01, 0.16, 0.2, i * 0.07));
  },

  playPowerEnd(): void {
    tone("triangle", 520, 260, 0.18, 0.1);
  },

  playShield(broke: boolean): void {
    tone("sine", broke ? 900 : 620, broke ? 140 : 480, broke ? 0.4 : 0.1, 0.22);
    if (broke) burst("highpass", 3000, 1200, 0.25, 0.3);
  },

  playShipBreak(): void {
    burst("lowpass", 3000, 60, 1.1, 0.9);
    tone("sawtooth", 420, 38, 0.9, 0.3);
    tone("sine", 160, 30, 1, 0.5);
  },

  playRespawn(): void {
    tone("sine", 180, 760, 0.3, 0.14);
  },

  playWave(): void {
    tone("triangle", 196, 196, 0.22, 0.16);
    tone("triangle", 294, 294, 0.3, 0.16, 0.13);
  },

  playWaveClear(): void {
    [392, 523, 659, 784].forEach((f, i) => tone("triangle", f, f, 0.2, 0.15, i * 0.08));
  },

  /** El latido clasico: dos golpes que se alternan, cada vez mas rapido. */
  playBeat(high: boolean): void {
    tone("triangle", high ? 82 : 68, high ? 58 : 48, 0.13, 0.34);
  },
};
