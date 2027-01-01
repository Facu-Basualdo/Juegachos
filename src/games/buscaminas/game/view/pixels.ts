/**
 * Todo el dibujo del juego, pixel por pixel: numeros, bandera, minas y la carita. Cada
 * letra es un color de la paleta de 16 colores de Windows (ver DESIGN.md). Se convierten
 * en SVG (un path por color) y se usan como fondo por CSS, asi cambiar una casilla es
 * cambiarle la clase.
 */

const INK: Record<string, string> = {
  K: "#000000",
  W: "#ffffff",
  R: "#ff0000",
  Y: "#ffff00",
};

const NUMBER_COLORS = [
  "#0000ff",
  "#008000",
  "#ff0000",
  "#000080",
  "#800000",
  "#008080",
  "#000000",
  "#808080",
];

const NUMBERS = [
  `...##...
   ..###...
   .####...
   ...##...
   ...##...
   ...##...
   ...##...
   .######.
   .######.`,
  `.######.
   ########
   ##....##
   .....###
   ...####.
   .####...
   ###.....
   ########
   ########`,
  `#######.
   ########
   ......##
   ..#####.
   ..#####.
   ......##
   ......##
   ########
   #######.`,
  `..##.##.
   ..##.##.
   .##..##.
   .##..##.
   ########
   ########
   .....##.
   .....##.
   .....##.`,
  `########
   ########
   ##......
   #######.
   ########
   ......##
   ......##
   ########
   #######.`,
  `.######.
   #######.
   ##......
   #######.
   ########
   ##....##
   ##....##
   ########
   .######.`,
  `########
   ########
   ......##
   .....##.
   .....##.
   ....##..
   ....##..
   ...##...
   ...##...`,
  `.######.
   ########
   ##....##
   .######.
   .######.
   ##....##
   ##....##
   ########
   .######.`,
];

const FLAG = `
  ....RR....
  ..RRRR....
  RRRRRR....
  ..RRRR....
  ....RR....
  .....K....
  .....K....
  ...KKKK...
  .KKKKKKKK.
  .KKKKKKKK.`;

const MINE = `
  ......K......
  ......K......
  ..K.KKKKK.K..
  ...KKKKKKK...
  ..KKWWKKKKK..
  ..KKWWKKKKK..
  KKKKKKKKKKKKK
  ..KKKKKKKKK..
  ..KKKKKKKKK..
  ...KKKKKKK...
  ..K.KKKKK.K..
  ......K......
  ......K......`;

export type FaceMood = "smile" | "oh" | "dead" | "cool";

/** Lo que cambia de la carita segun el momento, sobre un circulo de 17x17. */
const FACE_INK: Record<FaceMood, [number, number][]> = {
  smile: [...eyes(), ...smileMouth()],
  oh: [
    ...eyes(),
    ...run(7, 9, 9),
    ...run(7, 9, 13),
    [6, 10], [6, 11], [6, 12],
    [10, 10], [10, 11], [10, 12],
  ],
  dead: [
    [4, 4], [6, 4], [5, 5], [4, 6], [6, 6],
    [10, 4], [12, 4], [11, 5], [10, 6], [12, 6],
    ...run(6, 10, 10),
    [5, 11], [11, 11], [4, 12], [12, 12],
  ],
  cool: [
    ...run(2, 14, 5),
    ...run(4, 7, 6), ...run(9, 12, 6),
    ...run(5, 6, 7), ...run(10, 11, 7),
    [2, 6], [14, 6],
    ...smileMouth(),
  ],
};

function run(x0: number, x1: number, y: number): [number, number][] {
  const out: [number, number][] = [];
  for (let x = x0; x <= x1; x++) out.push([x, y]);
  return out;
}

function eyes(): [number, number][] {
  return [...run(5, 6, 5), ...run(5, 6, 6), ...run(10, 11, 5), ...run(10, 11, 6)];
}

function smileMouth(): [number, number][] {
  return [[4, 10], [12, 10], [5, 11], [11, 11], ...run(6, 10, 12)];
}

function faceRows(mood: FaceMood): string[] {
  const grid = Array.from({ length: 17 }, (_, y) =>
    Array.from({ length: 17 }, (_, x) => {
      const d = Math.hypot(x - 8, y - 8);
      if (d > 8.4) return ".";
      return d > 7.4 ? "K" : "Y";
    }),
  );
  for (const [x, y] of FACE_INK[mood]) grid[y][x] = "K";
  return grid.map((row) => row.join(""));
}

function rowsOf(art: string): string[] {
  return art.trim().split("\n").map((line) => line.trim());
}

/** SVG con un path por color; `crispEdges` para que no se vean costuras entre pixeles. */
function toSvg(rows: string[], ink: Record<string, string>): string {
  const paths = new Map<string, string>();
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      const color = ink[ch];
      if (color) {
        paths.set(color, `${paths.get(color) ?? ""}M${x} ${y}h${end - x}v1h${x - end}z`);
      }
      x = end;
    }
  });
  const body = [...paths].map(([color, d]) => `<path fill="${color}" d="${d}"/>`).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${rows[0].length} ${rows.length}" ` +
    `shape-rendering="crispEdges">${body}</svg>`
  );
}

function toUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export const MINE_SVG = toSvg(rowsOf(MINE), INK);
export const FLAG_SVG = toSvg(rowsOf(FLAG), INK);

/** Deja los dibujos como variables CSS (`--px-1`, `--px-flag`, `--px-face-smile`...). */
export function installPixels(root: HTMLElement): void {
  NUMBERS.forEach((art, i) => {
    root.style.setProperty(`--px-${i + 1}`, toUrl(toSvg(rowsOf(art), { "#": NUMBER_COLORS[i] })));
  });
  root.style.setProperty("--px-flag", toUrl(FLAG_SVG));
  root.style.setProperty("--px-mine", toUrl(MINE_SVG));
  for (const mood of Object.keys(FACE_INK) as FaceMood[]) {
    root.style.setProperty(`--px-face-${mood}`, toUrl(toSvg(faceRows(mood), INK)));
  }
}
