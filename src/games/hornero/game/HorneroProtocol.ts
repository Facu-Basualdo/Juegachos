// Duplicado de server/src/protocol.ts (prefijo `hr:`): si cambia uno, cambiar los dos.

/**
 * Mapa compartido: el BARRO, la COMIDA y los BICHOS son del server; cada cliente mueve
 * su propio hornero y juzga su propio choque (ver `games/hornero.ts`).
 */
export type HrPhase = "waiting" | "preroll" | "playing" | "over";

/** Se difunde en cada cambio y una vez por segundo. */
export interface HrState {
  phase: HrPhase;
  /** Ms para largar ("preroll") o para el tope ("playing"). */
  msLeft: number;
  /** Por asiento: sigue en juego, puntaje, y conectado ahora mismo. */
  alive: boolean[];
  scores: number[];
  on: boolean[];
}

export interface HrInit extends HrState {
  /** Asiento propio, o -1 si no se esta jugando. */
  seat: number;
  seats: string[];
  seed: number;
  /** Con que mapa arranca la ronda. */
  shift: number;
  level: number;
  /** Donde esta el hornero propio (vuelve ahi despues de un F5). */
  x: number;
  y: number;
}

/** Snapshot a 20 Hz. Posiciones en centesimas de celda. */
export interface HrSnap {
  /** Reloj de la simulacion, en segundos. */
  t: number;
  level: number;
  /** El patio quedo limpio: en un momento cambia el mapa. */
  clear: boolean;
  /** Segundos de luz que quedan. */
  day: number;
  /** Segundos de siesta que quedan. */
  siesta: number;
  /** Asiento al que persigue Don Overo, o -1. */
  target: number;
  /** Barro: un bit por celda, en hex. */
  mud: string;
  /** [tipo, modo, dir, x, y, extra, ...] */
  foes: number[];
  /** [id, tipo, x, y, extra, ...] */
  foods: number[];
  /** [tipo, x, y, segundos] o vacio. */
  power: number[];
  /** [x, y, dir, vivo, ...] por asiento. */
  birds: number[];
}
