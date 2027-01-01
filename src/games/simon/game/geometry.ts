/**
 * Geometria de los pulsadores, en unidades del viewBox del juguete (1000 x 1000).
 * El mismo trazado se usa para dibujar el gajo y para su zona tactil, asi lo que se
 * ve es exactamente lo que responde.
 */

export const CENTER = 500;
/** Radios interior y exterior de los gajos. */
export const PAD_INNER = 196;
export const PAD_OUTER = 432;
/** Mitad del ancho de la cruz de plastico que los separa. */
export const PAD_GAP = 20;
/** Cuanto sobresale el pulsador (canto visible hacia abajo). */
export const PAD_RISE = 15;

/** Hacia donde apunta cada pulsador desde el centro: verde, rojo, azul, amarillo. */
export const PAD_DIRS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

/**
 * Gajo de corona circular con los lados paralelos a la cruz y las esquinas
 * redondeadas. `grow` lo agranda (o achica, si es negativo) en todo el contorno.
 */
export function wedgePath(pad: number, grow = 0, corner = 34): string {
  const [sx, sy] = PAD_DIRS[pad];
  const g = PAD_GAP - grow;
  const ro = PAD_OUTER + grow;
  const ri = PAD_INNER - grow;
  const c = Math.max(4, corner + grow);

  // Se resuelve en el cuadrante positivo y despues se refleja con (sx, sy).
  const outerAlong = Math.sqrt((ro - c) ** 2 - (g + c) ** 2);
  const innerAlong = Math.sqrt((ri + c) ** 2 - (g + c) ** 2);
  const ko = ro / (ro - c);
  const ki = ri / (ri + c);

  const p = (x: number, y: number): string =>
    `${(CENTER + sx * x).toFixed(2)} ${(CENTER + sy * y).toFixed(2)}`;
  const fwd = sx * sy > 0 ? 1 : 0;
  const back = 1 - fwd;

  return [
    `M${p(innerAlong, g)}`,
    `L${p(outerAlong, g)}`,
    `A${c} ${c} 0 0 ${fwd} ${p(outerAlong * ko, (g + c) * ko)}`,
    `A${ro} ${ro} 0 0 ${fwd} ${p((g + c) * ko, outerAlong * ko)}`,
    `A${c} ${c} 0 0 ${fwd} ${p(g, outerAlong)}`,
    `L${p(g, innerAlong)}`,
    `A${c} ${c} 0 0 ${fwd} ${p((g + c) * ki, innerAlong * ki)}`,
    `A${ri} ${ri} 0 0 ${back} ${p(innerAlong * ki, (g + c) * ki)}`,
    `A${c} ${c} 0 0 ${fwd} ${p(innerAlong, g)}`,
    "Z",
  ].join("");
}

/** Punto sobre la diagonal del gajo, a `radius` del centro. */
export function padPoint(pad: number, radius: number): { x: number; y: number } {
  const [sx, sy] = PAD_DIRS[pad];
  return { x: CENTER + sx * radius * Math.SQRT1_2, y: CENTER + sy * radius * Math.SQRT1_2 };
}
