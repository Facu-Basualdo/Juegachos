import { between, type Rng } from "../sim/rng";

/** Color en 0..255 por canal. */
export type RGB = readonly [number, number, number];

export function hex(value: string): RGB {
  const n = parseInt(value.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export const tintBy = (c: RGB, t: RGB): RGB => [c[0] * t[0], c[1] * t[1], c[2] * t[2]];

/** Aclara (k > 0) u oscurece (k < 0) sin ensuciar: hacia crema o hacia tinta. */
const CREAM: RGB = [255, 246, 222];
const INK: RGB = [38, 28, 48];
export const shade = (c: RGB, k: number): RGB => mix(c, k > 0 ? CREAM : INK, Math.abs(k));

export const css = (c: RGB, alpha = 1): string =>
  `rgba(${Math.min(255, c[0]) | 0},${Math.min(255, c[1]) | 0},${Math.min(255, c[2]) | 0},${alpha})`;

/** Variacion de pincelada a pincelada. */
export const vary = (rng: Rng, c: RGB, amount: number): RGB => shade(c, between(rng, -amount, amount));
