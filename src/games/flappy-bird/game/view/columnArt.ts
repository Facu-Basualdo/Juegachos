import { CAP_HEIGHT, COLUMN_BODY, COLUMN_WIDTH } from "../constants";
import { between, makeRng } from "../sim/rng";
import { Brush, type Painting } from "./brush";
import { hex, mix, shade, vary, type RGB } from "./color";
import type { PlaceId } from "./landscapes";
import { litFront, type Light } from "./light";

/** Aire alrededor de la columna en su lienzo (la tinta se asoma un poco). */
export const COLUMN_PAD = 10;
/** Largos pintados: la de abajo llega al suelo, la de arriba hasta el borde de un celu alto. */
const UP_LENGTH = 470;
const DOWN_LENGTH = 760;
const VARIANTS = 2;

const LEFT = COLUMN_PAD + (COLUMN_WIDTH - COLUMN_BODY) / 2;
const RIGHT = LEFT + COLUMN_BODY;
const MID = (LEFT + RIGHT) / 2;
const UP = Math.PI / 2;

/** Las columnas de un tramo: las que crecen del suelo (`up`) y las que cuelgan (`down`). */
export interface ColumnArt {
  up: Brush[];
  down: Brush[];
}

const body = (b: Brush, y0: number, y1: number, color: RGB, angle: number, w = 7, len = 40, vr = 0.2): void =>
  b.slab([LEFT, y0, RIGHT, y0, RIGHT, y1, LEFT, y1], color, { angle, w, len, vary: vr, wobble: 0.6 });

/** Volumen: sombra a la izquierda, luz a la derecha, siempre a pincel. */
function roundness(b: Brush, y0: number, y1: number, dark: RGB, lightTone: RGB): void {
  for (let y = y0; y < y1; y += 16) {
    b.dry(LEFT + 9, y + 10, 42, 15, UP, dark, 0.5);
    b.dry(RIGHT - 12, y + 10, 36, 7, UP, lightTone, 0.6);
  }
}

function trunk(b: Brush, y0: number, y1: number, l: Light): void {
  const bark = litFront(l, "#b98a62");
  body(b, y0, y1, bark, UP, 8, 60, 0.24);
  roundness(b, y0, y1, shade(bark, -0.34), shade(bark, 0.4));
  const dark = shade(bark, -0.6);
  // Corteza de alamo: ojos y rayas acostadas.
  for (let y = y0 + 34; y < y1 - 20; y += between(b.rng, 44, 78)) {
    const x = between(b.rng, LEFT + 20, RIGHT - 20);
    b.oval(x, y, 9, 5, dark);
    b.oval(x + 1, y, 4, 2, shade(bark, 0.3));
    b.dab(x, y - 8, 14, 1.8, -0.1, dark, 0.7);
  }
  for (let y = y0 + 10; y < y1; y += between(b.rng, 16, 30)) {
    b.dab(between(b.rng, LEFT + 8, RIGHT - 8), y, between(b.rng, 8, 20), 2.2, between(b.rng, -0.12, 0.12), dark, 0.75);
  }
  const leaf = litFront(l, "#6fa544");
  for (let y = y0 + 90; y < y1 - 40; y += 150) {
    const x = b.rng() < 0.5 ? LEFT + 12 : RIGHT - 12;
    for (let k = 0; k < 7; k++) b.dab(x + between(b.rng, -10, 10), y + between(b.rng, -11, 11), 10, 6, between(b.rng, -1, 1), vary(b.rng, leaf, 0.24));
  }
}

function chimney(b: Brush, y0: number, y1: number, l: Light): void {
  const mortar = litFront(l, "#eec9a0");
  body(b, y0, y1, mortar, 0);
  const tones = ["#cf5f42", "#bb4c38", "#dc7a50", "#c4553d"].map((c) => litFront(l, c));
  const rowH = 15;
  let row = 0;
  for (let y = y0 + 1; y < y1; y += rowH, row++) {
    const w = COLUMN_BODY / 2.5;
    for (let x = LEFT - (row % 2 ? w / 2 : 0); x < RIGHT; x += w) {
      const a = Math.max(LEFT + 1, x + 1.2);
      const z = Math.min(RIGHT - 1, x + w - 1.2);
      if (z - a < 3) continue;
      const tone = vary(b.rng, tones[Math.floor(b.rng() * 4)], 0.1);
      b.blob([a, y + 1, z, y + 1, z, y + rowH - 2, a, y + rowH - 2], tone, 0.7);
      b.dry((a + z) / 2, y + 4, (z - a) * 0.8, 4, 0, shade(tone, 0.26), 0.6);
    }
  }
  const shadow = litFront(l, "#6e2f35");
  for (let y = y0; y < y1; y += 18) b.dry(LEFT + 7, y + 10, 40, 11, UP, shadow, 0.4);
}

function stones(b: Brush, y0: number, y1: number, l: Light): void {
  const gap = litFront(l, "#5d4650");
  body(b, y0, y1, gap, 0);
  const tones = ["#c9b3a2", "#b0968f", "#d9a987", "#a68a94", "#c98e70"].map((c) => litFront(l, c));
  let y = y0 + 1;
  while (y < y1) {
    const h = between(b.rng, 20, 31);
    const split = b.rng() < 0.55 ? between(b.rng, 0.35, 0.65) : 1;
    const cut = LEFT + COLUMN_BODY * split;
    for (const [a, z] of split === 1 ? [[LEFT, RIGHT]] : [[LEFT, cut], [cut, RIGHT]]) {
      const tone = tones[Math.floor(b.rng() * tones.length)];
      b.slab([a + 2, y + 6, a + 7, y + 1, z - 7, y + 1, z - 2, y + 6, z - 2, y + h - 6, z - 7, y + h - 1, a + 7, y + h - 1, a + 2, y + h - 6], tone, { w: 5, len: 18, vary: 0.2 });
      b.dry((a + z) / 2 + 3, y + 5, (z - a) * 0.62, 5, 0, shade(tone, 0.42), 0.7);
      b.dry((a + z) / 2 - 2, y + h - 5, (z - a) * 0.7, 5, 0, shade(tone, -0.36), 0.6);
    }
    y += h;
  }
  for (let q = y0; q < y1; q += 18) b.dry(LEFT + 6, q + 10, 40, 9, UP, gap, 0.35);
}

function beacon(b: Brush, y0: number, y1: number, l: Light, fromCap: 1 | -1): void {
  const red = litFront(l, "#dc4f3e", 0.3);
  const cream = litFront(l, "#f8ebcf", 0.34);
  const band = 46;
  // Las franjas se cuentan desde la tapa, para que arriba y abajo hagan juego.
  for (let k = 0; k * band < y1 - y0; k++) {
    const a = fromCap === 1 ? y0 + k * band : Math.max(y0, y1 - (k + 1) * band);
    const z = fromCap === 1 ? Math.min(y1, y0 + (k + 1) * band) : y1 - k * band;
    const tone = k % 2 ? cream : red;
    body(b, a, z, tone, UP, 7, 30, 0.14);
    b.dry(MID, z - 1, COLUMN_BODY * 0.9, 3, 0, shade(tone, -0.3), 0.5);
  }
  roundness(b, y0, y1, litFront(l, "#8a3b48"), [255, 246, 226]);
  for (let y = y0 + 23; y < y1; y += band) {
    b.oval(LEFT + 8, y, 2, 2, litFront(l, "#5a3340"));
    b.oval(RIGHT - 8, y, 2, 2, litFront(l, "#5a3340"));
  }
}

/** La tapa crema: identica en todo el viaje, es el borde que hay que mirar. */
function cap(b: Brush, y: number, l: Light, ink: RGB): void {
  const x0 = COLUMN_PAD;
  const x1 = COLUMN_PAD + COLUMN_WIDTH;
  const face = mix(hex("#fff3d6"), litFront(l, "#fff3d6"), 0.5);
  b.slab([x0, y, x1, y, x1, y + CAP_HEIGHT, x0, y + CAP_HEIGHT], face, { w: 5, len: 28, vary: 0.1, wobble: 0.6 });
  b.dry((x0 + x1) / 2, y + CAP_HEIGHT - 5, COLUMN_WIDTH * 0.96, 7, 0, shade(face, -0.24), 0.6);
  b.dry(x0 + 9, y + CAP_HEIGHT / 2, CAP_HEIGHT, 12, UP, shade(face, -0.3), 0.4);
  b.ink([x0, y, x1, y, x1, y + CAP_HEIGHT, x0, y + CAP_HEIGHT, x0, y, x1, y], 3.2, ink, 0.5);
}

/** Pinta el cuerpo sin que ninguna cerda se pase del borde. */
function clipped(b: Brush, y0: number, y1: number, draw: () => void): void {
  b.ctx.save();
  b.ctx.beginPath();
  b.ctx.rect(LEFT, y0, COLUMN_BODY, y1 - y0);
  b.ctx.clip();
  draw();
  b.ctx.restore();
}

const DRAW: Record<PlaceId, (b: Brush, y0: number, y1: number, l: Light, fromCap: 1 | -1) => void> = {
  campo: trunk,
  pueblo: chimney,
  sierras: stones,
  costa: beacon,
};

export function* paintColumns(art: ColumnArt, place: PlaceId, l: Light, res: number, seed: number): Painting {
  const width = COLUMN_WIDTH + COLUMN_PAD * 2;
  const ink = mix(hex("#33222e"), hex("#0c1020"), l.stars ? 0.8 : 0);
  const p = COLUMN_PAD;
  for (let v = 0; v < VARIANTS; v++) {
    const up = new Brush(width, -p, UP_LENGTH, res, makeRng(seed + v * 31));
    clipped(up, CAP_HEIGHT - 2, UP_LENGTH, () => {
      DRAW[place](up, CAP_HEIGHT - 2, UP_LENGTH, l, 1);
      // Sombra de la tapa sobre el cuerpo.
      up.dry(MID, CAP_HEIGHT + 4, COLUMN_BODY * 1.3, 11, 0, ink, 0.45);
    });
    up.ink([LEFT, CAP_HEIGHT, LEFT, UP_LENGTH], 3, ink, 0.3);
    up.ink([RIGHT, CAP_HEIGHT, RIGHT, UP_LENGTH], 3, ink, 0.3);
    cap(up, 0, l, ink);
    up.grain(0.8);
    art.up.push(up);
    yield;
    const down = new Brush(width, -DOWN_LENGTH, p, res, makeRng(seed + v * 31 + 7));
    clipped(down, -DOWN_LENGTH, -CAP_HEIGHT + 2, () => DRAW[place](down, -DOWN_LENGTH, -CAP_HEIGHT + 2, l, -1));
    down.ink([LEFT, -DOWN_LENGTH, LEFT, -CAP_HEIGHT], 3, ink, 0.3);
    down.ink([RIGHT, -DOWN_LENGTH, RIGHT, -CAP_HEIGHT], 3, ink, 0.3);
    cap(down, -CAP_HEIGHT, l, ink);
    down.grain(0.8);
    art.down.push(down);
    yield;
  }
}
