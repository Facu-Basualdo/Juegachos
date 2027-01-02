import {
  CEIL_Y,
  DEEP,
  FLOOR_Y,
  SPIKE_FORGIVE_X,
  SPIKE_FORGIVE_Y,
  SPIKE_H,
  STEPS_PER_SEC,
  SUB,
} from "./constants.ts";
import { CHUNKS, OPENING, type ChunkDef } from "./chunks.ts";
import { Rng } from "./rng.ts";
import { pxAt } from "./track.ts";

/** Que es cada solido. La simulacion no lo mira: es para el dibujo. */
export const KIND_FLOOR = 0;
export const KIND_CEIL = 1;
export const KIND_BLOCK_FLOOR = 2;
export const KIND_BLOCK_CEIL = 3;
export const KIND_SLAB = 4;
export const KIND_MOVER = 5;

/** Los tramos se achican de 100% a esto a medida que sube la dificultad. */
const SCALE_MIN = 76;
/** Un nivel de dificultad cada 11 s. */
export const TIER_STEPS = 11 * STEPS_PER_SEC;
export const TIER_MAX = 5;

/**
 * El recorrido: tramos disenados a mano (`chunks.ts`) encadenados por la semilla.
 *
 * Se guarda en arreglos tipados que se REUTILIZAN entre partidas (reiniciar es
 * poner los contadores en cero) y no se poda nunca: en sala, el que perdio puede
 * estar mirando a alguien que viene mas atras.
 *
 * Los tramos se miden en PASOS. Al ubicar uno que empieza en el paso `n0`, un
 * borde en `t` va a la x donde el gato esta en el paso `n0 + t`: el tramo se
 * estira solo con la velocidad y los tiempos de reaccion quedan intactos.
 */
export class Course {
  // --- Solidos ---
  solidCount = 0;
  x0 = new Int32Array(1024);
  x1 = new Int32Array(1024);
  /** Bordes de arriba y de abajo (px). En los moviles, su posicion media. */
  y0 = new Int32Array(1024);
  y1 = new Int32Array(1024);
  kind = new Uint8Array(1024);
  /** Plataformas moviles: amplitud (px), periodo (pasos) y fase. */
  amp = new Int32Array(1024);
  period = new Int32Array(1024);
  phase = new Int32Array(1024);

  // --- Pinches ---
  spikeCount = 0;
  sx0 = new Int32Array(512);
  sx1 = new Int32Array(512);
  /** Superficie donde estan clavados y hacia donde apuntan (-1 arriba, 1 abajo). */
  sy = new Int32Array(512);
  sdir = new Int8Array(512);

  // --- Tramos: donde empieza cada uno y que solidos / pinches le tocan ---
  chunkCount = 0;
  chunkX = new Int32Array(256);
  chunkStep = new Int32Array(256);
  chunkSolid = new Int32Array(256);
  chunkSpike = new Int32Array(256);
  chunkId = new Int16Array(256);

  seed = 0;
  private readonly rng = new Rng();
  private endStep = 0;
  private last = -1;
  private last2 = -1;
  private readonly pool = new Int16Array(CHUNKS.length);

  reset(seed: number): void {
    this.seed = seed >>> 0;
    this.rng.reset(this.seed);
    this.solidCount = 0;
    this.spikeCount = 0;
    this.chunkCount = 0;
    this.last = -1;
    this.last2 = -1;
    // La terraza de largada arranca bien atras: ahi esperan los rivales.
    this.endStep = 0;
    this.place(OPENING, -1, 100, false);
  }

  /** Genera tramos hasta cubrir el paso `n`. */
  ensure(n: number): void {
    while (this.endStep <= n) this.addNext();
  }

  /** Primer paso que todavia no tiene recorrido. */
  get coveredStep(): number {
    return this.endStep;
  }

  /** Tramo que contiene la x (px), buscando desde `from`. */
  chunkAt(px: number, from: number): number {
    let c = from;
    while (c + 1 < this.chunkCount && this.chunkX[c + 1] <= px) c++;
    while (c > 0 && this.chunkX[c] > px) c--;
    return c;
  }

  solidEnd(c: number): number {
    return c + 1 < this.chunkCount ? this.chunkSolid[c + 1] : this.solidCount;
  }

  spikeEnd(c: number): number {
    return c + 1 < this.chunkCount ? this.chunkSpike[c + 1] : this.spikeCount;
  }

  /** Cuanto se corrio (subpixeles) la plataforma `i` en el paso `n`: onda triangular. */
  moverOffset(i: number, n: number): number {
    const amp = this.amp[i];
    if (amp === 0) return 0;
    const period = this.period[i];
    const half = period / 2;
    let t = (n + this.phase[i]) % period;
    if (t < 0) t += period;
    const tri = t < half ? t : period - t;
    return Math.floor((2 * amp * SUB * tri) / half) - amp * SUB;
  }

  /** Coloca un tramo suelto (para el script que los valida de a uno). */
  placeSingle(def: ChunkDef, startStep: number, scale: number, mirror: boolean): void {
    this.solidCount = 0;
    this.spikeCount = 0;
    this.chunkCount = 0;
    this.endStep = startStep;
    this.place(def, 0, scale, mirror);
  }

  static tierAt(n: number): number {
    return Math.min(TIER_MAX, Math.floor(n / TIER_STEPS));
  }

  static scaleAt(n: number): number {
    const top = TIER_STEPS * (TIER_MAX + 1);
    return 100 - Math.floor(((100 - SCALE_MIN) * Math.min(n, top)) / top);
  }

  private addNext(): void {
    const n = this.endStep;
    const tier = Course.tierAt(n);
    let count = 0;
    for (let i = 0; i < CHUNKS.length; i++) {
      const c = CHUNKS[i];
      if (tier < c.from || tier > c.to || i === this.last || i === this.last2) continue;
      this.pool[count++] = i;
    }
    const pick = this.pool[this.rng.int(count)];
    const mirror = this.rng.int(2) === 1;
    this.last2 = this.last;
    this.last = pick;
    this.place(CHUNKS[pick], pick, Course.scaleAt(n), mirror);
  }

  private place(def: ChunkDef, id: number, scale: number, mirror: boolean): void {
    const start = this.endStep;
    const at = (t: number): number => pxAt(start + Math.floor((t * scale) / 100));

    if (this.chunkCount === this.chunkX.length) this.growChunks();
    const c = this.chunkCount++;
    this.chunkX[c] = pxAt(start);
    this.chunkStep[c] = start;
    this.chunkSolid[c] = this.solidCount;
    this.chunkSpike[c] = this.spikeCount;
    this.chunkId[c] = id;

    for (const f of def.floor) {
      // La largada se extiende hacia atras: es lo unico que hay antes de x = 0.
      const x0 = id === -1 && f[0] === 0 ? -1400 : at(f[0]);
      this.solid(x0, at(f[1]), f[2] ?? FLOOR_Y, DEEP, KIND_FLOOR, mirror);
    }
    for (const k of def.ceil) {
      const x0 = id === -1 && k[0] === 0 ? -1400 : at(k[0]);
      this.solid(x0, at(k[1]), -DEEP, k[2] ?? CEIL_Y, KIND_CEIL, mirror);
    }
    for (const b of def.blocks ?? []) {
      const base = b[3] ?? (b[2] > 0 ? FLOOR_Y : CEIL_Y);
      // Alto positivo: chimenea parada en el piso; negativo: tanque colgado del techo.
      if (b[2] > 0) this.solid(at(b[0]), at(b[1]), base - b[2], base, KIND_BLOCK_FLOOR, mirror);
      else this.solid(at(b[0]), at(b[1]), base, base - b[2], KIND_BLOCK_CEIL, mirror);
    }
    for (const s of def.slabs ?? []) {
      this.solid(at(s[0]), at(s[1]), s[2] - 9, s[2] + 9, KIND_SLAB, mirror);
    }
    for (const m of def.movers ?? []) {
      const i = this.solid(at(m[0]), at(m[1]), m[2] - 9, m[2] + 9, KIND_MOVER, mirror);
      this.amp[i] = m[3];
      this.period[i] = m[4];
      // La fase se mide desde que el gato entra al tramo: llega siempre igual.
      this.phase[i] = (m[5] ?? 0) - start + (mirror ? m[4] / 2 : 0);
    }
    for (const s of def.spikes ?? []) this.spike(at(s[0]), at(s[1]), s[2], s[3], mirror);

    this.endStep = start + Math.floor((def.len * scale) / 100);
  }

  private solid(x0: number, x1: number, y0: number, y1: number, kind: number, mirror: boolean): number {
    if (this.solidCount === this.x0.length) this.growSolids();
    const i = this.solidCount++;
    this.x0[i] = x0;
    this.x1[i] = x1;
    this.y0[i] = mirror ? -y1 : y0;
    this.y1[i] = mirror ? -y0 : y1;
    this.kind[i] = mirror && kind < KIND_SLAB ? kind ^ 1 : kind;
    this.amp[i] = 0;
    this.period[i] = 2;
    this.phase[i] = 0;
    return i;
  }

  private spike(x0: number, x1: number, y: number, dir: number, mirror: boolean): void {
    if (this.spikeCount === this.sx0.length) this.growSpikes();
    const i = this.spikeCount++;
    this.sx0[i] = x0;
    this.sx1[i] = x1;
    this.sy[i] = mirror ? -y : y;
    this.sdir[i] = mirror ? -dir : dir;
  }

  /** True si la caja (px en subpixeles) toca los pinches `i`. */
  spikeHits(i: number, left: number, right: number, top: number, bottom: number): boolean {
    if (right <= (this.sx0[i] + SPIKE_FORGIVE_X) * SUB) return false;
    if (left >= (this.sx1[i] - SPIKE_FORGIVE_X) * SUB) return false;
    const h = SPIKE_H - SPIKE_FORGIVE_Y;
    const y = this.sy[i];
    const y0 = this.sdir[i] < 0 ? y - h : y;
    const y1 = this.sdir[i] < 0 ? y : y + h;
    return bottom > y0 * SUB && top < y1 * SUB;
  }

  private growSolids(): void {
    const n = this.x0.length * 2;
    this.x0 = copyInto(new Int32Array(n), this.x0);
    this.x1 = copyInto(new Int32Array(n), this.x1);
    this.y0 = copyInto(new Int32Array(n), this.y0);
    this.y1 = copyInto(new Int32Array(n), this.y1);
    this.kind = copyInto(new Uint8Array(n), this.kind);
    this.amp = copyInto(new Int32Array(n), this.amp);
    this.period = copyInto(new Int32Array(n), this.period);
    this.phase = copyInto(new Int32Array(n), this.phase);
  }

  private growSpikes(): void {
    const n = this.sx0.length * 2;
    this.sx0 = copyInto(new Int32Array(n), this.sx0);
    this.sx1 = copyInto(new Int32Array(n), this.sx1);
    this.sy = copyInto(new Int32Array(n), this.sy);
    this.sdir = copyInto(new Int8Array(n), this.sdir);
  }

  private growChunks(): void {
    const n = this.chunkX.length * 2;
    this.chunkX = copyInto(new Int32Array(n), this.chunkX);
    this.chunkStep = copyInto(new Int32Array(n), this.chunkStep);
    this.chunkSolid = copyInto(new Int32Array(n), this.chunkSolid);
    this.chunkSpike = copyInto(new Int32Array(n), this.chunkSpike);
    this.chunkId = copyInto(new Int16Array(n), this.chunkId);
  }
}

function copyInto<T extends Int32Array | Int16Array | Int8Array | Uint8Array>(to: T, from: T): T {
  to.set(from);
  return to;
}
