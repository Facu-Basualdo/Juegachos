import { VIEW_HEIGHT, VIEW_WIDTH, WALL_VISIBLE } from "./constants";

/**
 * Encuadre: el campo (480 x 760) entra entero y centrado; la pantalla que sobra muestra
 * mas escenario. x0..x1 / y0..y1 son los bordes visibles en unidades de la vista.
 */
export interface View {
  scale: number; // px CSS por unidad
  px: number; // px reales del canvas por unidad
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export function makeView(width: number, height: number, dpr: number): View {
  const scale = Math.min(width / (VIEW_WIDTH + WALL_VISIBLE * 2), height / VIEW_HEIGHT);
  const spareX = (width / scale - VIEW_WIDTH) / 2;
  const spareY = height / scale - VIEW_HEIGHT;
  return {
    scale,
    px: scale * dpr,
    x0: -spareX,
    x1: VIEW_WIDTH + spareX,
    y0: -spareY * 0.6,
    y1: VIEW_HEIGHT + spareY * 0.4,
  };
}
