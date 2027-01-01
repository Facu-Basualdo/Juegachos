import { VIEW_HEIGHT, VIEW_WIDTH } from "./constants";

/** Encuadre: el campo entra entero y centrado; lo que sobra de la pantalla es bosque. */
export interface View {
  px: number; // px reales del canvas por unidad
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export function makeView(width: number, height: number, dpr: number): View {
  const scale = Math.min(width / VIEW_WIDTH, height / VIEW_HEIGHT);
  const spareX = (width / scale - VIEW_WIDTH) / 2;
  const spareY = height / scale - VIEW_HEIGHT;
  return { px: scale * dpr, x0: -spareX, x1: VIEW_WIDTH + spareX, y0: -spareY / 2, y1: VIEW_HEIGHT + spareY / 2 };
}
