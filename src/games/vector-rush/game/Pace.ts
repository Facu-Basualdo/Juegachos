import {
  FREE_LONG_LIMIT,
  FREE_LONG_START,
  FREE_SHORT_LIMIT,
  FREE_SHORT_START,
  INTENSITY_TAU,
  INTERVAL_LIMIT,
  INTERVAL_START,
  PRESSURE_LIMIT,
  PRESSURE_START,
  SPEED_LIMIT,
  SPEED_START,
} from "./constants";

/**
 * La curva de dificultad: funciones puras del tiempo de la corrida. Todas siguen la
 * misma intensidad (0 -> 1, sube rapido el primer minuto y despues suave, sin
 * llegar nunca). La separacion entre campos NO es un parametro: sale de integrar la
 * velocidad sobre el intervalo que se quiere en ese momento.
 */
export function intensityAt(t: number): number {
  return 1 - Math.exp(-t / INTENSITY_TAU);
}

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

export const speedAt = (t: number): number => mix(SPEED_START, SPEED_LIMIT, intensityAt(t));
export const intervalAt = (t: number): number => mix(INTERVAL_START, INTERVAL_LIMIT, intensityAt(t));
export const freeLongAt = (t: number): number => mix(FREE_LONG_START, FREE_LONG_LIMIT, intensityAt(t));
export const freeShortAt = (t: number): number => mix(FREE_SHORT_START, FREE_SHORT_LIMIT, intensityAt(t));
export const pressureAt = (t: number): number => mix(PRESSURE_START, PRESSURE_LIMIT, intensityAt(t));

/** Distancia recorrida hasta `t`: la integral exacta de `speedAt`. */
export function distanceAt(t: number): number {
  return SPEED_LIMIT * t - (SPEED_LIMIT - SPEED_START) * INTENSITY_TAU * intensityAt(t);
}
