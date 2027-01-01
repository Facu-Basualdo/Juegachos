import { HIT_HALF_ANGLE, JUMP_TIME, TURN_SPEED } from "../constants";
import { angleDelta } from "../mathUtils";
import type { Gate, Opening } from "./types";

/** Margen que le queda a cada lado al que apunta bien: el jugador no frena en el milimetro. */
const AIM_MARGIN = 0.07;
/** En cuantos puntos se prueba cada abertura de salida (incluye los dos bordes). */
const SAMPLES = 7;

/** Cuanto hay que girar desde `angle` para quedar comodo adentro de la abertura. */
function turnNeeded(angle: number, opening: Opening): number {
  const room = Math.max(0.02, opening.half - HIT_HALF_ANGLE - AIM_MARGIN);
  return Math.max(0, Math.abs(angleDelta(angle, opening.center)) - room);
}

/**
 * Segundos de maniobra desde `angle` hasta la mejor abertura, girando o saltando y
 * girando (las dos cosas se cuentan en serie, aunque el juego deja hacerlas juntas).
 */
export function maneuverTime(angle: number, openings: readonly Opening[], steering: number): number {
  let best = Infinity;
  for (const o of openings) {
    const turn = turnNeeded(angle, o) / (TURN_SPEED * steering);
    const jump = JUMP_TIME + turnNeeded(angle + Math.PI, o) / (TURN_SPEED * steering);
    best = Math.min(best, turn, jump);
  }
  return best;
}

/**
 * Lo que hace falta entre dos discos en el PEOR caso: desde cualquier punto donde el
 * primero deja pasar (tambien la rendija del premio y el ultimo milimetro del borde).
 * Con eso no hay callejones sin salida: no importa por donde se paso, la que sigue llega.
 */
export function worstManeuver(from: Gate, to: readonly Opening[], steering: number): number {
  let worst = 0;
  for (const o of from.openings) {
    const reach = Math.max(0, o.half - HIT_HALF_ANGLE);
    for (let i = 0; i < SAMPLES; i++) {
      const angle = o.center + reach * ((2 * i) / (SAMPLES - 1) - 1);
      worst = Math.max(worst, maneuverTime(angle, to, steering));
    }
  }
  return worst;
}

/** La esfera (ya del lado que corresponde) entra en alguna abertura del disco en el segundo t. */
export function fits(gate: Gate, angle: number, t: number): Opening | null {
  const shift = gate.spin * (t - gate.time);
  for (const o of gate.openings) {
    if (Math.abs(angleDelta(angle, o.center + shift)) <= o.half - HIT_HALF_ANGLE) return o;
  }
  return null;
}
