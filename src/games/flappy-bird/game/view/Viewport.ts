import {
  BIRD_SCREEN_X,
  EXTRA_SKY,
  MAX_AHEAD,
  MAX_PIXEL_RATIO,
  MIN_VIEW_WIDTH,
  VIEW_HEIGHT,
} from "../constants";

/**
 * De unidades del mundo a pixeles. La franja jugable entra siempre entera y con la misma
 * escala para los dos ejes: la fisica es igual en todos lados, solo cambia cuanto paisaje
 * se ve. En un celular parado sobra alto y se reparte entre cielo y suelo.
 */
export class Viewport {
  /** Pixeles del lienzo por unidad. */
  scale = 1;
  /** Pixeles CSS por unidad. */
  cssScale = 1;
  width = MIN_VIEW_WIDTH;
  top = 0;
  bottom = VIEW_HEIGHT;
  /** Donde queda el pajaro, en unidades desde el borde izquierdo. */
  birdX = 0;
  pixelWidth = 1;
  pixelHeight = 1;

  resize(w: number, h: number, pixelRatio: number): void {
    const dpr = Math.min(pixelRatio || 1, MAX_PIXEL_RATIO);
    this.cssScale = Math.min(h / VIEW_HEIGHT, w / MIN_VIEW_WIDTH);
    this.scale = this.cssScale * dpr;
    this.width = w / this.cssScale;
    const extra = h / this.cssScale - VIEW_HEIGHT;
    this.top = -extra * EXTRA_SKY;
    this.bottom = VIEW_HEIGHT + extra * (1 - EXTRA_SKY);
    this.birdX = Math.max(this.width * BIRD_SCREEN_X, this.width - MAX_AHEAD);
    this.pixelWidth = Math.max(1, Math.round(w * dpr));
    this.pixelHeight = Math.max(1, Math.round(h * dpr));
  }
}
