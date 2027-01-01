/** Logo del juguete: letras de un solo trazo con franjas paralelas. */

const LETTERS =
  "M70 20H32a20 20 0 0 0 0 40H48a20 20 0 0 1 0 40H10" +
  "M110 46V100M110 9v.01" +
  "M150 100V42a21 21 0 0 1 42 0V100M192 42a21 21 0 0 1 42 0V100" +
  "M304 20a30 30 0 0 1 30 30V70a30 30 0 0 1-60 0V50a30 30 0 0 1 30-30Z" +
  "M374 100V47a27 27 0 0 1 54 0V100";

// De afuera hacia adentro: cada franja es el mismo trazo, mas angosto.
const BANDS: readonly (readonly [number, string])[] = [
  [33, "#f4ead2"],
  [27, "#17141b"],
  [22, "#d9402b"],
  [13.5, "#f0a02c"],
  [5, "#fbeccb"],
];

export function logoSvg(className: string): string {
  const strokes = BANDS.map(([w, color]) => `<path d="${LETTERS}" stroke="${color}" stroke-width="${w}"/>`).join("");
  return `<svg class="${className}" width="458" height="132" viewBox="-10 -12 458 132" fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Simon">${strokes}</svg>`;
}
