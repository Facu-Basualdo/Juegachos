import { FLOOR_Y } from "../../constants";
import { between, type Rng } from "../../sim/rng";
import { rolling, type Brush } from "../brush";
import { shade, vary } from "../color";
import { lit } from "../light";
import { bush, groundStrip, hill, rock } from "./props";
import { TILE, type Landscape } from "./types";

/** Cresta de picos que cierra sobre si misma. */
function peaks(rng: Rng, count: number, high: number, low: number): (x: number) => number {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < count; i++) {
    xs.push(((i + between(rng, -0.25, 0.25)) * TILE) / count);
    ys.push(i % 2 === 0 ? between(rng, 0.55, 1) * high : between(rng, 0, 1) * low);
  }
  const rough = rolling(rng, TILE, [[23, 4], [41, 2.6]]);
  return (x) => {
    const q = ((x % TILE) + TILE) % TILE;
    for (let i = 0; i < count; i++) {
      const x0 = xs[i];
      const last = i === count - 1;
      const x1 = last ? xs[0] + TILE : xs[i + 1];
      const p = q < xs[0] ? q + TILE : q;
      if (p >= x0 && p <= x1) {
        const t = (p - x0) / (x1 - x0);
        return -(ys[i] + (ys[(i + 1) % count] - ys[i]) * t) + rough(x);
      }
    }
    return 0;
  };
}

/** Cardon: el cactus de brazos de la quebrada. */
function cardon(b: Brush, y: number, h: number, green: ReturnType<typeof lit>): void {
  const w = h * 0.15;
  const arm = (x: number, from: number, to: number, aw: number): void => {
    b.dab(x, (from + to) / 2, Math.abs(from - to), aw, Math.PI / 2, green);
    for (let k = -1; k <= 1; k++) b.dab(x + k * aw * 0.28, (from + to) / 2, Math.abs(from - to) * 0.94, aw * 0.1, Math.PI / 2, shade(green, k > 0 ? 0.3 : -0.22));
  };
  b.dab(-w * 0.9, y - h * 0.4, w * 1.6, w * 0.7, 0, green);
  arm(-w * 1.75, y - h * 0.4, y - h * 0.72, w * 0.72);
  b.dab(w * 0.9, y - h * 0.52, w * 1.5, w * 0.66, 0, green);
  arm(w * 1.65, y - h * 0.52, y - h * 0.84, w * 0.68);
  arm(0, y, y - h, w);
  b.oval(0, y - h - w * 0.5, w * 0.3, w * 0.22, [250, 236, 220]);
}

export const sierras: Landscape = function* (s, l) {
  const { far, mid, near, ground, front } = s;
  const r = far.rng;

  // Cordillera con nieve.
  const p1 = peaks(r, 14, 150, 40);
  const ridge1 = (x: number): number => 470 + p1(x);
  const stone = lit(l, "#7f86a6", 0.5);
  yield* hill(far, ridge1, stone, { strokes: 380, len: 54, depth: 150, vary: 0.16 });
  const snow = lit(l, "#fdf7ec", 0.2);
  for (let x = 0; x < TILE; x += 4) {
    const y = ridge1(x);
    if (y > 392) continue;
    const slope = Math.atan2(ridge1(x + 8) - ridge1(x - 8), 16);
    const deep = (392 - y) * between(r, 0.3, 0.8);
    far.at(x, 20, () => far.dab(0, y + deep * 0.5, deep * 0.5, 6, 1.57 + slope * 0.35, slope > 0 ? snow : shade(snow, -0.18), 0.8));
  }
  yield;
  const p2 = peaks(r, 18, 80, 24);
  yield* hill(far, (x) => 520 + p2(x), lit(l, "#a5788a", 0.38), { strokes: 360, depth: 100, len: 40 });

  // Cerros de colores: franjas de mineral que ondulan juntas.
  const m = rolling(r, TILE, [[2, 30], [5, 15], [11, 5]]);
  const fold = rolling(r, TILE, [[4, 9], [7, 5]]);
  const strata = ["#c9624a", "#e3975a", "#f0cf9a", "#a84d55", "#d97f5b", "#8f6a78", "#e9b673", "#b5564c"];
  for (let k = 0; k < strata.length; k++) {
    const top = (x: number): number => 496 + m(x) * (1 - k * 0.09) + k * 15 + (k ? fold(x + k * 60) * 0.5 : 0);
    yield* hill(mid, top, lit(l, strata[k], 0.2), { strokes: 130, depth: 26, len: 50, w: 6, crest: k ? 0.05 : 0.28, vary: 0.13 });
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * TILE;
    mid.at(x, 30, () => cardon(mid, 540 + m(x) * 0.5 + between(mid.rng, 20, 50), between(mid.rng, 20, 38), lit(l, "#5f7f5a", 0.2)));
  }
  yield;

  const n = rolling(r, TILE, [[3, 8], [7, 4]]);
  yield* hill(near, (x) => 598 + n(x), lit(l, "#b8694a", 0.05), { strokes: 220, depth: 40, len: 30 });
  for (let i = 0; i < 11; i++) {
    const x = i * 146 + between(r, 0, 90);
    near.at(x, 90, () => {
      if (i % 3 === 0) cardon(near, 620, between(near.rng, 84, 126), lit(l, "#4f7a50", 0.04));
      else if (i % 3 === 1) rock(near, 622, between(near.rng, 60, 110), between(near.rng, 30, 56), lit(l, "#a8604c", 0.05));
      else {
        bush(near, 618, 24, lit(l, "#a8994a", 0.04));
        rock(near, 622, 44, 22, lit(l, "#c47f5e", 0.04));
      }
    });
    yield;
  }

  yield* groundStrip(ground, FLOOR_Y, lit(l, "#f0bf86", 0), lit(l, "#bd6f4b", 0), lit(l, "#e3a271", 0));
  for (let i = 0; i < 110; i++) {
    const x = r() * TILE;
    const y = i % 3 === 0 ? FLOOR_Y + 3 : FLOOR_Y + 78 + Math.pow(r(), 1.4) * 330;
    const size = 7 + (y - FLOOR_Y) * 0.1;
    ground.at(x, 70, () => {
      if (i % 3 === 0) ground.tuft(0, y, 11, 8, lit(l, "#c9a34a", 0), 0.7);
      else if (i % 3 === 1) rock(ground, y, size * 2.2, size, vary(ground.rng, lit(l, "#a8604c", 0), 0.2));
      else ground.tuft(0, y, size * 1.5, 9, lit(l, "#b88f42", 0), 0.8);
    });
    if (i % 25 === 24) yield;
  }

  // Paja brava.
  for (let i = 0; i < 34; i++) {
    const x = r() * TILE;
    front.at(x, 90, () => front.tuft(0, 10, between(front.rng, 44, 88), 15, lit(l, i % 3 ? "#a87c34" : "#8a5a34", 0), 0.7));
    if (i % 12 === 11) yield;
  }
};
