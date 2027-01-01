import type { BeamRenderer, Rgb } from "./BeamRenderer";

/**
 * Alfabeto de trazos sobre una grilla de 4 x 6. Cada glifo son polilineas separadas por
 * coma, y cada punto es "xy". Lo usan el haz (numeros y carteles adentro del tubo) y el
 * DOM (titulo y cuenta regresiva, como SVG), asi las dos capas hablan con la misma letra.
 */
const GLYPHS: Record<string, string> = {
  A: "06 02 20 42 46,04 44",
  B: "00 06 36 45 44 33 42 41 30 00,03 33",
  C: "41 30 10 01 05 16 36 45",
  D: "00 06 26 44 42 20 00",
  E: "40 00 06 46,03 33",
  F: "40 00 06,03 33",
  G: "41 30 10 01 05 16 36 45 43 23",
  H: "00 06,40 46,03 43",
  I: "20 26,10 30,16 36",
  J: "40 45 36 16 05",
  K: "00 06,40 03 46",
  L: "00 06 46",
  M: "06 00 23 40 46",
  N: "06 00 46 40",
  O: "10 30 41 45 36 16 05 01 10",
  P: "06 00 30 41 42 33 03",
  Q: "10 30 41 45 36 16 05 01 10,24 46",
  R: "06 00 30 41 42 33 03,23 46",
  S: "41 30 10 01 02 13 33 44 45 36 16 05",
  T: "00 40,20 26",
  U: "00 05 16 36 45 40",
  V: "00 26 40",
  W: "00 16 23 36 40",
  X: "00 46,40 06",
  Y: "00 23 40,23 26",
  Z: "00 40 06 46",
  "0": "10 30 41 45 36 16 05 01 10,14 32",
  "1": "11 20 26,16 36",
  "2": "01 10 30 41 42 06 46",
  "3": "00 40 22 32 43 45 36 16 05",
  "4": "36 30 04 44",
  "5": "40 00 03 33 44 45 36 06",
  "6": "30 02 05 16 36 45 44 33 03",
  "7": "00 40 16",
  "8": "10 30 41 42 33 13 02 01 10,13 04 05 16 36 45 44 33",
  "9": "16 44 41 30 10 01 02 13 43",
  "+": "21 25,03 43",
  "-": "03 43",
  ".": "26 26",
  ",": "25 17",
  ":": "22 22,25 25",
  "!": "20 24,26 26",
  "¡": "20 20,22 26",
  "/": "06 40",
  "·": "23 23",
};
const ACCENTED: Record<string, [string, string]> = {
  Á: ["A", "acute"], É: ["E", "acute"], Í: ["I", "acute"], Ó: ["O", "acute"], Ú: ["U", "acute"], Ñ: ["N", "tilde"],
};
const ACCENT_LINES: Record<string, number[]> = {
  acute: [1.7, -0.9, 2.9, -2],
  tilde: [0.8, -1.1, 1.6, -1.7, 1.6, -1.7, 2.4, -1.1, 2.4, -1.1, 3.2, -1.7],
};

const WIDTH = 4;
const GAP = 2;
export const FONT_HEIGHT = 6;

const cache = new Map<string, number[]>();

/** Segmentos `[x0,y0,x1,y1,...]` de un glifo. */
function glyph(ch: string): number[] {
  const known = cache.get(ch);
  if (known) return known;
  const accent = ACCENTED[ch];
  const lines: number[] = [];
  for (const poly of (GLYPHS[accent ? accent[0] : ch] ?? "").split(",")) {
    const pts = poly.split(" ").filter(Boolean);
    for (let i = 0; i + 1 < pts.length; i++) lines.push(+pts[i][0], +pts[i][1], +pts[i + 1][0], +pts[i + 1][1]);
  }
  if (accent) lines.push(...ACCENT_LINES[accent[1]]);
  cache.set(ch, lines);
  return lines;
}

/** Ancho de un texto de altura `size`. */
export function textWidth(text: string, size: number): number {
  return ((text.length * (WIDTH + GAP) - GAP) * size) / FONT_HEIGHT;
}

/** `align`: 0 izquierda, 0.5 centro, 1 derecha. `reveal` traza el texto de a poco. */
export function drawText(
  beam: BeamRenderer, text: string, x: number, y: number, size: number, color: Rgb, power: number, align = 0, reveal = 1,
): void {
  const k = size / FONT_HEIGHT;
  let pen = x - textWidth(text, size) * align;
  // La letra chica sin nudos: si no, cada vertice es una mancha.
  beam.setKnots(size > 16 * beam.unit);
  const shown = reveal >= 1 ? text.length : Math.floor(text.length * reveal);
  for (let n = 0; n < shown; n++) {
    const g = glyph(text[n]);
    for (let i = 0; i < g.length; i += 4) {
      beam.stroke(pen + g[i] * k, y + g[i + 1] * k, pen + g[i + 2] * k, y + g[i + 3] * k, color, power);
    }
    pen += (WIDTH + GAP) * k;
  }
  beam.setKnots(true);
}

/** El mismo texto como SVG para el DOM. El color y el grosor los pone el CSS. */
export function textSvg(text: string): string {
  let d = "";
  let pen = 0;
  for (const ch of text) {
    const g = glyph(ch);
    for (let i = 0; i < g.length; i += 4) d += `M${pen + g[i]} ${g[i + 1]}L${pen + g[i + 2]} ${g[i + 3]}`;
    pen += WIDTH + GAP;
  }
  const top = /[ÁÉÍÓÚÑ]/.test(text) ? -3 : -1;
  return `<svg viewBox="-1 ${top} ${pen - GAP + 2} ${7 - top}" role="img" aria-label="${text}"><path d="${d}"/></svg>`;
}
