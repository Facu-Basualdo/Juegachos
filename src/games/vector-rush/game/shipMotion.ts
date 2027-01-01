import { HUMAN_MARGIN, PLAYER_MOVE_SPEED, PLAYER_SMOOTHING } from "./constants";

/** Posicion y velocidad de la nave en un eje. */
export interface AxisState {
  pos: number;
  vel: number;
}

/**
 * Avanza un eje `dt` segundos hacia la velocidad pedida. Es la solucion exacta de
 * v' = k (objetivo - v), asi que da lo mismo a 30 que a 165 Hz.
 */
export function stepAxis(s: AxisState, dir: number, dt: number, limit: number): void {
  const target = dir * PLAYER_MOVE_SPEED;
  const decay = Math.exp(-PLAYER_SMOOTHING * dt);
  s.pos += target * dt + ((s.vel - target) * (1 - decay)) / PLAYER_SMOOTHING;
  s.vel = target + (s.vel - target) * decay;
  if (s.pos > limit || s.pos < -limit) {
    s.pos = s.pos > 0 ? limit : -limit;
    s.vel = 0;
  }
}

/**
 * Cuanto se puede pedir que se corra la nave en `interval` segundos. Parte del peor
 * caso (venia a fondo para el otro lado: la inercia se come 2 / PLAYER_SMOOTHING) y
 * encima descuenta el margen humano.
 */
export function reachIn(interval: number): number {
  return Math.max(0, PLAYER_MOVE_SPEED * (interval - 2 / PLAYER_SMOOTHING - HUMAN_MARGIN));
}
