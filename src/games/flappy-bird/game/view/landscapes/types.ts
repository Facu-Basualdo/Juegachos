import type { Brush, Painting } from "../brush";
import type { Light } from "../light";

/** Las hojas de un paisaje, de atras para adelante. Se repiten cada `TILE` unidades. */
export interface Sheets {
  far: Brush;
  mid: Brush;
  near: Brush;
  ground: Brush;
  /** Primer plano: cuelga del borde de abajo de la pantalla (y = 0 es ese borde). */
  front: Brush;
}

export type Landscape = (s: Sheets, l: Light) => Painting;

export const TILE = 1600;
