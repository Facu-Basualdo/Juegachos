/**
 * Celda `i` (0..15) de una hoja de 4 x 4 dibujos (productos, cuadros, carteles), como
 * rectangulo de UV. Aparte de `textures.ts` porque la usan los mapas, que tambien corren
 * en Node (el horneador de luz), donde no hay DOM.
 */
export function cell(i: number): [number, number, number, number] {
  const x = i % 4;
  const y = Math.floor(i / 4);
  const e = 0.002;
  return [x / 4 + e, 1 - (y + 1) / 4 + e, (x + 1) / 4 - e, 1 - y / 4 - e];
}
