/**
 * - `isla`: suelo firme.
 * - `hongo`: rebota el doble; el salto pasa por encima de la fila siguiente.
 * - `laja`: se rompe al pisarla y se lleva a la de adelante de su misma hilera.
 * - `balsa`: va y viene de costado.
 * - `zarza`: puas, no se pisa.
 */
export type TileKind = "isla" | "hongo" | "laja" | "balsa" | "zarza";

export interface Tile {
  kind: TileKind;
  /** Centro lateral (de una balsa, el centro de su vaiven). */
  x: number;
  /** Medio ancho. */
  half: number;
  /** Vaiven: x + amp * sin(omega * t + phase). En las demas amp es 0. */
  amp: number;
  omega: number;
  phase: number;
  /** Hilera de una laja (las de la misma hilera caen de a dos); -1 en las demas. */
  column: number;
  /** Semilla de aspecto (variante, giro), 0..1. */
  look: number;
  // --- Estado de la partida ---
  /** Segundo en que la pisaron, o -1. */
  landedAt: number;
  /** Segundo en que se empezo a caer, o -1. */
  brokenAt: number;
}

export interface Gem {
  /** Segundo en que la bola pasa por ella. */
  t: number;
  x: number;
  y: number;
  /** Isla que la lleva (sigue su vaiven), o null si esta en el aire. */
  tile: Tile | null;
  taken: boolean;
}

export interface Row {
  index: number;
  /** Segundo exacto en que se pisa esta fila. */
  t: number;
  /** Metros desde la largada. */
  z: number;
  tiles: Tile[];
  gems: Gem[];
  pattern: string;
}

/** Posicion lateral de una isla en el segundo `t`. */
export function tileX(tile: Tile, t: number): number {
  return tile.amp === 0 ? tile.x : tile.x + tile.amp * Math.sin(tile.omega * t + tile.phase);
}
