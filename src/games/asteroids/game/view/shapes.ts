import type { PowerKind } from "../constants";

/** Dibujos de alambre planos, mirando a +x y en unidades de radio 1. `[x0,y0,x1,y1,...]` */

function poly(points: number[], close = true): number[] {
  const out: number[] = [];
  const n = points.length / 2;
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const j = (i + 1) % n;
    out.push(points[i * 2], points[i * 2 + 1], points[j * 2], points[j * 2 + 1]);
  }
  return out;
}

/** Casco de la nave: lo que arde. */
export const SHIP_HULL = poly([1.22, 0, -0.82, 0.74, -0.46, 0, -0.82, -0.74]);
/** Detalle interior, a media voz: cabina y nervaduras. */
export const SHIP_DETAIL = [
  ...poly([0.62, 0, 0.12, 0.2, -0.08, 0, 0.12, -0.2]),
  0.12, 0.2, -0.5, 0.5, 0.12, -0.2, -0.5, -0.5,
];

export const SAUCER_HULL = poly([-1.35, 0.08, -0.62, -0.34, 0.62, -0.34, 1.35, 0.08, 0.62, 0.5, -0.62, 0.5]);
export const SAUCER_DETAIL = [
  ...poly([-0.5, -0.34, -0.3, -0.82, 0.3, -0.82, 0.5, -0.34], false),
  -1.35, 0.08, 1.35, 0.08,
];

/** Cazador: una punta con mandibulas. */
export const HUNTER_HULL = poly([1.45, 0, 0.1, 0.42, -0.35, 1.05, -0.95, 1.1, -0.5, 0.3, -0.5, -0.3, -0.95, -1.1, -0.35, -1.05, 0.1, -0.42]);
export const HUNTER_DETAIL = [...poly([0.5, 0, 0, 0.22, -0.28, 0, 0, -0.22]), -0.5, 0.3, 0, 0.22, -0.5, -0.3, 0, -0.22];

const spikes: number[] = [];
const core: number[] = [];
for (let i = 0; i < 8; i++) {
  const a = (i * Math.PI) / 4;
  core.push(Math.cos(a + Math.PI / 8) * 0.72, Math.sin(a + Math.PI / 8) * 0.72);
  if (i % 2 === 0) spikes.push(Math.cos(a) * 0.7, Math.sin(a) * 0.7, Math.cos(a) * 1.3, Math.sin(a) * 1.3);
}
export const MINE_HULL = [...poly(core), ...spikes];
export const MINE_DETAIL = poly([0.32, 0, 0, 0.32, -0.32, 0, 0, -0.32]);

export const ENEMY_SHOT = poly([1, 0, 0, 1, -1, 0, 0, -1]);

const hex: number[] = [];
for (let i = 0; i < 6; i++) hex.push(Math.cos((i * Math.PI) / 3 + Math.PI / 6), Math.sin((i * Math.PI) / 3 + Math.PI / 6));
export const CAPSULE_HULL = poly(hex);

/** Un glifo por mejora: se reconocen por forma aunque todas sean ambar. */
export const POWER_GLYPH: Record<PowerKind, number[]> = {
  triple: [0, 0.45, 0, -0.5, -0.1, 0.45, -0.42, -0.34, 0.1, 0.45, 0.42, -0.34],
  ray: [0.16, -0.56, -0.22, 0.06, -0.22, 0.06, 0.22, -0.04, 0.22, -0.04, -0.16, 0.56],
  shield: poly([-0.4, -0.42, 0, -0.54, 0.4, -0.42, 0.34, 0.14, 0, 0.54, -0.34, 0.14]),
  slow: [...poly([-0.34, -0.5, 0.34, -0.5, 0, 0]), ...poly([0, 0, 0.34, 0.5, -0.34, 0.5])],
  bomb: [0, -0.54, 0, -0.2, 0, 0.2, 0, 0.54, -0.54, 0, -0.2, 0, 0.2, 0, 0.54, 0, -0.36, -0.36, -0.18, -0.18, 0.18, 0.18, 0.36, 0.36, 0.36, -0.36, 0.18, -0.18, -0.18, 0.18, -0.36, 0.36],
};
