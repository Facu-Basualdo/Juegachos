import { FLOOR_Y } from "../../constants";
import { between } from "../../sim/rng";
import { rolling, type Brush } from "../brush";
import { css, mix, shade, vary } from "../color";
import { lit, type Light } from "../light";
import { bush, groundStrip, hill, house, rock } from "./props";
import { TILE, type Landscape } from "./types";

function sailboat(b: Brush, y: number, h: number, l: Light, sail: string): void {
  b.blob([-h * 0.08, y - h * 0.16, -h * 0.08, y - h, h * 0.46, y - h * 0.16], lit(l, sail, 0.14), 1);
  b.blob([-h * 0.14, y - h * 0.2, -h * 0.14, y - h * 0.84, -h * 0.42, y - h * 0.2], lit(l, "#fdf3dc", 0.12), 1);
  b.blob([-h * 0.5, y - h * 0.12, h * 0.55, y - h * 0.12, h * 0.38, y + 2, -h * 0.36, y + 2], lit(l, "#9c4a3c", 0.12), 0.6);
}

function lighthouse(b: Brush, y: number, h: number, l: Light): void {
  const w = h * 0.12;
  for (let k = 0; k < 5; k++) {
    const t0 = k / 5;
    const t1 = (k + 1) / 5;
    const w0 = w * (1 - t0 * 0.38);
    const w1 = w * (1 - t1 * 0.38);
    b.slab([-w0, y - h * 0.8 * t0, -w1, y - h * 0.8 * t1, w1, y - h * 0.8 * t1, w0, y - h * 0.8 * t0],
      lit(l, k % 2 ? "#fbf1da" : "#d0503f", 0.12), { angle: 1.57, w: 4, len: 12, vary: 0.16 });
  }
  const top = y - h * 0.8;
  if (l.stars) {
    const beam = b.ctx.createLinearGradient(0, 0, -340, 0);
    beam.addColorStop(0, css([255, 243, 184], 0.34));
    beam.addColorStop(1, css([255, 243, 184], 0));
    b.ctx.fillStyle = beam;
    b.ctx.beginPath();
    b.ctx.moveTo(0, top - h * 0.07);
    b.ctx.lineTo(-340, top - 60);
    b.ctx.lineTo(-340, top + 26);
    b.ctx.fill();
  }
  b.blob([-w * 0.8, top, -w * 0.8, top - 4, w * 0.8, top - 4, w * 0.8, top], lit(l, "#3f4358", 0.14), 0.3);
  b.blob([-w * 0.44, top - 4, -w * 0.44, top - h * 0.13, w * 0.44, top - h * 0.13, w * 0.44, top - 4], [255, 236, 160], 0.3);
  b.blob([-w * 0.62, top - h * 0.13, 0, top - h * 0.2, w * 0.62, top - h * 0.13], lit(l, "#d0503f", 0.12), 0.3);
}

export const costa: Landscape = function* (s, l) {
  const { far, mid, near, ground, front } = s;
  const r = far.rng;

  // El mar es una sola mancha con horizonte recto; las islas van apenas encima.
  const horizon = 452;
  const isles = rolling(r, TILE, [[2, 26], [3, 20], [7, 7]]);
  yield* hill(far, (x) => Math.min(horizon + 2, horizon + 12 + isles(x)), lit(l, "#7f9aa8", 0.56), { strokes: 130, depth: 40 });
  const sea = lit(l, "#3f9db5", 0.32);
  const deep = lit(l, "#2f7f9e", 0.2);
  yield* hill(far, () => horizon, sea, { strokes: 0, crest: 0.3 });
  for (let i = 0; i < 620; i++) {
    const x = r() * TILE;
    const t = r();
    const y = horizon + 4 + t * 180;
    const tone = vary(r, mix(sea, deep, t), 0.2);
    far.at(x, 90, () => far.dry(0, y, between(far.rng, 30, 110) * (0.5 + t), 3 + t * 6, 0, tone, 0.6));
    if (i % 120 === 119) yield;
  }
  // Destellos del sol o de la luna.
  for (let i = 0; i < 150; i++) {
    const t = Math.pow(r(), 1.6);
    const x = r() * TILE;
    far.at(x, 40, () => far.dry(0, horizon + 5 + t * 150, 14 + t * 30, 3, 0, l.disc, 0.5));
  }
  for (const [x, h, sail] of [[180, 34, "#f0b04a"], [620, 26, "#fdf3dc"], [1120, 40, "#d9604a"], [1420, 24, "#fdf3dc"]] as const) {
    far.at(x, 50, () => sailboat(far, horizon + 14 + h * 0.5, h, l, sail));
  }
  yield;

  // Una punta de tierra con faro; el resto de la hoja queda abierta al mar.
  const point = rolling(r, TILE, [[1, 46], [2, 18], [6, 6]]);
  const land = (x: number): number => 566 + point(x);
  let peakX = 0;
  for (let x = 0; x < TILE; x += 10) if (land(x) < land(peakX)) peakX = x;
  yield* hill(mid, land, lit(l, "#7f9f62", 0.2), { strokes: 320, depth: 70 });
  for (let i = 0; i < 40; i++) {
    const x = r() * TILE;
    mid.at(x, 40, () => bush(mid, land(x) + between(mid.rng, 4, 24), between(mid.rng, 8, 18), lit(l, "#5f8a55", 0.2)));
  }
  yield;
  mid.at(peakX, 340, () => lighthouse(mid, land(peakX) + 8, 132, l));
  mid.at(peakX + 74, 40, () => house(mid, land(peakX + 74) + 10, 48, 26, lit(l, "#fbf1da", 0.12), lit(l, "#c2573a", 0.14), lit(l, l.stars ? "#ffcf6b" : "#54566a", 0.06)));
  for (let i = 0; i < 90; i++) {
    const x = r() * TILE;
    const y = between(r, 592, 612);
    if (land(x) < y - 20) continue;
    mid.at(x, 50, () => mid.dry(0, y, 50, 4, 0, lit(l, "#fdf6e6", 0.1), 0.5));
  }
  yield;

  const dune = rolling(r, TILE, [[2, 13], [5, 6]]);
  const near1 = (x: number): number => 594 + dune(x);
  yield* hill(near, near1, lit(l, "#ecd09a", 0.05), { strokes: 260, depth: 36, len: 50 });
  for (let i = 0; i < 46; i++) {
    const x = r() * TILE;
    near.at(x, 40, () => near.tuft(0, near1(x) + 5, between(near.rng, 16, 34), 8, lit(l, "#7f9152", 0.04), 0.6));
  }
  yield;
  // Casillas de playa y sombrillas.
  const huts = ["#e26a4f", "#4fa3a8", "#f0b04a", "#fbf1da"];
  for (let k = 0; k < 4; k++) {
    const x = 240 + k * 52;
    near.at(x, 40, () => {
      const wall = lit(l, huts[k], 0.05);
      near.slab([-20, 622, -20, 566, 20, 566, 20, 622], wall, { angle: 1.57, w: 5, len: 24, vary: 0.2 });
      near.slab([-25, 568, 0, 544, 25, 568], shade(wall, 0.36), { w: 4, len: 14 });
      near.blob([-9, 622, -9, 582, 9, 582, 9, 622], shade(wall, -0.3), 0.5);
    });
  }
  for (const [x, c] of [[760, "#e26a4f"], [860, "#4fa3a8"], [1330, "#f0b04a"]] as const) {
    near.at(x, 50, () => {
      near.ink([0, 622, 5, 560], 3, lit(l, "#8a6a50", 0.05), 0.3);
      for (let k = 0; k < 6; k++) {
        const x0 = -37 + k * 14;
        near.blob([5, 538, x0, 563 + Math.abs(k - 3) * 1.6, x0 + 7, 569, x0 + 14, 563 + Math.abs(k - 2) * 1.6], lit(l, k % 2 ? "#fbf1da" : c, 0.04), 0.5);
      }
    });
  }
  for (const x of [1040, 1120, 1500]) near.at(x, 60, () => rock(near, 624, between(near.rng, 50, 84), between(near.rng, 24, 44), lit(l, "#7d7584", 0.05)));
  yield;

  yield* groundStrip(ground, FLOOR_Y, lit(l, "#fbe6b8", 0), lit(l, "#e2bd80", 0), lit(l, "#f3d9a2", 0));
  for (let i = 0; i < 120; i++) {
    const x = r() * TILE;
    const y = i % 4 === 0 ? FLOOR_Y + 2 : FLOOR_Y + 76 + Math.pow(r(), 1.4) * 330;
    const size = 5 + (y - FLOOR_Y) * 0.055;
    ground.at(x, 60, () => {
      if (i % 4 === 0) ground.tuft(0, y, 12, 7, lit(l, "#8a9a58", 0), 0.7);
      else if (i % 4 === 1) {
        // Caracola.
        const c = lit(l, i % 8 === 1 ? "#f2a08a" : "#fdf3dc", 0);
        ground.oval(0, y, size, size * 0.72, shade(c, -0.24));
        for (let k = -2; k <= 2; k++) ground.dab(k * size * 0.3, y - size * 0.1, size * 1.1, size * 0.22, 1.57 + k * 0.22, c);
      } else ground.dry(0, y, size * 12, size * 0.9, between(ground.rng, -0.06, 0.06), lit(l, i % 2 ? "#c99c62" : "#fbe6b8", 0), 0.6);
    });
    if (i % 25 === 24) yield;
  }

  for (let i = 0; i < 46; i++) {
    const x = r() * TILE;
    front.at(x, 90, () => front.tuft(0, 10, between(front.rng, 40, 80), 10, lit(l, i % 3 ? "#5f7546" : "#8a8a4c", 0), 0.6));
    if (i % 16 === 15) yield;
  }
};
