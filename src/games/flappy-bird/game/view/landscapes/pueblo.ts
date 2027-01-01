import { FLOOR_Y } from "../../constants";
import { between } from "../../sim/rng";
import { rolling, type Brush } from "../brush";
import { shade, vary } from "../color";
import { lit, type Light } from "../light";
import { bush, groundStrip, hill, house, poplar, tree } from "./props";
import { TILE, type Landscape } from "./types";

const WALLS = ["#f3dcb8", "#e58e6e", "#f0b95a", "#a9c8bd", "#f2c9bb", "#d9cfe0", "#eda27c"];
const ROOFS = ["#b9503a", "#a3493f", "#c86a42"];

/** Iglesia de pueblo: una torre con campanario y la nave al costado. */
function church(b: Brush, y: number, h: number, l: Light): void {
  const wall = lit(l, "#fbf0d8", 0.24);
  const roof = lit(l, "#b9503a", 0.3);
  const hole = lit(l, "#5b4a5c", 0.16);
  const w = h * 0.2;
  b.slab([w * 0.6, y, w * 0.6, y - h * 0.42, w * 3.4, y - h * 0.42, w * 3.4, y], wall, { angle: Math.PI / 2, w: 6, len: 24, vary: 0.1 });
  b.slab([w * 0.4, y - h * 0.41, w * 1.1, y - h * 0.58, w * 3.1, y - h * 0.58, w * 3.6, y - h * 0.41], roof, { angle: 1.57, w: 5, len: 14 });
  b.slab([-w, y, -w, y - h * 0.74, w, y - h * 0.74, w, y], wall, { angle: Math.PI / 2, w: 6, len: 30, vary: 0.12 });
  b.dry(-w * 0.72, y - h * 0.36, h * 0.8, w * 0.5, Math.PI / 2, shade(wall, -0.25), 0.5);
  b.slab([-w * 1.15, y - h * 0.73, 0, y - h, w * 1.15, y - h * 0.73], roof, { angle: 1.57, w: 4, len: 14 });
  b.oval(0, y - h * 0.61, w * 0.42, w * 0.62, hole);
  b.oval(0, y - h * 0.59, w * 0.2, w * 0.24, lit(l, "#e0a93c", 0.1));
  b.oval(0, y - h * 0.36, w * 0.34, w * 0.34, hole);
  b.ink([0, y - h, 0, y - h * 1.1], 2, hole, 0.2);
  b.ink([-4, y - h * 1.07, 4, y - h * 1.07], 1.8, hole, 0.2);
  b.blob([w * 1.7, y, w * 1.7, y - h * 0.18, w * 2.2, y - h * 0.18, w * 2.2, y], hole);
}

export const pueblo: Landscape = function* (s, l) {
  const { far, mid, near, ground, front } = s;
  const r = far.rng;

  const f1 = rolling(r, TILE, [[2, 30], [3, 16], [9, 5]]);
  yield* hill(far, (x) => 440 + f1(x), lit(l, "#8fa9a8", 0.6), { strokes: 260, len: 60 });
  const f2 = rolling(r, TILE, [[2, 20], [5, 8]]);
  yield* hill(far, (x) => 496 + f2(x), lit(l, "#a7a873", 0.46), { strokes: 260 });
  for (let i = 0; i < 56; i++) {
    const x = r() * TILE;
    far.at(x, 24, () =>
      house(far, 508 + f2(x) + between(far.rng, 0, 14), between(far.rng, 16, 28), between(far.rng, 12, 22),
        lit(l, WALLS[i % 7], 0.44), lit(l, ROOFS[i % 3], 0.44), lit(l, "#5b4a5c", 0.5), { windows: 2 }));
    if (i % 14 === 13) yield;
  }

  // La cuadra del pueblo: fachadas pegadas, todas distintas.
  const base = 596;
  let x = 0;
  let i = 0;
  while (x < TILE - 30) {
    const w = Math.min(between(r, 58, 96), TILE - x);
    const cx = x + w / 2;
    const floors = r() < 0.45 ? 2 : 1;
    const h = (floors === 2 ? between(r, 80, 104) : between(r, 48, 62));
    const wall = lit(l, WALLS[(i * 3) % 7], 0.3);
    const roof = lit(l, ROOFS[i % 3], 0.34);
    if (i === 4 || i === 15) {
      mid.at(cx, 130, () => church(mid, base, 172, l));
    } else {
      mid.at(cx, 60, () =>
        house(mid, base, w, h, wall, roof, lit(l, l.stars ? "#ffcf6b" : "#5d4c5e", l.stars ? 0 : 0.14), { flat: i % 3 === 1, windows: w > 78 ? 3 : 2, floors }));
    }
    if (i % 4 === 2) mid.at(x + w, 30, () => poplar(mid, base, between(mid.rng, 84, 120), lit(l, "#4d7a52", 0.18), 0.1));
    x += w;
    i++;
    yield;
  }

  const n = rolling(r, TILE, [[2, 3]]);
  yield* hill(near, (q) => 600 + n(q), lit(l, "#c98d62", 0.06), { strokes: 120, depth: 30, len: 30 });
  // Tapial encalado con enredadera, faroles y naranjos.
  const plaster = lit(l, "#f2ddb9", 0.06);
  for (let k = 0; k < 6; k++) {
    const wx = k * 266 + 60;
    const ww = between(r, 120, 170);
    near.at(wx, 110, () => {
      near.slab([-ww / 2, 626, -ww / 2, 578, ww / 2, 578, ww / 2, 626], plaster, { w: 7, len: 26, vary: 0.14 });
      near.slab([-ww / 2 - 3, 580, -ww / 2 - 3, 572, ww / 2 + 3, 572, ww / 2 + 3, 580], lit(l, "#b9503a", 0.06), { w: 4, len: 14, vary: 0.24 });
      if (k % 2 === 0) bush(near, 588, 24, lit(l, "#5d8c48", 0.05), lit(l, "#d8478a", 0.02));
    });
    near.at(wx + 130, 70, () => {
      if (k % 2 === 1) {
        tree(near, 622, 100, lit(l, "#4f8446", 0.05), lit(l, "#6e4e3a", 0.05));
        for (let o = 0; o < 9; o++) near.oval(between(near.rng, -26, 26), between(near.rng, 536, 566), 3.4, 3.4, lit(l, "#f08c2c", 0));
      } else {
        const iron = lit(l, "#3f3c4c", 0.06);
        near.ink([0, 624, 0, 520], 3.4, iron, 0.3);
        near.ink([-8, 520, 8, 520], 2.4, iron, 0.3);
        near.blob([-6, 518, -8, 502, 8, 502, 6, 518], lit(l, "#ffdf8c", 0), 0.4);
        if (l.stars) near.oval(0, 510, 30, 30, lit(l, "#ffe9b0", 0), 0.16);
        near.blob([-9, 502, 0, 494, 9, 502], iron, 0.4);
      }
    });
    yield;
  }

  yield* groundStrip(ground, FLOOR_Y, lit(l, "#f0d6a8", 0), lit(l, "#c99466", 0), null);
  // Empedrado: hileras que crecen hacia el lector.
  let y = FLOOR_Y + 24;
  let size = 15;
  while (y < ground.bottom) {
    const cols = Math.round(TILE / (size * 2.3));
    for (let c = 0; c < cols; c++) {
      const sx = ((c + (Math.round(y) % 2) * 0.5) * TILE) / cols + between(r, -2, 2);
      const sy = y;
      const sz = size;
      ground.at(sx, sz * 2, () => {
        const tone = vary(ground.rng, lit(l, ["#d9a877", "#c48d68", "#e2b98a", "#b98a72"][Math.floor(ground.rng() * 4)], 0), 0.1);
        ground.oval(0, sy + 2, sz, sz * 0.52, shade(tone, -0.34));
        ground.oval(0, sy, sz * 0.97, sz * 0.48, tone);
        ground.dry(sz * 0.2, sy - sz * 0.16, sz * 1.1, sz * 0.3, 0, shade(tone, 0.3), 0.6);
      });
    }
    y += size * 1.16;
    size *= 1.16;
    yield;
  }

  for (let k = 0; k < 6; k++) {
    const fx = k * 266 + between(r, 0, 170);
    front.at(fx, 70, () => {
      const pot = lit(l, "#a8492f", 0);
      const leaf = lit(l, "#3f6b3e", 0);
      bush(front, -18, 34, leaf, lit(l, k % 2 ? "#e8483f" : "#f4a8c0", 0));
      front.slab([-24, -26, 24, -26, 19, 14, -19, 14], pot, { angle: 1.57, w: 6, len: 20 });
      front.slab([-27, -30, 27, -30, 27, -21, -27, -21], shade(pot, 0.16), { w: 4, len: 20 });
    });
    yield;
  }
};
