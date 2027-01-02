import type { Ball, LevelDef } from "./Level";

/**
 * Los 30 niveles. Coordenadas en casillas, el entero es el centro de la casilla (ver
 * `Level.ts`). Todos los verifica `scripts/casi-imposible/check-levels.ts`: despues de
 * tocar uno, correrlo.
 */

/** Cuanto se pasa la bolita del centro de la casilla final para rebotar contra la pared. */
const E = 0.25;

const r = (from: number, to: number, step = 1): number[] => {
  const out: number[] = [];
  for (let i = from; i <= to + 1e-9; i += step) out.push(i);
  return out;
};

/** Ida y vuelta por la fila `y`, de pared a pared entre las columnas `a` y `b`. */
const H = (y: number, a: number, b: number, v: number, ph = 0): Ball => ({
  k: "line", x1: a - E, y1: y, x2: b + E, y2: y, v, ph,
});
/** Ida y vuelta por la columna `x`. */
const V = (x: number, a: number, b: number, v: number, ph = 0): Ball => ({
  k: "line", x1: x, y1: a - E, x2: x, y2: b + E, v, ph,
});
const D = (x1: number, y1: number, x2: number, y2: number, v: number, ph = 0): Ball => ({
  k: "line", x1, y1, x2, y2, v, ph,
});
/** Molinete: `n` brazos con bolitas en cada radio de `radii`. */
const arms = (cx: number, cy: number, n: number, radii: number[], w: number, a = 0): Ball[] =>
  r(0, n - 1).flatMap((i) => radii.map((rad): Ball => ({ k: "orbit", cx, cy, r: rad, a: a + (360 / n) * i, w })));
/** Circuito con bolitas en las fases dadas (0..1). */
const loop = (pts: [number, number][], v: number, phases: number[]): Ball[] =>
  phases.map((ph): Ball => ({ k: "loop", pts, v, ph }));
const even = (n: number, off = 0): number[] => r(0, n - 1).map((i) => i / n + off);
const rect = (x0: number, y0: number, x1: number, y1: number, cw = true): [number, number][] =>
  cw ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];

export const LEVELS: LevelDef[] = [
  // ---------- 1 a 5 · Lavanda: para entrar en confianza ----------
  {
    name: "Este es fácil. Disfrutalo.",
    map: [
      "   ............   ",
      "SSS............GGG",
      "SSS............GGG",
      "SSS............GGG",
      "   ............   ",
    ],
    balls: r(4, 14, 2).map((x, i) => V(x, 0, 4, 4.5, i % 2 ? 0.5 : 0)),
  },
  {
    name: "Van y vienen. Vos también.",
    map: [
      "SSS           ...GGG",
      "SSS ............ GGG",
      "SSS ............ GGG",
      "SSS ............ GGG",
      "SSS ............ GGG",
      "SSS ............ GGG",
      "SSS..            GGG",
    ],
    balls: r(1, 5).map((y) => H(y, 4, 15, 7, y % 2 ? 0.5 : 0)),
  },
  {
    name: "Una vuelta manzana y volvés.",
    map: [
      "   ...o...   ",
      "   .......   ",
      "   ..   ..   ",
      "SSS..   ..GGG",
      "SSS..   ..GGG",
      "   ..   ..   ",
      "   .......   ",
      "   ...o...   ",
    ],
    balls: [
      ...loop(rect(3, 0, 9, 7), 3, even(4)),
      ...loop(rect(4, 1, 8, 6, false), 2.6, even(3, 0.1)),
    ],
  },
  {
    name: "Un molinete, como en la cancha.",
    map: [
      "   ....o....   ",
      "   .........   ",
      "   .........   ",
      "SSS.........GGG",
      "SSS.........GGG",
      "SSS.........GGG",
      "   .........   ",
      "   .........   ",
      "   ....o....   ",
    ],
    balls: arms(7, 4, 2, r(0.9, 4.1, 0.8), 78),
  },
  {
    name: "Pasillo largo, paciencia corta.",
    map: [
      "SS..............",
      "SS..............",
      "              ..",
      "................",
      "................",
      "..              ",
      "..............GG",
      "..............GG",
    ],
    balls: [
      ...r(4, 12, 2).map((x, i) => V(x, 0, 1, 1.7, i * 0.25)),
      ...r(3, 12, 3).map((x, i) => V(x, 3, 4, 2, i * 0.5)),
      ...r(3, 11, 2).map((x, i) => V(x, 6, 7, 1.9, i * 0.25)),
    ],
  },
  // ---------- 6 a 10 · Arena: paradas y trenes ----------
  {
    name: "El verde del medio te guarda.",
    map: [
      "  ........  ........  ",
      "  .......o  .......o  ",
      "SS........CC........GG",
      "SS........CC........GG",
      "  ........  ........  ",
      "  o.......  o.......  ",
    ],
    balls: [
      ...r(0, 5).map((y) => H(y, 2, 9, 5, y % 2 ? 0.5 : 0)),
      ...r(12, 19).map((x) => V(x, 0, 5, 4.6, x % 2 ? 0.5 : 0)),
    ],
  },
  {
    name: "El tren no espera.",
    map: [
      "  ................  ",
      "  ................  ",
      "  ................  ",
      "SS................GG",
      "SS................GG",
      "  ................  ",
      "  ................  ",
      "  ................  ",
    ],
    balls: [
      ...loop(rect(4, 0, 5, 7), 4.6, r(0, 15).filter((i) => i % 8 > 1).map((i) => i / 16)),
      ...loop(rect(9, 0, 10, 7, false), 5.2, r(0, 15).filter((i) => i % 8 > 1).map((i) => i / 16)),
      ...loop(rect(14, 0, 15, 7), 5.8, r(0, 15).filter((i) => i % 8 > 1).map((i) => i / 16)),
    ],
  },
  {
    name: "Microcentro. Calles de una mano.",
    map: [
      "SS............o  ",
      "  .   .   .   .  ",
      "  .   .   .   .  ",
      "  .   .   .   .  ",
      "  ......o......  ",
      "  .   .   .   .  ",
      "  .   .   .   .  ",
      "  .   .   .   .  ",
      "  o............GG",
    ],
    balls: [0, 1, 2].flatMap((i) =>
      [0, 1].flatMap((j) =>
        loop(rect(2 + i * 4, j * 4, 6 + i * 4, j * 4 + 4, (i + j) % 2 === 0), 4.2, even(1, i * 0.25 + j * 0.5 + 0.1)),
      ),
    ),
  },
  {
    name: "Tres piezas y ningún baño.",
    map: [
      "SS... .........  ",
      "SS... .........  ",
      "..... .... ....  ",
      "..o.. .o.. .o..  ",
      "..... .... ....  ",
      ".......... ....GG",
      ".......... ....GG",
    ],
    balls: [
      ...r(2, 6).map((y) => H(y, 0, 4, 3.4, y % 2 ? 0.5 : 0)),
      ...r(1, 5).map((y) => H(y, 6, 9, 3.4, y % 2 ? 0.5 : 0)),
      ...r(1, 5).map((y) => H(y, 11, 14, 3.8, y % 2 ? 0.5 : 0)),
    ],
  },
  {
    name: "En diagonal se llega igual de tarde.",
    map: [
      "  .................  ",
      "  .................  ",
      "  .................  ",
      "SS........o........GG",
      "  .................  ",
      "  .................  ",
      "  .................  ",
    ],
    balls: r(0, 5).flatMap((i) => [
      D(2 + i * 2, 0, 8 + i * 2, 6, 8, i * 0.5),
      D(2 + i * 2, 0, 8 + i * 2, 6, 8, i * 0.5 + 0.3),
      D(8 + i * 2, 0, 2 + i * 2, 6, 8, i * 0.5 + 0.15),
    ]),
  },
  // ---------- 11 a 15 · Durazno: el ritmo manda ----------
  {
    name: "Rombos. Geometría aplicada.",
    map: [
      "  .............  ",
      "  .............  ",
      "  .............  ",
      "SS...o..o..o...GG",
      "  .............  ",
      "  .............  ",
      "  .............  ",
    ],
    balls: [5, 8, 11].flatMap((x, i) =>
      loop(
        i % 2
          ? [[x, 0], [x - 3, 3], [x, 6], [x + 3, 3]]
          : [[x, 0], [x + 3, 3], [x, 6], [x - 3, 3]],
        4.2,
        even(4, i * 0.125),
      ),
    ),
  },
  {
    name: "Cuatro monedas, cuatro rincones.",
    map: [
      "o...........o",
      ".............",
      ".. ....... ..",
      ".. ..SSS.. ..",
      ".. ..SSS.. ..",
      ".. ....... ..",
      ".............",
      "o...........o",
      "     GGG     ",
    ],
    balls: [
      H(0, 0, 12, 5, 0), H(1, 0, 12, 5, 0.5),
      H(6, 0, 12, 5, 0.25), H(7, 0, 12, 5, 0.75),
      V(1, 0, 7, 4.5, 0), V(11, 0, 7, 4.5, 0.5), V(4, 0, 7, 5, 0.25), V(8, 0, 7, 5, 0.75),
    ],
  },
  {
    name: "Pistones. Respirá entre uno y otro.",
    map: [
      "  .................  ",
      "  .................  ",
      "SS........o........GG",
      "  .................  ",
      "  .................  ",
    ],
    balls: r(3, 17, 2).flatMap((x, i) => [
      D(x, -0.25, x, 1.7, 3.6, i * 0.3),
      D(x, 4.25, x, 2.3, 3.6, i * 0.3),
    ]),
  },
  {
    name: "Cruzá mirando a los dos lados.",
    map: [
      "     GGG     ",
      ".............",
      ".............",
      ".............",
      ".............",
      ".............",
      ".............",
      "     SSS     ",
    ],
    balls: [
      ...loop(rect(0, 1, 12, 2), 5, even(7)),
      ...loop(rect(0, 3, 12, 4, false), 6, even(7)),
      ...loop(rect(0, 5, 12, 6), 4.5, even(7)),
    ],
  },
  {
    name: "Engranajes. No metas la mano.",
    map: [
      "  ...............  ",
      "  ...............  ",
      "  ...............  ",
      "SS.......o.......GG",
      "  ...............  ",
      "  ...............  ",
      "  ...............  ",
    ],
    balls: [
      ...arms(5.5, 3, 4, [1, 1.75, 2.5, 3.2], 105),
      ...arms(12.5, 3, 4, [1, 1.75, 2.5, 3.2], -105, 45),
    ],
  },
  // ---------- 16 a 20 · Hielo: ya no es gracioso ----------
  {
    name: "Hacé la ola.",
    map: [
      "  ................  ",
      "  ................  ",
      "SS................GG",
      "SS................GG",
      "  ................  ",
      "  ................  ",
    ],
    balls: r(2, 17).flatMap((x) => [V(x, 0, 5, 4.4, x * 0.15)]),
  },
  {
    name: "Planetas con moneda adentro.",
    map: [
      "  ...................  ",
      "  ...................  ",
      "  ...................  ",
      "SS...o.....o.....o...GG",
      "  ...................  ",
      "  ...................  ",
      "  ...................  ",
    ],
    balls: [5, 11, 17].flatMap((x, i) => [
      ...arms(x, 3, 2, [1.2], i % 2 ? -190 : 190),
      ...arms(x, 3, 7, [2.6], i % 2 ? 80 : -80),
    ]),
  },
  {
    name: "Tres trámites, tres ventanillas.",
    map: [
      "  .....oC.....C....o  ",
      "  ......C..o..C.....  ",
      "SS......C.....C.....GG",
      "SS......C.....C.....GG",
      "SS......C.....C.....GG",
      "  ......C..o..C.....  ",
      "  o.....C.....C....o  ",
    ],
    balls: [
      ...arms(4.5, 3, 3, [0.8, 1.6, 2.4], 125),
      ...[9, 11, 13].flatMap((x, i) => [V(x, 0, 6, 6.5, i * 0.25), V(x, 0, 6, 6.5, i * 0.25 + 0.5)]),
      ...r(0, 6).map((y) => H(y, 15, 19, 5, y % 2 ? 0.5 : 0)),
    ],
  },
  {
    name: "Cardumen a la vista.",
    map: [
      "  ................  ",
      "  .......o........  ",
      "  ................  ",
      "SS................GG",
      "SS................GG",
      "  ................  ",
      "  ........o.......  ",
      "  ................  ",
    ],
    balls: [0, 2, 4, 6].flatMap((y, i) => {
      const at = (dx: number, dy: number, ph: number): Ball => D(2 + dx, y + dy, 15 + dx, y + dy, 5.5, ph);
      const f = i * 0.25;
      return [0, 0.5].flatMap((p) => [at(0, 0, f + p), at(1, 1, f + p), at(2, 0, f + p), at(1, 0, f + p)]);
    }),
  },
  {
    name: "Relojería fina.",
    map: [
      "   o.........o   ",
      "   ...........   ",
      "   ...........   ",
      "   ...........   ",
      "SSS...........GGG",
      "SSS...........GGG",
      "SSS...........GGG",
      "   ...........   ",
      "   ...........   ",
      "   ...........   ",
      "   o.........o   ",
    ],
    balls: [
      ...arms(8, 5, 2, [3, 3.75, 4.5, 5.2], 105),
      ...arms(8, 5, 4, [0.8, 1.6, 2.3], -130),
    ],
  },
  // ---------- 21 a 25 · Grafito: para los que quedan ----------
  {
    name: "En espiral, como tu ánimo.",
    map: [
      "SS............",
      "SS............",
      "            ..",
      "..........  ..",
      "..........  ..",
      "..      ..  ..",
      "..  GG....  ..",
      "..  GG....  ..",
      "..          ..",
      "CC............",
      "CC............",
    ],
    balls: [
      ...r(4, 10, 2).map((x, i) => V(x, 0, 1, 3, i * 0.25)),
      ...r(2, 8, 2).map((y, i) => H(y, 12, 13, 3, i * 0.5)),
      ...r(3, 11, 2).map((x, i) => V(x, 9, 10, 3.2, i * 0.25)),
      ...r(5, 7, 2).map((y) => H(y, 0, 1, 3, y * 0.25)),
      ...r(2, 7, 2).map((x, i) => V(x, 3, 4, 3.2, i * 0.5)),
      V(7, 6, 7, 3), H(5, 8, 9, 3),
    ],
  },
  {
    name: "Tejido a mano, con agujas.",
    map: [
      "  ...........  ",
      "  .o.......o.  ",
      "  ...........  ",
      "  ...........  ",
      "SS...........GG",
      "SS...........GG",
      "  ...........  ",
      "  ...........  ",
      "  .o.......o.  ",
      "  ...........  ",
    ],
    balls: [
      ...r(0, 9).map((y, i) => H(y, 2, 12, 6.5, i * 0.35)),
      ...r(2, 12, 2).map((x, i) => V(x, 0, 9, 6.5, i * 0.35 + 0.2)),
    ],
  },
  {
    name: "Cuatro ventiladores y nada de aire.",
    map: [
      "   ............   ",
      "   .o........o.   ",
      "   ............   ",
      "SSS............GGG",
      "SSS............GGG",
      "SSS............GGG",
      "   ............   ",
      "   .o........o.   ",
      "   ............   ",
    ],
    balls: [
      ...arms(5.5, 2, 4, [1, 2], 110),
      ...arms(11.5, 2, 4, [1, 2], -110),
      ...arms(5.5, 6, 4, [1, 2], -110),
      ...arms(11.5, 6, 4, [1, 2], 110),
      V(8.5, 0, 8, 5),
    ],
  },
  {
    name: "Hora pico. Seguí la corriente.",
    map: [
      "................",
      ".......o........",
      "..            ..",
      "..            ..",
      "..            ..",
      "SS            GG",
      "SS            GG",
    ],
    balls: loop([[0, 4], [0, 0], [15, 0], [15, 4], [14, 4], [14, 1], [1, 1], [1, 4]], 3, even(17)),
  },
  {
    name: "La calesita. Sacá la sortija.",
    map: [
      "   .....o.....   ",
      "   ...........   ",
      "   ...........   ",
      "   ...........   ",
      "SSS....   ....GGG",
      "SSS....   ....GGG",
      "SSS....   ....GGG",
      "   ...........   ",
      "   ...........   ",
      "   ...........   ",
      "   .....o.....   ",
    ],
    balls: arms(8, 5, 6, [2.7, 3.5, 4.3, 5.1], 46),
  },
  // ---------- 26 a 30 · Noche: casi imposible ----------
  {
    name: "Avenida de ocho carriles.",
    map: [
      "            GGG",
      "...............",
      "...............",
      "..o............",
      "...............",
      "...............",
      "............o..",
      "...............",
      "...............",
      "SSS            ",
    ],
    balls: [
      ...loop(rect(0, 1, 14, 2), 5, even(8)),
      ...loop(rect(0, 3, 14, 4, false), 4, even(8)),
      ...loop(rect(0, 5, 14, 6), 6, even(6)),
      ...loop(rect(0, 7, 14, 8, false), 4.5, even(8)),
    ],
  },
  {
    name: "El camello y el ojo de la aguja.",
    map: [
      "  o......    ......o  ",
      "  .......    .......  ",
      "  ....... .  .......  ",
      "SS..................GG",
      "  .......  . .......  ",
      "  .......    .......  ",
      "  ......o    o......  ",
    ],
    balls: [
      ...arms(5, 3, 3, [0.9, 1.7, 2.5, 3.2], 85),
      ...arms(16, 3, 2, [0.9, 1.7, 2.5, 3.2], -120),
      H(3, 9, 12, 4),
    ],
  },
  {
    name: "Escondete en los huequitos.",
    map: [
      "   .  o  .  .   ",
      "SS............GG",
      "    .  .  o     ",
    ],
    balls: [H(1, 2, 13, 5.5, 0), H(1, 2, 13, 5.5, 0.33)],
  },
  {
    name: "La ola, pero enojada.",
    map: [
      "  ....................  ",
      "  .........o..........  ",
      "SS....................GG",
      "SS....................GG",
      "SS....................GG",
      "  ..........o.........  ",
      "  ....................  ",
    ],
    balls: r(2, 21).map((x) => V(x, 0, 6, 6.2, x * 0.15)),
  },
  {
    name: "El último. Perdón de antemano.",
    map: [
      "SS....................",
      "SS...........o........",
      "SS....................",
      "                   ...",
      "CC....................",
      "CC....................",
      "CC.....o.......o......",
      "CC....................",
      "CC....................",
      "...                   ",
      "....................GG",
      ".........o..........GG",
      "....................GG",
    ],
    balls: [
      ...r(3, 17, 2).flatMap((x, i) => [V(x, 0, 2, 4.6, i * 0.25)]),
      H(3, 19, 21, 4),
      ...arms(7, 6, 3, [0.95, 1.6, 2.2], 95),
      ...arms(15, 6, 3, [0.95, 1.6, 2.2], -95, 45),
      V(11, 4, 8, 6), V(19, 4, 8, 6, 0.5),
      H(9, 0, 2, 4),
      ...loop(rect(3, 10, 19, 12), 5, even(9)),
      ...r(5, 17, 4).map((x, i) => V(x, 10, 12, 4, i * 0.3)),
    ],
  },
];
