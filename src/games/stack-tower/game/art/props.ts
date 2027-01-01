import { BASE_WIDTH, BLOCK_HEIGHT } from "../constants";
import { curve, disc, join, noise, poly, rect, star, type Sheet, type SpriteDef } from "./paper";

/** Papeles de los bloques y las piezas que los acompanan (broches, globo, avioncito, estrella). */

type Pattern = (s: Sheet, color: string) => void;

const W = BASE_WIDTH;
const H = BLOCK_HEIGHT;

const pinstripes: Pattern = (s, c) => {
  for (let x = 6; x < W; x += 15) s.ink(c, rect(x, 0, 6, H));
};
const ribbon: Pattern = (s, c) => s.ink(c, join(rect(0, 9, W, 3), rect(0, 15, W, 10), rect(0, 28, W, 3)));
/** Guarda de medialunas, como el papel de una caja de alfajores. */
const scallop: Pattern = (s, c) => {
  for (let x = 0; x < W; x += 24) {
    s.ink(c, curve(`M${x} 34 a12 15 0 0 1 24 0 z`));
    s.ink(c, disc(x + 12, 10, 3));
  }
  s.ink(c, rect(0, 1, W, 2.4));
};
const gingham: Pattern = (s, c) => {
  s.g.globalAlpha = 0.55;
  for (let x = 0; x < W; x += 20) s.ink(c, rect(x, 0, 10, H));
  for (let y = 0; y < H; y += 20) s.ink(c, rect(0, y, W, 10));
  s.g.globalAlpha = 1;
};
const gores: Pattern = (s, c) => {
  const [a, b] = c.split("|");
  for (let x = 0; x < W; x += 40) {
    s.ink(a, poly(x, H, x + 20, 0, x + 40, H));
    s.ink(b, poly(x + 20, 0, x + 40, 0, x + 40, H));
  }
};
const dots: Pattern = (s, c) => {
  for (let i = 0, x = 10; x < W; x += 15, i++) s.ink(c, join(disc(x, i % 2 ? 11 : 29, 4.4), disc(x, i % 2 ? 41 : -1, 4.4)));
};
const zigzag: Pattern = (s, c) => {
  let d = "M-10 27";
  for (let x = -10; x < W + 10; x += 20) d += " l10 -14 l10 14";
  s.line(c, 5, curve(d));
  s.ink(c, join(rect(0, 4, W, 2.4), rect(0, 34, W, 2.4)));
};
const graph: Pattern = (s, c) => {
  let fine = "";
  let bold = "";
  for (let x = 0; x <= W; x += 8) (x % 40 === 0 ? (bold += `M${x} 0 V${H} `) : (fine += `M${x} 0 V${H} `));
  for (let y = 0; y <= H; y += 8) fine += `M0 ${y} H${W} `;
  s.g.globalAlpha = 0.5;
  s.line(c, 0.9, curve(fine));
  s.g.globalAlpha = 1;
  s.line(c, 1.6, curve(bold));
};
const foil: Pattern = (s, c) => {
  for (let i = 0, x = 0; x < W; i++) {
    const w = 16 + noise(i + 60) * 22;
    const lean = (noise(i + 90) - 0.5) * 24;
    s.ink(i % 2 ? c : "rgba(255,255,255,0.42)", poly(x, 0, x + w * 0.6, 0, x + w * 0.6 + lean, H, x + lean, H));
    x += w;
  }
};
const speckle: Pattern = (s, c) => {
  for (let i = 0; i < 46; i++) {
    const r = 1.2 + noise(i + 30) * 4.2;
    s.ink(c, disc(noise(i + 1) * W, noise(i + 2000) * H, r, r * 0.86));
  }
};
const orbits: Pattern = (s, c) => {
  for (let x = 24; x < W; x += 48) {
    s.line(c, 2, disc(x, 20, 15));
    s.ink(c, join(disc(x, 20, 5), disc(x + 10.6, 9.4, 3.2)));
    s.ink(c, star(x + 24, x % 96 === 24 ? 12 : 28, 4.4, 4, 0.34));
  }
};

/** Un papel de bloque: la cara completa (la base entera); cada bloque muestra su recorte. */
function paper(base: string, ink: string, pattern: Pattern): SpriteDef {
  return {
    box: [0, 0, W, H],
    draw(s) {
      const face = rect(0, 0, W, H);
      s.ink(base, face);
      s.g.save();
      s.g.clip(face);
      pattern(s, ink);
      s.g.restore();
    },
  };
}

/** Papeles de cada franja, en el orden de BANDS. Nunca dorado: eso es del perfecto. */
export const BLOCK_PAPERS: readonly (readonly SpriteDef[])[] = [
  [paper("#c98d58", "#8a5733", ribbon), paper("#d14b3c", "#f6dfc2", ribbon), paper("#2b766f", "#d9ecd9", scallop), paper("#e9d3a6", "#a5633a", scallop)],
  [paper("#2d67a8", "#dbe9f2", pinstripes), paper("#f6ead2", "#cf4338", gingham), paper("#c9473a", "#f8dfc8", pinstripes), paper("#f6ead2", "#2c7a5b", gingham)],
  [paper("#fff3da", "#d9403c|#2f6fa8", gores), paper("#fff3da", "#7d459b|#ef7452", gores), paper("#fff3da", "#1f8473|#e04f77", gores)],
  [paper("#6b2b5f", "#ffc9a0", dots), paper("#15606d", "#f8e3c0", zigzag), paper("#8f2440", "#ffd9bd", dots), paper("#3a3474", "#ffb48c", zigzag)],
  [paper("#f6eeda", "#2f8fb5", graph), paper("#f6c6cf", "#b8446b", graph), paper("#c8ecdf", "#25806e", graph)],
  [paper("#c3cedb", "#8798b2", foil), paper("#e0557a", "#a82f58", foil), paper("#4fa5dd", "#2a6fae", foil), paper("#57b894", "#2a8068", foil)],
  [paper("#ece5d6", "#bcb3a6", speckle), paper("#f0a184", "#c56a55", speckle), paper("#a9b8ea", "#6f7fc4", speckle)],
  [paper("#f0609a", "#ffe3ee", orbits), paper("#37b5aa", "#e0fff6", orbits), paper("#ff8a5c", "#fff0de", orbits), paper("#8f7cf5", "#eee8ff", orbits)],
];

/** Color de las dos hojas del lomo, por franja. */
export const BLOCK_SPINES: readonly string[] = ["#fff0d8", "#fff6e4", "#fff3da", "#ffd9b0", "#e9def2", "#eef3f8", "#fffaf0", "#fff2f8"];

/** Estrella dorada del encastre perfecto. */
export const goldStar: SpriteDef = {
  box: [-15, -15, 15, 15],
  draw(s) {
    s.cut("#fff8e2", star(0, 0, 15, 5, 0.52), 2.5);
    s.cut("#f5b82e", star(0, 0, 11.5, 5, 0.5), 1);
    s.ink("rgba(255,255,255,0.55)", poly(0, -10.6, 0, 0, -2.9, -3.8));
  },
};

/** Broche de la ropa: el bloque que se queda quieto en las puntas. */
export const clip: SpriteDef = {
  box: [-10, -22, 10, 14],
  draw(s) {
    s.cut("#b8703f", poly(-7, -22, -1, -22, 1.5, 12, -5, 12), 3);
    s.cut("#dc9a5e", poly(7, -22, 1, -22, -1.5, 12, 5, 12), 3);
    s.ink("#57607a", rect(-6, -7, 12, 4));
  },
};

/** Globo de feria: el bloque que se hamaca. */
export const partyBalloon: SpriteDef = {
  box: [-24, -96, 24, 2],
  draw(s) {
    s.line("rgba(60,40,70,0.75)", 1.5, curve("M0 0 q-7 -16 0 -30 t0 -12"));
    s.cut("#e5484d", curve("M0 -94 C18 -94 24 -80 24 -70 C24 -56 10 -46 4 -42 H-4 C-10 -46 -24 -56 -24 -70 C-24 -80 -18 -94 0 -94 z"), 5);
    s.ink("rgba(255,255,255,0.5)", curve("M-8 -88 C-16 -84 -18 -74 -17 -66 C-13 -72 -11 -80 -8 -88 z"));
    s.cut("#b8323a", poly(-5, -38, 0, -43, 5, -38), 1);
  },
};

/** Avioncito de papel (mira a la derecha): el bloque que acelera. */
export const paperPlane: SpriteDef = {
  box: [-34, -24, 34, 20],
  draw(s) {
    s.cut("#cfd8e6", poly(-20, 2, 32, -8, -12, 18), 3);
    s.cut("#fffdf6", poly(-32, -20, 32, -8, -20, 3), 4);
    s.cut("#e8edf4", poly(-20, 2, 32, -8, -13, 9), 1.5);
  },
};

/** Banderin que corona la torre al final de la partida. */
export const pennant: SpriteDef = {
  box: [-3, -76, 46, 2],
  draw(s) {
    s.cut("#4d3a55", rect(-1.5, -74, 3, 76), 2);
    s.cut("#e5484d", poly(1, -74, 44, -60, 1, -44), 4);
    s.cut("#fff3d2", star(13, -59.5, 7, 5), 1);
  },
};

/** Escalon de la vereda en el que se apoya la base. */
export const plinth: SpriteDef = {
  box: [-162, -2, 162, 26],
  draw(s) {
    s.cut("#8d6f6a", rect(-160, 8, 320, 18), 4);
    s.cut("#b3928a", rect(-142, -2, 284, 13), 3);
  },
};
