import { CELL, DANGER_FORGIVENESS } from "../constants";

/**
 * Un piso de la torre. Angulos en radianes, en el sistema del anillo: 0 es el frente
 * (+Z) y crecen hacia la derecha (+X), igual que `rotation.y` de Three.js. La pelota
 * no se mueve: esta siempre en el angulo 0 del mundo, o sea en `-rotacion` de la torre.
 */
export interface Arc {
  /** Centro del arco. */
  center: number;
  /** Mitad del ancho. */
  half: number;
}

export interface Danger extends Arc {
  /** Cuanto se corre a cada lado (0 = quieta). */
  amp: number;
  /** Radianes por segundo de la oscilacion. */
  freq: number;
  phase: number;
}

export type PatternId =
  | "inicio"
  | "respiro"
  | "simple"
  | "tubo"
  | "escalera"
  | "zigzag"
  | "barrido"
  | "giro"
  | "ruleta";

export interface FloorSpec {
  index: number;
  pattern: PatternId;
  gaps: Arc[];
  dangers: Danger[];
  /** Giro propio del anillo, rad/s (0 = fijo a la torre). */
  spin: number;
}

export const Surface = { Gap: 0, Solid: 1, Danger: 2 } as const;
export type Surface = (typeof Surface)[keyof typeof Surface];

const TAU = Math.PI * 2;

/** Lleva un angulo a [-PI, PI). */
export function wrapAngle(a: number): number {
  return a - TAU * Math.floor((a + Math.PI) / TAU);
}

export function ringOffset(floor: FloorSpec, time: number): number {
  return floor.spin === 0 ? 0 : floor.spin * time;
}

export function dangerCenter(danger: Danger, time: number): number {
  return danger.amp === 0
    ? danger.center
    : danger.center + danger.amp * Math.sin(danger.phase + danger.freq * time);
}

/** Que hay en el angulo `local` (sistema de la torre) de este piso en ese instante. */
export function surfaceAt(floor: FloorSpec, local: number, time: number): Surface {
  const a = local - ringOffset(floor, time);
  for (const gap of floor.gaps) {
    if (Math.abs(wrapAngle(a - gap.center)) < gap.half) return Surface.Gap;
  }
  for (const danger of floor.dangers) {
    if (Math.abs(wrapAngle(a - dangerCenter(danger, time))) < danger.half - DANGER_FORGIVENESS) {
      return Surface.Danger;
    }
  }
  return Surface.Solid;
}

/** Distancia (en radianes) de un angulo del anillo al borde del hueco mas cercano. */
export function distanceToGap(floor: FloorSpec, ringAngle: number): number {
  let best = Math.PI;
  for (const gap of floor.gaps) {
    best = Math.min(best, Math.abs(wrapAngle(ringAngle - gap.center)) - gap.half);
  }
  return best;
}

/** Arco que ocupa `cells` celdas empezando en `start`. */
export function cellArc(start: number, cells: number): Arc {
  return { center: wrapAngle((start + cells / 2) * CELL), half: (cells * CELL) / 2 };
}
