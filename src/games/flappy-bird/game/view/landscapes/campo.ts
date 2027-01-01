import { FLOOR_Y } from "../../constants";
import { between } from "../../sim/rng";
import { rolling, type Brush } from "../brush";
import { shade, vary } from "../color";
import { lit, type Light } from "../light";
import { bush, groundStrip, hill, house, poplar, tree } from "./props";
import { TILE, type Landscape } from "./types";

/** Molino de agua de campo: torre de hierro y rueda de aspas. */
function windmill(b: Brush, y: number, h: number, l: Light): void {
  const iron = lit(l, "#7c8790", 0.22);
  const top = y - h;
  b.ink([-h * 0.13, y, -h * 0.03, top, h * 0.03, top, h * 0.13, y], 2.4, iron, 0.4);
  for (let k = 1; k < 5; k++) {
    const t = k / 5;
    const w = h * (0.13 - t * 0.1);
    b.ink([-w, y - h * t, w, y - h * (t + 0.12)], 1.3, iron, 0.3);
  }
  const r = h * 0.22;
  for (let a = 0; a < 12; a++) {
    const t = (a / 12) * Math.PI * 2;
    b.dab(Math.cos(t) * r * 0.64, top + Math.sin(t) * r * 0.64, r * 0.56, r * 0.2, t, vary(b.rng, lit(l, "#e9e2cf", 0.12), 0.1));
  }
  b.oval(0, top, r * 0.16, r * 0.16, lit(l, "#b8452f", 0.1));
  b.blob([-r * 0.2, top, -r * 1.3, top - r * 0.3, -r * 1.3, top + r * 0.3], lit(l, "#b8452f", 0.15), 0.5);
}

/** Lotes sembrados: franjas que siguen la loma. */
function field(b: Brush, top: (x: number) => number, x: number, w: number, dy: number, h: number, color: string, l: Light): void {
  const c = lit(l, color, 0.2);
  const pts: number[] = [];
  for (let i = 0; i <= 8; i++) pts.push((i / 8 - 0.5) * w, top(x + (i / 8 - 0.5) * w) + dy);
  for (let i = 8; i >= 0; i--) pts.push((i / 8 - 0.5) * w * 1.25, top(x + (i / 8 - 0.5) * w) + dy + h);
  b.slab(pts, c, { w: 5, len: 26, vary: 0.22 });
}

export const campo: Landscape = function* (s, l) {
  const { far, mid, near, ground, front } = s;
  const r = far.rng;

  const f1 = rolling(r, TILE, [[2, 24], [5, 12], [11, 4]]);
  yield* hill(far, (x) => 452 + f1(x), lit(l, "#7fae9c", 0.58), { strokes: 260, len: 60 });
  const f2 = rolling(r, TILE, [[3, 18], [7, 8]]);
  yield* hill(far, (x) => 500 + f2(x), lit(l, "#87b06c", 0.44), { strokes: 300 });
  for (let i = 0; i < 46; i++) {
    const x = r() * TILE;
    far.at(x, 20, () => far.foliage(0, 504 + f2(x), between(far.rng, 8, 16), 8, lit(l, "#5f8f5c", 0.46), 5));
  }
  yield;

  const m = rolling(r, TILE, [[2, 20], [5, 9], [9, 4]]);
  const mid1 = (x: number): number => 530 + m(x);
  yield* hill(mid, mid1, lit(l, "#9fbb52", 0.24), { strokes: 420 });
  const crops = ["#f0c23c", "#7fa843", "#d9a441", "#c9cf62", "#eab92f", "#8db54b"];
  for (let i = 0; i < 12; i++) {
    const x = (i + 0.5) * (TILE / 12) + between(r, -20, 20);
    mid.at(x, 110, () => field(mid, mid1, x, between(mid.rng, 80, 150), 10 + (i % 3) * 17, between(mid.rng, 12, 24), crops[i % crops.length], l));
  }
  yield;
  for (const x0 of [210, 1040]) {
    for (let i = 0; i < 7; i++) {
      const x = x0 + i * 17;
      mid.at(x, 20, () => poplar(mid, mid1(x) + 7, between(mid.rng, 62, 88), lit(l, "#4f8a4a", 0.26)));
    }
  }
  yield;
  mid.at(415, 60, () => {
    house(mid, mid1(415) + 12, 62, 30, lit(l, "#f4e6cb", 0.12), lit(l, "#c2573a", 0.14), lit(l, "#5a4a52", 0.14));
  });
  mid.at(490, 60, () => tree(mid, mid1(490) + 12, 58, lit(l, "#4d8646", 0.2), lit(l, "#7a5a44", 0.2)));
  mid.at(700, 60, () => windmill(mid, mid1(700) + 10, 110, l));
  mid.at(1330, 60, () => {
    house(mid, mid1(1330) + 12, 76, 34, lit(l, "#e9b7a0", 0.14), lit(l, "#8c4a44", 0.16), lit(l, "#54424c", 0.14), { windows: 3 });
  });
  mid.at(1400, 60, () => tree(mid, mid1(1400) + 14, 70, lit(l, "#5b9148", 0.2), lit(l, "#7a5a44", 0.2)));
  yield;

  const n = rolling(r, TILE, [[3, 9], [8, 4]]);
  yield* hill(near, (x) => 594 + n(x), lit(l, "#7ba23f", 0.06), { strokes: 260, len: 34, depth: 40 });
  for (let i = 0; i < 8; i++) {
    const x = i * 200 + between(r, 10, 150);
    near.at(x, 90, () => {
      if (i % 4 === 1) tree(near, 612 + n(x), between(near.rng, 100, 124), lit(l, "#4e8740", 0.06), lit(l, "#6e4e3a", 0.05));
      else bush(near, 612 + n(x), between(near.rng, 24, 40), lit(l, "#5b9440", 0.05), i % 2 ? lit(l, "#f4e9d0", 0) : undefined);
    });
    yield;
  }
  // Rollos de pasto.
  for (const x of [320, 395, 1180]) {
    near.at(x, 30, () => {
      near.oval(0, 600, 22, 19, lit(l, "#d9a93f", 0.04));
      for (let k = 0; k < 16; k++) near.dry(between(near.rng, -12, 12), between(near.rng, 588, 612), 18, 4, between(near.rng, -0.5, 0.5), vary(near.rng, lit(l, "#e2b64e", 0.03), 0.26), 0.7);
      near.oval(9, 600, 9, 16, lit(l, "#b9852f", 0.04), 0.5);
    });
  }
  const wood = lit(l, "#8a6a50", 0.05);
  for (let x = 0; x < TILE; x += 50) near.at(x, 30, () => near.dab(0, 604, 26, 3.6, Math.PI / 2, vary(near.rng, wood, 0.2)));
  near.ink([-5, 597, TILE + 5, 597], 1.1, shade(wood, 0.2), 0.3);
  near.ink([-5, 605, TILE + 5, 605], 1.1, shade(wood, 0.2), 0.3);
  yield;

  yield* groundStrip(ground, FLOOR_Y, lit(l, "#a8c64f", 0), lit(l, "#7ea43c", 0), lit(l, "#dcb878", 0));
  for (let i = 0; i < 90; i++) {
    const x = r() * TILE;
    const t = r();
    const y = FLOOR_Y + 2 + (t < 0.55 ? 0 : 74 + Math.pow(r(), 1.4) * 320);
    const h = 9 + (y - FLOOR_Y) * 0.085;
    ground.at(x, 40, () => {
      ground.tuft(0, y, h, 7, lit(l, "#5f8a33", 0));
      if (i % 3 === 0 && y > FLOOR_Y + 60) {
        const petal = lit(l, ["#fbf4df", "#f2c230", "#e0604a"][i % 9 === 0 ? 2 : i % 2], 0);
        for (let k = 0; k < 5; k++) ground.oval(Math.cos(k * 1.26) * h * 0.13, y - h + Math.sin(k * 1.26) * h * 0.13, h * 0.1, h * 0.1, petal);
        ground.oval(0, y - h, h * 0.07, h * 0.07, lit(l, "#a8642c", 0));
      }
    });
    if (i % 30 === 29) yield;
  }

  for (let i = 0; i < 60; i++) {
    const x = r() * TILE;
    front.at(x, 60, () => front.tuft(0, 8, between(front.rng, 30, 74), 6, lit(l, "#3f6b34", 0), 0.35));
  }
  yield;
  for (let i = 0; i < 9; i++) {
    const x = r() * TILE;
    front.at(x, 40, () => {
      const h = between(front.rng, 50, 84);
      front.ink([0, 8, 4, -h], 2.2, lit(l, "#3f6b34", 0));
      for (let k = 0; k < 8; k++) front.dab(4 + Math.cos(k * 0.785) * 8, -h + Math.sin(k * 0.785) * 8, 8, 5.5, k * 0.785, lit(l, "#fbf4df", 0));
      front.oval(4, -h, 5, 5, lit(l, "#eab92f", 0));
    });
  }
};
