import {
  COLUMN_WIDTH,
  GAP_MIN,
  GAP_START,
  RAMP_COLUMNS,
  SPACING_MAX,
  SPACING_START,
  SPEED_MAX,
  SPEED_START,
} from "../constants";

/** Curva de dificultad: sube rapido al principio y se aplana contra un techo humano. */
const ramp = (n: number): number => 1 - Math.exp(-n / RAMP_COLUMNS);

export const speedAt = (n: number): number => SPEED_START + (SPEED_MAX - SPEED_START) * ramp(n);
export const gapAt = (n: number): number => GAP_START + (GAP_MIN - GAP_START) * ramp(n);
export const spacingAt = (n: number): number =>
  SPACING_START + (SPACING_MAX - SPACING_START) * ramp(n);

/**
 * Cuanto puede cambiar la altura del hueco entre dos columnas separadas `dx`. Sale
 * del tiempo de aire entre una y otra: aleteando comodo (4 por segundo) se suben unas
 * 320 unidades por segundo; se pide bastante menos para dejar aire a una persona.
 */
export function maxDelta(dx: number, speed: number): number {
  const airTime = Math.max(0, dx - COLUMN_WIDTH) / speed;
  return Math.min(190, 12 + airTime * 185);
}
