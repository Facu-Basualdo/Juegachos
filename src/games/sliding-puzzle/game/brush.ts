import { COBALT, GLAZE, INK } from "./constants";

/**
 * Trazo de pincel chato: las cifras y letras del juego no son una tipografía sino
 * recorridos de pincel. Cada glifo es una lista de trazos (puntos de control en una
 * caja de alto 1) que se suavizan con Catmull-Rom y se "estampan" con una punta
 * elíptica inclinada, así el grosor cambia solo con la dirección, como a mano.
 */

type Stroke = number[];
interface Glyph {
  w: number;
  s: Stroke[];
}

const GLYPHS: Record<string, Glyph> = {
  "0": { w: 0.64, s: [[0.36, 0.05, 0.14, 0.16, 0.07, 0.5, 0.15, 0.86, 0.33, 0.95, 0.51, 0.85, 0.58, 0.5, 0.5, 0.15, 0.32, 0.05]] },
  "1": { w: 0.46, s: [[0.06, 0.27, 0.19, 0.17, 0.27, 0.04], [0.27, 0.04, 0.26, 0.5, 0.27, 0.95], [0.08, 0.95, 0.27, 0.935, 0.44, 0.95]] },
  "2": { w: 0.62, s: [[0.09, 0.28, 0.15, 0.1, 0.33, 0.04, 0.51, 0.13, 0.52, 0.32, 0.36, 0.58, 0.08, 0.92], [0.08, 0.92, 0.24, 0.87, 0.42, 0.95, 0.58, 0.87]] },
  "3": { w: 0.6, s: [[0.09, 0.15, 0.28, 0.04, 0.48, 0.13, 0.46, 0.34, 0.24, 0.45], [0.24, 0.45, 0.48, 0.52, 0.55, 0.72, 0.42, 0.92, 0.22, 0.95, 0.06, 0.82]] },
  "4": { w: 0.64, s: [[0.38, 0.04, 0.24, 0.34, 0.05, 0.66], [0.05, 0.66, 0.32, 0.645, 0.61, 0.66], [0.43, 0.36, 0.42, 0.66, 0.43, 0.96]] },
  "5": { w: 0.6, s: [[0.15, 0.07, 0.34, 0.08, 0.53, 0.05], [0.15, 0.07, 0.13, 0.26, 0.11, 0.45], [0.11, 0.45, 0.32, 0.37, 0.52, 0.5, 0.54, 0.74, 0.38, 0.93, 0.19, 0.94, 0.05, 0.82]] },
  "6": { w: 0.6, s: [[0.48, 0.05, 0.25, 0.22, 0.09, 0.56, 0.13, 0.85, 0.32, 0.95, 0.5, 0.85, 0.53, 0.64, 0.37, 0.49, 0.18, 0.55, 0.09, 0.7]] },
  "7": { w: 0.58, s: [[0.06, 0.1, 0.2, 0.05, 0.38, 0.1, 0.55, 0.05], [0.55, 0.05, 0.36, 0.42, 0.25, 0.95], [0.2, 0.5, 0.35, 0.485, 0.5, 0.5]] },
  "8": { w: 0.6, s: [[0.47, 0.15, 0.3, 0.04, 0.12, 0.16, 0.17, 0.36, 0.33, 0.47, 0.52, 0.64, 0.51, 0.86, 0.3, 0.96, 0.09, 0.85, 0.1, 0.63, 0.29, 0.47, 0.44, 0.35, 0.48, 0.18]] },
  "9": { w: 0.6, s: [[0.51, 0.3, 0.42, 0.45, 0.23, 0.5, 0.08, 0.35, 0.1, 0.15, 0.29, 0.05, 0.47, 0.15, 0.51, 0.42, 0.37, 0.78, 0.13, 0.95]] },
  N: { w: 0.8, s: [[0.14, 0.95, 0.14, 0.5, 0.13, 0.06], [0.13, 0.06, 0.4, 0.5, 0.67, 0.94], [0.67, 0.94, 0.67, 0.5, 0.68, 0.05]] },
  U: { w: 0.78, s: [[0.12, 0.06, 0.12, 0.4, 0.14, 0.72, 0.28, 0.93, 0.5, 0.93, 0.63, 0.72, 0.66, 0.4, 0.66, 0.06]] },
  M: { w: 0.94, s: [[0.08, 0.95, 0.13, 0.5, 0.18, 0.06], [0.18, 0.06, 0.32, 0.4, 0.47, 0.76], [0.47, 0.76, 0.62, 0.4, 0.76, 0.05], [0.76, 0.05, 0.8, 0.5, 0.86, 0.95]] },
  E: { w: 0.64, s: [[0.13, 0.06, 0.13, 0.5, 0.13, 0.94], [0.13, 0.07, 0.34, 0.08, 0.56, 0.06], [0.13, 0.49, 0.3, 0.48, 0.46, 0.49], [0.13, 0.94, 0.34, 0.92, 0.58, 0.93]] },
  R: { w: 0.7, s: [[0.13, 0.95, 0.13, 0.5, 0.13, 0.06], [0.13, 0.07, 0.38, 0.06, 0.57, 0.2, 0.48, 0.42, 0.13, 0.5], [0.3, 0.49, 0.45, 0.68, 0.63, 0.94]] },
  I: { w: 0.4, s: [[0.2, 0.06, 0.2, 0.5, 0.2, 0.94], [0.07, 0.06, 0.2, 0.065, 0.34, 0.05], [0.07, 0.95, 0.2, 0.94, 0.34, 0.95]] },
  X: { w: 0.74, s: [[0.1, 0.06, 0.37, 0.5, 0.64, 0.95], [0.64, 0.05, 0.37, 0.5, 0.09, 0.95]] },
  Y: { w: 0.68, s: [[0.07, 0.06, 0.2, 0.3, 0.34, 0.52], [0.62, 0.05, 0.48, 0.3, 0.34, 0.52], [0.34, 0.52, 0.335, 0.74, 0.34, 0.95]] },
  A: { w: 0.76, s: [[0.38, 0.05, 0.22, 0.5, 0.07, 0.95], [0.38, 0.05, 0.53, 0.5, 0.69, 0.95], [0.2, 0.64, 0.38, 0.63, 0.57, 0.64]] },
  "!": { w: 0.28, s: [[0.15, 0.05, 0.145, 0.35, 0.13, 0.66], [0.125, 0.91, 0.14, 0.925]] },
  "×": { w: 0.5, s: [[0.08, 0.42, 0.25, 0.62, 0.42, 0.82], [0.42, 0.42, 0.25, 0.62, 0.08, 0.82]] },
};

const GAP = 0.05;

/** Ancho de un texto pintado a la altura `h`. */
export function measure(text: string, h: number): number {
  let w = 0;
  for (const ch of text) w += (GLYPHS[ch]?.w ?? 0.4) + GAP;
  return (w - GAP) * h;
}

function spline(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t2 * t);
}

/** Agrega al path actual las huellas de la punta a lo largo de un trazo. */
function stampStroke(ctx: CanvasRenderingContext2D, pts: Stroke, x: number, y: number, h: number, nib: number): void {
  const n = pts.length / 2;
  const at = (i: number, k: number): number => pts[Math.max(0, Math.min(n - 1, i)) * 2 + k];
  const segs = n - 1;
  for (let i = 0; i < segs; i++) {
    const len = Math.hypot(at(i + 1, 0) - at(i, 0), at(i + 1, 1) - at(i, 1)) * h;
    const steps = Math.max(3, Math.ceil(len / (nib * 0.16)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const u = (i + t) / segs;
      const px = x + spline(at(i - 1, 0), at(i, 0), at(i + 1, 0), at(i + 2, 0), t) * h;
      const py = y + spline(at(i - 1, 1), at(i, 1), at(i + 1, 1), at(i + 2, 1), t) * h;
      // La mano apoya al entrar y levanta al salir.
      const r = nib * (0.84 + 0.24 * Math.sin(Math.PI * Math.min(1, u * 1.1)));
      ctx.moveTo(px + r * 0.82, py - r * 0.57);
      ctx.ellipse(px, py, r, r * 0.44, -0.6, 0, Math.PI * 2);
    }
  }
}

export interface BrushOptions {
  color?: string;
  /** Color de la aguada clara que deja ver el pincel dentro del trazo. */
  streak?: string;
  /** Grosor relativo a la altura. */
  weight?: number;
  /** Filete de esmalte alrededor, para leerse sobre cualquier fondo. */
  halo?: number;
}

/** Pinta `text` centrado en (cx, cy) con altura `h`. */
export function paintText(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, h: number, opts: BrushOptions = {}): void {
  const nib = h * (opts.weight ?? 0.095);
  const left = cx - measure(text, h) / 2;
  const top = cy - h / 2;
  const trace = (size: number, dx: number, dy: number): void => {
    ctx.beginPath();
    let x = left;
    for (const ch of text) {
      const g = GLYPHS[ch];
      if (g) for (const s of g.s) stampStroke(ctx, s, x + dx, top + dy, h, size);
      x += ((g?.w ?? 0.4) + GAP) * h;
    }
  };
  ctx.save();
  if (opts.halo) {
    trace(nib + opts.halo, 0, 0);
    ctx.fillStyle = GLAZE;
    ctx.fill();
  }
  trace(nib, 0, 0);
  ctx.fillStyle = opts.color ?? INK;
  ctx.fill();
  trace(nib * 0.34, -nib * 0.22, -nib * 0.12);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = opts.streak ?? COBALT;
  ctx.fill();
  ctx.restore();
}
