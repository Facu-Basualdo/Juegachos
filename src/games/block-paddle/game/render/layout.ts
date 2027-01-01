import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants";

/** Donde cae la cancha en la pantalla (px CSS) y de que lado va el HUD. */
export interface Layout {
  w: number;
  h: number;
  /** px CSS por unidad de cancha. */
  s: number;
  ox: number;
  oy: number;
  /** true: HUD en los muros laterales. false: HUD arriba de la cancha. */
  wide: boolean;
}

/** Dintel de piedra arriba de la cancha en escritorio. */
const LINTEL = 26;
/** Alto reservado arriba en vertical: boton de menu + puntaje + mejoras. */
const TYMPANUM = 126;
/** Lugar libre abajo para el dedo, asi no tapa la barra. */
const THUMB = 96;
const MIN_SIDE = 190;

export function computeLayout(w: number, h: number): Layout {
  const sWide = h / (VIEW_HEIGHT + LINTEL);
  if ((w - VIEW_WIDTH * sWide) / 2 >= MIN_SIDE) {
    return { w, h, s: sWide, ox: (w - VIEW_WIDTH * sWide) / 2, oy: LINTEL * sWide, wide: true };
  }
  const thumb = h > w * 1.15 ? THUMB : 12;
  const s = Math.min((w - 18) / VIEW_WIDTH, (h - TYMPANUM - thumb) / VIEW_HEIGHT);
  const spare = h - TYMPANUM - thumb - VIEW_HEIGHT * s;
  return { w, h, s, ox: (w - VIEW_WIDTH * s) / 2, oy: TYMPANUM + spare * 0.2, wide: false };
}
