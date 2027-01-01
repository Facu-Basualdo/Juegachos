export const TWO_PI = Math.PI * 2;

/** Lleva un angulo a [0, 2PI). */
export function normalizeAngle(a: number): number {
  const wrapped = a % TWO_PI;
  return wrapped < 0 ? wrapped + TWO_PI : wrapped;
}

/** Diferencia con signo mas corta entre dos angulos, en [-PI, PI]. */
export function angleDelta(from: number, to: number): number {
  const d = normalizeAngle(to - from);
  return d > Math.PI ? d - TWO_PI : d;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Suavizado exponencial independiente de los fps. */
export function damp(from: number, to: number, rate: number, dt: number): number {
  return to + (from - to) * Math.exp(-rate * dt);
}
