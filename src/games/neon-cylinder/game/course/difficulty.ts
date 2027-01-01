/**
 * Curva de dificultad: todo sale del tiempo de partida. Cada valor baja (o sube) rapido
 * el primer minuto y despues sigue moviendose suave, sin llegar a un techo plano.
 */

const V0 = 16;
const V_GAIN = 18;
const V_TAU = 40;
const V_SLOPE = 0.05;

/** Velocidad del tunel (unidades/s) en el segundo t. */
export function speedAt(t: number): number {
  return V0 + V_GAIN * (1 - Math.exp(-t / V_TAU)) + V_SLOPE * t;
}

/** Distancia recorrida hasta el segundo t: la integral exacta de `speedAt`. */
export function distanceAt(t: number): number {
  return V0 * t + V_GAIN * (t - V_TAU * (1 - Math.exp(-t / V_TAU))) + 0.5 * V_SLOPE * t * t;
}

/** Compas: segundos entre dos discos cuando la maniobra es corta. */
export function beatAt(t: number): number {
  return 0.46 + 0.46 * Math.exp(-t / 38) - 0.12 * (1 - Math.exp(-t / 240));
}

/** Tamano de la abertura principal (rad). */
export function openingAt(t: number): number {
  return 0.72 + 0.55 * Math.exp(-t / 45) - 0.14 * (1 - Math.exp(-t / 260));
}

/** Tiempo de reaccion que se le regala al jugador en cada maniobra. */
export function reactionAt(t: number): number {
  return 0.17 + 0.18 * Math.exp(-t / 55);
}

/** Que tan lejos del giro perfecto puede estar el jugador (1 = tecla apretada sin un solo desperdicio). */
export function steeringAt(t: number): number {
  return 0.9 - 0.16 * Math.exp(-t / 60);
}

/** 0 al arrancar, ~0.8 al minuto, 1 a la larga: lo usan los patrones para abrir sus maniobras. */
export function intensityAt(t: number): number {
  return 1 - Math.exp(-t / 38);
}
