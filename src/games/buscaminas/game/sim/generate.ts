import { Board, buildNeighbors } from "./Board";
import { solvable } from "./solver";

export type Rng = () => number;

/** mulberry32: chico, parejo y con semilla (en sala todos generan el mismo tablero). */
export function seededRng(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a: de un texto a una semilla. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export interface Layout {
  mines: number[];
  /** Intentos que llevo. */
  tries: number;
  /** false = no salio ninguno sin adivinar y este puede pedir una apuesta. */
  noGuess: boolean;
}

/**
 * Sortea minas hasta dar con un tablero que se pueda despejar entero razonando desde
 * `start`, que ademas nunca tiene minas alrededor (abre una zona). Perder porque la
 * ultima jugada era 50 y 50 no es perder: por eso se descartan.
 *
 * El corte es por cantidad de intentos y no por tiempo, para que con la misma semilla
 * todas las maquinas lleguen al mismo tablero.
 */
export function generate(
  cols: number,
  rows: number,
  mineTotal: number,
  start: number,
  rng: Rng,
  maxTries: number,
): Layout {
  const safe = new Set([start, ...buildNeighbors(cols, rows)[start]]);
  const pool: number[] = [];
  for (let i = 0; i < cols * rows; i++) if (!safe.has(i)) pool.push(i);

  let mines: number[] = [];
  for (let tries = 1; tries <= maxTries; tries++) {
    for (let k = 0; k < mineTotal; k++) {
      const j = k + Math.floor(rng() * (pool.length - k));
      [pool[k], pool[j]] = [pool[j], pool[k]];
    }
    mines = pool.slice(0, mineTotal);
    const board = new Board(cols, rows, mineTotal);
    board.plant(mines);
    if (solvable(board, start)) return { mines, tries, noGuess: true };
  }
  return { mines, tries: maxTries, noGuess: false };
}
