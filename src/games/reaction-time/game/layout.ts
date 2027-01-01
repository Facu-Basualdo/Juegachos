import { TOTAL_ROUNDS } from "./constants";

export interface Rect { x: number; y: number; w: number; h: number }

/** Donde va cada pieza de la escena. Lo comparten el canvas y el DOM (por variables CSS). */
export interface Layout {
  w: number;
  h: number;
  narrow: boolean;
  /** La viga con el tablero de los cinco tiempos. */
  beam: Rect;
  /** Centro de cada semaforo (alineado con su casillero del tablero). */
  lanes: number[];
  podW: number;
  podY: number;
  podH: number;
  /** Lentes redondas por semaforo: mas en pantallas altas. */
  rounds: number;
  /** El cartel luminoso apoyado en la pista. */
  sign: Rect;
  horizon: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export const LENS_PITCH = 0.84;
/** Alto del semaforo sin las lentes redondas, en anchos. */
const POD_BASE = 1.14;
/** Margen interno del tablero (el CSS usa el mismo). */
const BEAM_PAD = 8;

export function computeLayout(w: number, h: number): Layout {
  const narrow = w < 720;
  const beamW = narrow ? w - 16 : Math.min(900, w - 48, h * 1.2);
  // Abajo del boton "menu" y de la tira de la sala.
  const beam: Rect = {
    x: (w - beamW) / 2,
    y: w <= 1023 ? 52 : 40,
    w: beamW,
    h: narrow ? 74 : clamp(h * 0.125, 78, 104),
  };
  const cell = (beamW - BEAM_PAD * 2) / TOTAL_ROUNDS;
  const lanes = Array.from({ length: TOTAL_ROUNDS }, (_, i) => beam.x + BEAM_PAD + cell * (i + 0.5));

  const podY = beam.y + beam.h + (narrow ? 12 : 18);
  const room = h * (narrow ? 0.56 : 0.62) - podY;
  const podW = Math.min(cell * 0.84, room / (POD_BASE + LENS_PITCH * 2), 140);
  const rounds = clamp(Math.floor((room / podW - POD_BASE) / LENS_PITCH + 0.01), 2, 4);
  const podH = podW * (POD_BASE + LENS_PITCH * rounds);

  const signW = Math.min(w - 32, narrow ? 380 : 640);
  const signH = narrow ? clamp(h * 0.18, 112, 156) : clamp(h * 0.2, 112, 172);
  const podEnd = podY + podH;
  const sign: Rect = {
    x: (w - signW) / 2,
    y: podEnd + Math.max(14, (h - podEnd - signH) * 0.38),
    w: signW,
    h: signH,
  };
  return { w, h, narrow, beam, lanes, podW, podY, podH, rounds, sign, horizon: h * 0.5 };
}
