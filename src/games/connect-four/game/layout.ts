import { COLS, ROWS } from "./logic";

/** Medidas del juguete en pantalla (px CSS). Todo sale del tamano de una casilla. */
export interface Layout {
  w: number;
  h: number;
  /** Lado de una casilla. */
  c: number;
  /** Panel azul. */
  x: number;
  y: number;
  pw: number;
  ph: number;
  /** Centro de la casilla (fila 0, columna 0). */
  ox: number;
  oy: number;
  /** Base con la traba: de `baseY` a `baseY + baseH`. */
  baseY: number;
  baseH: number;
  /** Donde apoyan las patas. */
  ground: number;
  /** Borde de atras de la mesa. */
  horizon: number;
  /** Alto al que espera la ficha fantasma (centro). */
  ghostY: number;
}

const SIDE = 0.14; // margen lateral del panel
const TOP = 0.3; // borde de arriba, con la ranura
const BOTTOM = 0.1;
const BASE = 0.4;
const LEG = 0.55; // aire entre la base y la mesa
export const POST = 0.26; // ancho de los parantes
const GHOST = 1.0; // lugar para la ficha fantasma

/** `top` y `bottom` son los margenes que ocupan los carteles. */
export function computeLayout(w: number, h: number, top: number, bottom: number): Layout {
  const wide = COLS + SIDE * 2 + POST * 2 + 0.3;
  const tall = GHOST + TOP + ROWS + BOTTOM + BASE + LEG;
  const free = h - top - bottom;
  const c = Math.max(20, Math.min((w * 0.985) / wide, free / (tall + 0.35), 150));
  const used = tall * c;
  const y = top + (free - used) * 0.48 + GHOST * c;
  const pw = (COLS + SIDE * 2) * c;
  const ph = (TOP + ROWS + BOTTOM) * c;
  const x = (w - pw) / 2;
  const baseY = y + ph;
  const baseH = BASE * c;
  const ground = baseY + baseH + LEG * c;
  return {
    w,
    h,
    c,
    x,
    y,
    pw,
    ph,
    ox: x + (SIDE + 0.5) * c,
    oy: y + (TOP + 0.5) * c,
    baseY,
    baseH,
    ground,
    horizon: ground - 1.75 * c,
    ghostY: y - 0.47 * c,
  };
}
