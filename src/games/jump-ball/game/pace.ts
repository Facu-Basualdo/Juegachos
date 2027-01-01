import {
  DIFFICULTY_TAU,
  HOP_CREEP,
  HOP_CREEP_FROM,
  HOP_FLOOR,
  HOP_SETTLED,
  HOP_START,
  HOP_TAU,
  LOAD_EASY,
  LOAD_HARD,
  SPEED_START,
  SPEED_TAU,
  SPEED_TOP,
} from "./constants";

/**
 * El ritmo de la partida, como funciones puras del tiempo. El jugador no controla el
 * avance, asi que el segundo exacto en que pisa cada fila se conoce de antemano: es lo
 * que le permite al generador comprobar cada salto con la velocidad real de ese momento.
 */

/** Cuanto dura un salto normal que empieza en el segundo `t`. */
export function hopTime(t: number): number {
  const base = HOP_SETTLED + (HOP_START - HOP_SETTLED) * Math.exp(-t / HOP_TAU);
  return Math.max(HOP_FLOOR, base - Math.max(0, t - HOP_CREEP_FROM) * HOP_CREEP);
}

export function speedAt(t: number): number {
  return SPEED_TOP - (SPEED_TOP - SPEED_START) * Math.exp(-t / SPEED_TAU);
}

/** Metros recorridos en el segundo `t` (la integral exacta de `speedAt`). */
export function distanceAt(t: number): number {
  return SPEED_TOP * t - (SPEED_TOP - SPEED_START) * SPEED_TAU * (1 - Math.exp(-t / SPEED_TAU));
}

/** 0 al empezar, tiende a 1: la usan los patrones para elegir y apretarse. */
export function difficultyAt(t: number): number {
  return 1 - Math.exp(-t / DIFFICULTY_TAU);
}

/** Fraccion maxima del salto que puede pedir un cruce lateral en el segundo `t`. */
export function loadLimit(t: number): number {
  return LOAD_EASY + (LOAD_HARD - LOAD_EASY) * difficultyAt(t);
}
