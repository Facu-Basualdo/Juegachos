import { formatClock } from "../../shared/scoring-core";

/**
 * Niveles y codificacion del puntaje. Modulo hoja: lo importan el `meta.ts` (que lo
 * lee la landing, las salas y el build) y el juego, asi que aca no va nada del DOM.
 */

export type LevelId = "facil" | "medio" | "experto";

export interface Level {
  id: LevelId;
  name: string;
  cols: number;
  rows: number;
  mines: number;
}

/** Las medidas del Buscaminas de Windows. */
export const LEVELS: Record<LevelId, Level> = {
  facil: { id: "facil", name: "Principiante", cols: 9, rows: 9, mines: 10 },
  medio: { id: "medio", name: "Intermedio", cols: 16, rows: 16, mines: 40 },
  experto: { id: "experto", name: "Experto", cols: 30, rows: 16, mines: 99 },
};

export const LEVEL_IDS = Object.keys(LEVELS) as LevelId[];

/** En sala juegan todos el mismo nivel: el unico que entra entero en un celu. */
export const ROOM_LEVEL: LevelId = "facil";

/**
 * Puntaje: centesimas de segundo, menor es mejor. En sala tambien hay que ordenar a
 * los que NO despejaron el tablero (explotaron o se quedaron sin tiempo): van detras de
 * cualquier tiempo posible, y entre ellos gana el que menos casillas dejo sin abrir.
 * Se guarda como UNFINISHED_BASE + milesimas pendientes, siempre por debajo del tope de
 * 1e9 que pone la base.
 */
const UNFINISHED_BASE = 500_000_000;

export function encodeTime(seconds: number): number {
  return Math.min(Math.max(0, Math.round(seconds * 100)), UNFINISHED_BASE - 1);
}

/** `cleared` de 0 a 1: que parte de las casillas sin mina quedo abierta. */
export function encodeUnfinished(cleared: number): number {
  const pending = 1 - Math.min(1, Math.max(0, cleared));
  return UNFINISHED_BASE + Math.round(pending * 1000);
}

export function formatResult(score: number): string {
  if (score < UNFINISHED_BASE) return formatClock(score);
  const pending = (score - UNFINISHED_BASE) / 1000;
  return `despejó ${Math.floor((1 - pending) * 100)}%`;
}
