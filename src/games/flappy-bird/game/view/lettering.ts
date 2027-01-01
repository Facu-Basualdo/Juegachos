/**
 * Alfabeto de un solo trazo, pintado a pincel. Cada letra vive en una caja de 10 x 14 y
 * es una lista de trazos SVG; el pincel le pone el cuerpo.
 */
const GLYPHS: Record<string, [number, string]> = {
  A: [9, "M0.5 14 L4.4 0.3 L8.6 14 M1.9 9.2 L7.3 8.8"],
  B: [8, "M0.8 0.4 L0.8 13.8 M0.8 0.6 C8.6 -0.4 8 6.4 1 6.4 C9.6 5.8 9.4 14.4 0.8 13.6"],
  C: [8.4, "M7.8 2.4 C5 -1.4 0.4 1 0.5 7.2 C0.6 13.8 5.2 15 8 11.6"],
  D: [8.6, "M0.8 0.4 L0.8 13.8 M0.8 0.5 C10.4 0 10.4 13.8 0.8 13.6"],
  E: [7.2, "M7 0.5 L0.8 0.7 L0.8 13.6 L7.2 13.3 M0.8 6.9 L5.8 6.6"],
  F: [7.2, "M7.2 0.4 L0.8 0.7 L0.8 14 M0.8 7 L5.8 6.7"],
  I: [1.6, "M0.8 0.2 L0.8 13.9"],
  J: [6.4, "M5.6 0.2 L5.6 9.8 C5.6 14.8 0.6 14.8 0.4 10.8"],
  L: [6.8, "M0.8 0.2 L0.8 13.6 L6.8 13.2"],
  M: [11, "M0.6 14 L1.6 0.4 L5.6 9 L9.4 0.4 L10.6 14"],
  N: [8.8, "M0.7 14 L0.8 0.4 L8 13.6 L8.1 0.2"],
  O: [9.2, "M4.8 0.3 C-1.2 0.3 -1 13.8 4.6 13.8 C10.4 13.8 10.2 0.2 4.4 0.4"],
  P: [7.8, "M0.8 14 L0.8 0.5 C9.6 -0.6 9.4 8.2 0.9 7.6"],
  R: [8.2, "M0.8 14 L0.8 0.5 C9.4 -0.6 9 7.4 0.9 7.1 M3.6 7.2 L8 14"],
  S: [7.6, "M7 2 C4.6 -1.2 0.4 0.4 0.8 3.6 C1.2 7 7.2 6.4 7.2 10.2 C7.2 14.4 2 14.8 0.3 11.6"],
  T: [8.4, "M0.2 0.7 L8.2 0.4 M4.2 0.6 L4.2 14"],
  U: [8.4, "M0.7 0.2 L0.7 8.6 C0.7 15.6 7.8 15.4 7.8 8.6 L7.8 0.2"],
  V: [8.8, "M0.3 0.2 L4.4 13.8 L8.6 0"],
  Y: [8.6, "M0.3 0.2 L4.3 7 L8.4 0 M4.3 7 L4.2 14"],
  "0": [8.4, "M4.3 0.4 C-0.9 0.4 -0.9 13.7 4.2 13.7 C9.4 13.7 9.2 0.3 4 0.5"],
  "1": [4.6, "M0.5 3.2 L3.6 0.3 L3.6 14"],
  "2": [7.8, "M0.6 3.4 C1 -1 7.6 -0.8 7.2 4 C7 7.2 3 9.6 0.5 13.5 L7.8 13.2"],
  "3": [7.6, "M0.6 1.8 C2.6 -0.8 7.2 0.2 6.8 3.6 C6.6 6 4.4 6.6 2.6 6.7 C5 6.6 7.4 7.6 7.2 10.2 C7 14.4 1.8 14.6 0.3 11.6"],
  "4": [8.6, "M6.2 14 L6.2 0.3 L0.4 9.4 L8.6 9.2"],
  "5": [7.6, "M7 0.5 L1.4 0.7 L1 6.2 C4.4 4.6 7.6 6.6 7.4 9.6 C7.2 14.2 2 14.8 0.3 11.8"],
  "6": [8, "M6.6 0.8 C2.6 1.4 0.5 5.4 0.5 9.4 C0.5 15 7.6 14.8 7.5 9.6 C7.4 5.2 1.6 5.4 0.7 9"],
  "7": [7.6, "M0.3 0.7 L7.4 0.4 C5 4.6 3.6 9 3 14"],
  "8": [8, "M4 6.5 C0 5.6 0.4 0.4 4 0.4 C7.6 0.4 8 5.6 4 6.5 C-0.8 7.6 -0.4 13.8 4 13.8 C8.4 13.8 8.8 7.6 4 6.5"],
  "9": [8, "M7.4 4.6 C7.2 9 0.8 9 0.6 4.6 C0.5 -0.8 7.4 -0.8 7.5 4.6 C7.6 9.4 5.6 13 1.8 13.6"],
  "+": [7, "M3.5 3.6 L3.5 10.8 M0.2 7.2 L6.8 7.2"],
  " ": [4, ""],
};

const HEIGHT = 14;
const TRACKING = 3.1;

export interface LetterStyle {
  /** Alto de las letras en unidades del lienzo donde se pintan. */
  size: number;
  fill: string;
  /** Veta clara de las cerdas. */
  streak: string;
  ink: string;
  /** Grosor del trazo y de la tinta, en la caja de 14 de alto. */
  weight?: number;
  outline?: number;
}

const paths = new Map<string, Path2D>();
function glyphPath(ch: string): Path2D {
  let path = paths.get(ch);
  if (!path) paths.set(ch, (path = new Path2D(GLYPHS[ch][1])));
  return path;
}

export function textWidth(text: string, size: number): number {
  let w = 0;
  for (const ch of text) w += (GLYPHS[ch]?.[0] ?? 4) + TRACKING;
  return ((w - TRACKING) * size) / HEIGHT;
}

/** Pinta `text` centrado en `cx`, con la base superior de las letras en `y`. */
export function paintText(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, style: LetterStyle): void {
  const k = style.size / HEIGHT;
  const weight = style.weight ?? 2.7;
  const outline = style.outline ?? 1.5;
  ctx.save();
  ctx.translate(cx - textWidth(text, style.size) / 2, y);
  ctx.scale(k, k);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Primero toda la tinta, despues toda la pintura: las letras vecinas no se pisan.
  for (let pass = 0; pass < 2; pass++) {
    let x = 0;
    let i = 0;
    for (const ch of text) {
      const glyph = GLYPHS[ch];
      if (!glyph) continue;
      const path = glyphPath(ch);
      ctx.save();
      // Cada letra baila un poco, siempre igual.
      ctx.translate(x, Math.sin(i * 2.3 + 1) * 0.5);
      ctx.rotate(Math.sin(i * 1.7) * 0.025);
      if (pass === 0) {
        ctx.strokeStyle = style.ink;
        ctx.lineWidth = weight + outline * 2;
        ctx.stroke(path);
        ctx.translate(0, 0.7);
        ctx.stroke(path);
      } else {
        ctx.strokeStyle = style.fill;
        ctx.lineWidth = weight;
        ctx.stroke(path);
        ctx.strokeStyle = style.streak;
        for (const [dx, dy, w] of [[-0.62, -0.5, 0.42], [0.1, -0.72, 0.3], [0.66, 0.1, 0.34]]) {
          ctx.save();
          ctx.translate(dx * weight * 0.36, dy * weight * 0.36);
          ctx.lineWidth = w;
          ctx.stroke(path);
          ctx.restore();
        }
      }
      ctx.restore();
      x += glyph[0] + TRACKING;
      i++;
    }
  }
  ctx.restore();
}

/** Un <canvas> con el texto, del tamanio justo, para poner en el DOM. */
export function letterCanvas(text: string, style: LetterStyle, target?: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = target ?? document.createElement("canvas");
  const pad = style.size * 0.34;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = textWidth(text, style.size) + pad * 2;
  const h = style.size + pad * 2;
  canvas.width = Math.ceil(w * dpr);
  canvas.height = Math.ceil(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.aspectRatio = `${w} / ${h}`;
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);
  paintText(ctx, text, w / 2, pad, style);
  return canvas;
}
