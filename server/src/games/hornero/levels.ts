// COPIA de src/games/hornero/game/levels.ts (server/scripts/sync-hornero.sh). No editar aca.
import { COLS, ROWS } from "./constants.js";

/**
 * Los patios. Leyenda del mapa:
 *  `.` piso   `#` piedra   `B` barro (ya cocido)   `~` charco (se pisa, no se construye)
 *  `H` / `J` nido del jugador 1 / 2
 *  `s` sapo   `l` lagarto   `c` comadreja   `g` gato   `t` tordo
 * Don Overo no va en el mapa: aparece en todos, en la esquina mas lejana.
 */
export type FoodKind = "semilla" | "mora" | "vaquita" | "mariposa" | "lombriz";
type Pattern = (dx: number, dy: number, x: number, y: number) => boolean;

export interface Wave {
  kind: FoodKind;
  at: Pattern;
}

export interface LevelDef {
  name: string;
  map: string[];
  waves: Wave[];
}

const ring =
  (r: number): Pattern =>
  (dx, dy) =>
    Math.max(Math.abs(dx), Math.abs(dy)) === r && (dx + dy) % 2 === 0;
const diamond =
  (r: number): Pattern =>
  (dx, dy) =>
    Math.abs(dx) + Math.abs(dy) === r;
const diag: Pattern = (dx, dy) => Math.abs(dx) === Math.abs(dy) && dx !== 0;
const corners: Pattern = (dx, dy) => Math.abs(dx) >= 6 && Math.abs(dy) >= 5;
const dots: Pattern = (_dx, _dy, x, y) => x % 4 === 1 && y % 3 === 0;
const rows: Pattern = (dx, dy) => (Math.abs(dy) === 3 || Math.abs(dy) === 5) && dx % 3 === 0;
const cols: Pattern = (dx, dy) => (Math.abs(dx) === 4 || Math.abs(dx) === 7) && dy % 2 === 0;
const sides: Pattern = (dx, dy) => Math.abs(dx) === 7 && dy % 3 === 0;
const few: Pattern = (dx, dy) => Math.abs(dx) === 5 && Math.abs(dy) === 3;
const plus: Pattern = (dx, dy) => (Math.abs(dx) === 5 && dy === 0) || (dx === 0 && Math.abs(dy) === 5) || few(dx, dy, 0, 0);

export const LEVELS: LevelDef[] = [
  {
    name: "El patio",
    map: [
      "s..............",
      ".##...B.B...##.",
      ".#....B.B....#.",
      "......B.B......",
      "..BBBB...BBBB..",
      "...............",
      "......H.J......",
      "...............",
      "..BBBB...BBBB..",
      "......B.B......",
      ".#....B.B....#.",
      ".##...B.B...##.",
      "..............s",
    ],
    waves: [
      { kind: "semilla", at: diamond(5) },
      { kind: "mora", at: corners },
    ],
  },
  {
    name: "La huerta",
    map: [
      ".......s.......",
      ".BB.BB...BB.BB.",
      ".B..B..#..B..B.",
      "....B..#..B....",
      ".BB.BB...BB.BB.",
      "...............",
      "s.#...H.J...#.s",
      "...............",
      ".BB.BB...BB.BB.",
      "....B..#..B....",
      ".B..B..#..B..B.",
      ".BB.BB...BB.BB.",
      "...............",
    ],
    waves: [
      { kind: "mora", at: dots },
      { kind: "semilla", at: ring(4) },
    ],
  },
  {
    name: "El charco",
    map: [
      "l.............s",
      "...B...B...B...",
      "..BB...B...BB..",
      ".......B.......",
      ".#...~~~~~...#.",
      ".....~~~~~.....",
      "BBB..~~~~~..BBB",
      ".....~~~~~.....",
      ".#...~~~~~...#.",
      ".......B.......",
      "..BB...B...BB..",
      "...B..HBJ..B...",
      "s..............",
    ],
    waves: [
      { kind: "semilla", at: cols },
      { kind: "vaquita", at: plus },
      { kind: "mora", at: corners },
    ],
  },
  {
    name: "Tranquera",
    map: [
      "...s...........",
      ".#.#.#.#.#.#.#.",
      "..B....B....B..",
      "..B....B....B..",
      ".#.#.#.#.#.#.#.",
      "l.............l",
      "BBB.B.H.J.B.BBB",
      "...............",
      ".#.#.#.#.#.#.#.",
      "..B....B....B..",
      "..B....B....B..",
      ".#.#.#.#.#.#.#.",
      "...........s...",
    ],
    waves: [
      { kind: "semilla", at: rows },
      { kind: "lombriz", at: plus },
      { kind: "mora", at: sides },
    ],
  },
  {
    name: "La comadreja",
    map: [
      "c.............s",
      ".BBBBB...BBBBB.",
      ".B...B...B...B.",
      ".B.#.B.#.B.#.B.",
      ".B...B...B...B.",
      ".BBBBB...BBBBB.",
      "......H.J......",
      ".BBBBB...BBBBB.",
      ".B...B...B...B.",
      ".B.#.B.#.B.#.B.",
      ".B...B...B...B.",
      ".BBBBB...BBBBB.",
      "s.............l",
    ],
    waves: [
      { kind: "mora", at: (dx, dy) => (Math.abs(dx) === 3 || Math.abs(dx) === 5) && (Math.abs(dy) === 2 || Math.abs(dy) === 4) },
      { kind: "vaquita", at: plus },
      { kind: "semilla", at: diamond(6) },
    ],
  },
  {
    name: "Siesta de gato",
    map: [
      "g.............g",
      "..#...B.B...#..",
      ".....BB.BB.....",
      "..B.........B..",
      "..BB.#...#.BB..",
      "...............",
      "B.....H.J.....B",
      "...............",
      "..BB.#...#.BB..",
      "..B.........B..",
      ".....BB.BB.....",
      "..#...B.B...#..",
      "s.............s",
    ],
    waves: [
      { kind: "semilla", at: ring(5) },
      { kind: "mariposa", at: few },
      { kind: "mora", at: diamond(7) },
    ],
  },
  {
    name: "Bandada",
    map: [
      "t......s......t",
      ".B.B.B...B.B.B.",
      ".......#.......",
      ".B.B.B...B.B.B.",
      "...............",
      ".~~~..###..~~~.",
      ".~~~..H.J..~~~.",
      ".~~~.......~~~.",
      "...............",
      ".B.B.B...B.B.B.",
      ".......#.......",
      ".B.B.B...B.B.B.",
      "l.............c",
    ],
    waves: [
      { kind: "mora", at: diag },
      { kind: "vaquita", at: plus },
      { kind: "semilla", at: rows },
    ],
  },
  {
    name: "El corral",
    map: [
      "l.............l",
      ".#####.B.#####.",
      ".#.....B.....#.",
      ".#.BBB...BBB.#.",
      ".#.B.......B.#.",
      "...B..#.#..B...",
      "BB....H.J....BB",
      "...B..#.#..B...",
      ".#.B.......B.#.",
      ".#.BBB...BBB.#.",
      ".#.....B.....#.",
      ".#####.B.#####.",
      "g......s......c",
    ],
    waves: [
      { kind: "semilla", at: ring(4) },
      { kind: "lombriz", at: cols },
      { kind: "mariposa", at: few },
      { kind: "mora", at: corners },
    ],
  },
  {
    name: "Dos aguas",
    map: [
      "c......t......l",
      "..BB..~~~..BB..",
      "..B...~~~...B..",
      "......~~~......",
      "#.BB..~~~..BB.#",
      "......~~~......",
      "BBB...H.J...BBB",
      "......~~~......",
      "#.BB..~~~..BB.#",
      "......~~~......",
      "..B...~~~...B..",
      "..BB..~~~..BB..",
      "s......g......s",
    ],
    waves: [
      { kind: "mora", at: cols },
      { kind: "vaquita", at: diamond(6) },
      { kind: "semilla", at: rows },
    ],
  },
  {
    name: "Laberinto",
    map: [
      "l..B...g...B..l",
      ".#.#.##.##.#.#.",
      ".#...B...B...#.",
      ".#.#.#.#.#.#.#.",
      "B..B.......B..B",
      ".#.#.#.#.#.#.#.",
      ".....BH.JB.....",
      ".#.#.#.#.#.#.#.",
      "B..B.......B..B",
      ".#.#.#.#.#.#.#.",
      ".#...B...B...#.",
      ".#.#.##.##.#.#.",
      "s..B...c...B..s",
    ],
    waves: [
      { kind: "semilla", at: diamond(6) },
      { kind: "lombriz", at: plus },
      { kind: "mora", at: cols },
    ],
  },
  {
    name: "Monte cerrado",
    map: [
      "g..BB..t..BB..g",
      "..BBB.....BBB..",
      ".BB.B.#.#.B.BB.",
      ".B..B.....B..B.",
      ".BBBB.BBB.BBBB.",
      "......B.B......",
      ".#..#.H.J.#..#.",
      "......B.B......",
      ".BBBB.BBB.BBBB.",
      ".B..B.....B..B.",
      ".BB.B.#.#.B.BB.",
      "..BBB.....BBB..",
      "c..BB..l..BB..c",
    ],
    waves: [
      { kind: "mora", at: diag },
      { kind: "mariposa", at: plus },
      { kind: "vaquita", at: few },
      { kind: "semilla", at: ring(6) },
    ],
  },
  {
    name: "La gran horneada",
    map: [
      "c.B....t....B.c",
      ".#B.#.BBB.#.B#.",
      ".BB...~~~...BB.",
      "...B..~~~..B...",
      ".#..B.....B..#.",
      "g....B...B....g",
      "..BB..H.J..BB..",
      "l....B...B....l",
      ".#..B.....B..#.",
      "...B..~~~..B...",
      ".BB...~~~...BB.",
      ".#B.#.BBB.#.B#.",
      "s.B....t....B.s",
    ],
    waves: [
      { kind: "semilla", at: ring(5) },
      { kind: "lombriz", at: cols },
      { kind: "vaquita", at: plus },
      { kind: "mora", at: diamond(7) },
    ],
  },
];

/** Celdas de una oleada, sin filtrar por lo que haya en el mapa. */
export function patternCells(at: Pattern): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  const cx = (COLS - 1) / 2;
  const cy = (ROWS - 1) / 2;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (at(x - cx, y - cy, x, y)) out.push({ x, y });
  return out;
}
