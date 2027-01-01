/** Franjas de altura del viaje. Puro: lo usan la simulacion (respiro de velocidad) y el dibujo. */

export interface Band {
  /** Primer piso de la franja. */
  from: number;
  name: string;
}

export const BANDS: readonly Band[] = [
  { from: 0, name: "La calle" },
  { from: 8, name: "Azoteas" },
  { from: 18, name: "Entre nubes" },
  { from: 31, name: "Atardecer" },
  { from: 45, name: "Estratosfera" },
  { from: 60, name: "Satélites" },
  { from: 78, name: "La luna" },
  { from: 98, name: "Más allá" },
];

/** Pasada la ultima, hay un respiro cada tantos pisos. */
const BEYOND_EVERY = 18;

export function bandIndex(floor: number): number {
  let i = BANDS.length - 1;
  while (i > 0 && floor < BANDS[i].from) i--;
  return i;
}

/** Cuantos pisos pasaron desde que empezo la franja (o el tramo, mas alla de la ultima). */
export function floorsIntoBand(floor: number): number {
  const i = bandIndex(floor);
  const into = floor - BANDS[i].from;
  return i === BANDS.length - 1 ? into % BEYOND_EVERY : into;
}
