/** El campo es un toro: lo que sale por un borde entra por el opuesto. */

export function wrap(v: number, size: number): number {
  const r = v % size;
  return r < 0 ? r + size : r;
}

/** Diferencia mas corta entre dos coordenadas del toro, con signo. */
export function delta(from: number, to: number, size: number): number {
  let d = (to - from) % size;
  if (d > size / 2) d -= size;
  else if (d < -size / 2) d += size;
  return d;
}

/** Angulo llevado a (-PI, PI]. */
export function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
