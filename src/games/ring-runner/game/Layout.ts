import { R_WHEEL } from "./constants";

/** Donde va la esfera en la pantalla y donde queda lugar para la plaqueta de la etapa. */
export interface Layout {
  width: number;
  height: number;
  dpr: number;
  cx: number;
  cy: number;
  /** Pixeles CSS por unidad de la esfera. */
  scale: number;
  /** true: la plaqueta va al costado; false: debajo de la esfera. */
  side: boolean;
}

const SIDE_RATIO = 1.4;
const TOP_ROOM = 60;
const BOTTOM_ROOM = 136;

export function computeLayout(width: number, height: number): Layout {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (width / height >= SIDE_RATIO) {
    return { width, height, dpr, cx: width / 2, cy: height / 2 + 4, scale: (height - 32) / 2 / R_WHEEL, side: true };
  }
  const scale = Math.min((width - 8) / 2, (height - TOP_ROOM - BOTTOM_ROOM) / 2) / R_WHEEL;
  return { width, height, dpr, cx: width / 2, cy: TOP_ROOM + (height - TOP_ROOM - BOTTOM_ROOM) / 2, scale, side: false };
}
