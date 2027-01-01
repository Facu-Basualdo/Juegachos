/**
 * Letras y numeros recortados con tijera: poligonos sobre una caja de 14 de alto. El
 * primer contorno es la pieza, los demas son calados.
 */
type Glyph = readonly [width: number, ...contours: string[]];

const O_OUT = "2.6,.2 7.6,0 10,3 9.8,11 7.2,14 2.4,13.8 0,10.8 .2,3.2";
const O_IN = "3.9,3.6 6.4,3.4 6.8,10.2 3.7,10.4";

const GLYPHS: Record<string, Glyph> = {
  T: [10, "0,0 10,.4 9.8,3.2 6.6,3 6.9,14 3.4,13.7 3.7,3.1 .2,3.3"],
  O: [10, O_OUT, O_IN],
  R: [10, "0,.2 7,0 9.7,2.4 9.5,6.6 7.4,8.6 10,14 6.2,13.8 4.2,9.2 3.5,9.2 3.6,14 .2,13.8", "3.5,3 6.1,3 6.2,6 3.5,6.2"],
  E: [9.2, ".2,0 9,.3 8.8,3.2 3.7,3.1 3.6,5.6 7.6,5.5 7.5,8.4 3.6,8.4 3.7,10.9 9.2,10.7 9,14 0,13.8"],
  I: [3.9, ".3,0 3.9,.3 3.6,14 0,13.7"],
  N: [10, "0,.2 3.2,0 6.8,7.4 6.7,.3 10,0 9.8,14 6.9,13.8 3.4,6.8 3.5,13.9 .2,14"],
  F: [9.2, ".2,0 9.2,.2 9,3.3 3.7,3.2 3.6,6 7.8,5.9 7.6,8.9 3.6,8.9 3.8,14 0,13.8"],
  A: [10.4, "3.4,0 6.8,.2 10.4,14 7,13.8 6.4,11 3.9,11.1 3.3,14 0,13.7", "5.1,4 5.9,8.2 4.5,8.2"],
  Y: [10.2, "0,.2 3.4,0 5.2,4.8 7,.2 10.2,0 6.8,8.2 6.9,14 3.5,13.8 3.6,8.4"],
  "0": [10, O_OUT, O_IN],
  "1": [6.6, "1.2,2 4.2,0 6.4,.2 6.2,14 2.8,13.8 3,4.2 .6,5.2"],
  "2": [9.8, ".4,3.4 3,.2 7.4,0 9.8,2.6 9.6,6 4.8,10.8 9.8,10.7 9.6,14 0,13.8 .2,10.6 6.2,4.6 6,3 4,3.2 3.2,4.8"],
  "3": [9.8, ".4,.3 9.2,0 9.4,2.8 6.8,5.6 9.8,7.8 9.6,11.4 7,14 2.6,13.9 0,11.4 2.6,9.4 4.2,11 6,10.8 6.3,9 5.6,8 3.2,8 3.1,5.4 5,3.2 .3,3.3"],
  "4": [10, "5,0 8.4,.2 8.2,7.6 10,7.5 9.9,10.5 8.2,10.5 8.3,14 5,13.8 5,10.6 0,10.7 .2,7.8", "5.1,4.6 5,7.7 3.2,7.7"],
  "5": [9.8, ".8,0 9.2,.2 9,3.2 3.8,3.1 3.6,5.2 7.2,5 9.8,7.4 9.6,11.4 7,14 2.4,13.8 0,11.6 2.4,9.6 4,11 5.8,10.8 6.4,9.4 6,8 4.4,7.8 3,8.6 .4,8"],
  "6": [9.9, "3,.2 8.6,0 8.4,3 4.6,3.3 3.7,5.4 7.4,5.2 9.9,7.6 9.7,11.4 7.2,14 2.6,13.8 0,11 .3,4", "3.7,8.2 6.2,8 6.4,10.8 3.8,11"],
  "7": [9.8, "0,.2 9.6,0 9.8,3 5.6,14 2,13.7 5.9,3.3 .2,3.5"],
  "8": [9.9, "2.6,.2 7.4,0 9.4,2.2 9.2,5.2 7.9,6.7 9.9,8.6 9.7,11.8 7.4,14 2.4,13.8 0,11.6 .2,8.6 1.9,6.8 .6,5 .8,2", "3.9,2.9 6,2.8 6,5.3 4,5.4", "3.7,8.4 6.3,8.3 6.4,11 3.6,11.1"],
  "9": [9.9, "6.9,13.8 1.3,14 1.5,11 5.3,10.7 6.2,8.6 2.5,8.8 0,6.4 .2,2.6 2.7,0 7.3,.2 9.9,3 9.6,10", "6.2,5.8 3.7,6 3.5,3.2 6.1,3"],
};

const GAP = 1.5;
const SPACE = 5;

export interface CutTextOptions {
  /** Colores de papel, uno por letra en ronda. */
  colors: readonly string[];
  /** Torsion maxima de cada letra, en grados. */
  tilt?: number;
}

/** SVG con el texto recortado. Cada letra es una pieza con su sombra y su filo. */
export function cutText(text: string, { colors, tilt = 4 }: CutTextOptions): string {
  let x = 2;
  let body = "";
  let n = 0;
  for (const ch of text) {
    const glyph = GLYPHS[ch];
    if (!glyph) {
      x += SPACE;
      continue;
    }
    const [w, ...contours] = glyph;
    const d = contours.map((c) => `M${c.replaceAll(" ", "L")}z`).join("");
    const turn = (((n * 7 + 3) % 5) - 2) * (tilt / 2);
    const lift = (((n * 5 + 1) % 3) - 1) * (tilt * 0.09);
    const at = `translate(${x.toFixed(2)} ${(2 + lift).toFixed(2)}) rotate(${turn} ${w / 2} 7)`;
    body +=
      `<g transform="${at}" fill-rule="evenodd">` +
      `<path d="${d}" fill="#1c0c2c" fill-opacity=".16" transform="translate(.75 1.35)"/>` +
      `<path d="${d}" fill="#1c0c2c" fill-opacity=".2" transform="translate(.4 .7)"/>` +
      `<path d="${d}" fill="${colors[n % colors.length]}"/>` +
      `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width=".22"/></g>`;
    x += w + GAP;
    n++;
  }
  return `<svg viewBox="0 0 ${(x + 0.5).toFixed(1)} 19" aria-hidden="true" focusable="false">${body}</svg>`;
}
