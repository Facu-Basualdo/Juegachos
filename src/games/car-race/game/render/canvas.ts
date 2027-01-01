/** Ayudas de canvas compartidas por los modulos de dibujo. */

/** Un canvas chico ya dibujado, para estampar despues. */
export function sprite(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  draw(c.getContext("2d")!);
  return c;
}

/** Halo redondo de un color ("r,g,b"), para sumar luz con `lighter`. */
export function glowSprite(rgbColor: string, size = 128, core = 0.9): HTMLCanvasElement {
  return sprite(size, size, (ctx) => {
    const r = size / 2;
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, `rgba(${rgbColor},${core})`);
    g.addColorStop(0.25, `rgba(${rgbColor},${core * 0.42})`);
    g.addColorStop(0.6, `rgba(${rgbColor},${core * 0.1})`);
    g.addColorStop(1, `rgba(${rgbColor},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
}

/** La tipografia de senializacion vial de los carteles (la misma del HUD). */
export const signFont = (px: number): string =>
  `700 ${px}px "Bahnschrift", "DIN Alternate", "Roboto Condensed", "sans-serif-condensed", "Arial Narrow", sans-serif`;

/** Lo que se esta viendo: centro en el mundo, giro, zoom y pantalla. */
export interface View {
  x: number;
  y: number;
  /** Giro de la camara (0 = norte arriba). */
  angle: number;
  zoom: number;
  w: number;
  h: number;
  /** Radio en el mundo que cubre la pantalla entera, girada como este. */
  radius: number;
}
