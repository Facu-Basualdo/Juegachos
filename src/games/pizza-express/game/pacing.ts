import {
  MAILBOX_INTERVAL_MIN,
  MAILBOX_INTERVAL_START,
  OBSTACLE_INTERVAL_MIN,
  OBSTACLE_INTERVAL_START,
  THROW_MIN_Z,
  THROW_WINDOW_MIN,
  THROW_WINDOW_START,
} from "./constants";

/*
 * El ritmo se define en SEGUNDOS y se pasa a distancia con la velocidad del momento.
 * Definido en distancia, acelerar la calle cambiaba solo cuanto tiempo hay para reaccionar.
 */

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Distancia entre filas de obstaculos. */
export function obstacleSpacing(speed: number, d: number): number {
  return speed * lerp(OBSTACLE_INTERVAL_START, OBSTACLE_INTERVAL_MIN, d);
}

/** Distancia entre clientes. */
export function mailboxSpacing(speed: number, d: number): number {
  return speed * lerp(MAILBOX_INTERVAL_START, MAILBOX_INTERVAL_MIN, d);
}

/** Hasta que distancia llega un tiro: la franja dura siempre un tiempo humano. */
export function throwRange(speed: number, d: number): number {
  return THROW_MIN_Z + speed * lerp(THROW_WINDOW_START, THROW_WINDOW_MIN, d);
}
