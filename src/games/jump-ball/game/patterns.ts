import { BALL_RADIUS, LANE_X, SPRING_HEIGHT, STEP_X } from "./constants";
import type { TileKind } from "./course.types";
import type { Rng } from "./rng";

/**
 * Los tramos del recorrido. Cada patron recibe donde quedo la bola y devuelve filas en
 * borrador; `Course` les pone tiempo y distancia, comprueba que se pueda pasar y, si
 * no, pide otro intento. Todos terminan en una fila de UNA isla firme, asi cualquier
 * patron puede seguir a cualquier otro.
 */

export interface TileSpec {
  kind: TileKind;
  x: number;
  half: number;
  amp?: number;
  omega?: number;
  phase?: number;
  column?: number;
  gem?: boolean;
}

export interface RowSpec {
  /** Duracion del salto hasta esta fila, en saltos normales. */
  beats: number;
  tiles: TileSpec[];
  /** Gemas en el aire a lo largo del salto de hongo que termina en esta fila. */
  arc?: { from: number; to: number };
}

export interface PatternCtx {
  rng: Rng;
  /** Dificultad 0..1. */
  d: number;
  /** Cuantos medios carriles se pueden cruzar en un salto normal. */
  reach: number;
  /** Centro de la isla de la que se sale. */
  x0: number;
  /** Que especiales ya se presentaron. */
  known: ReadonlySet<TileKind>;
}

export type Pattern = (c: PatternCtx) => RowSpec[];

const clampX = (x: number): number => Math.max(-LANE_X, Math.min(LANE_X, x));
/** Medio ancho de una isla comun: se achica con la dificultad. */
function half(c: PatternCtx, k = 1): number {
  return Math.max(0.78, Math.min(1.28, (1.24 - 0.34 * c.d) * k * c.rng.range(0.95, 1.07)));
}
function isla(x: number, h: number, gem = false): TileSpec {
  return { kind: "isla", x, half: h, gem };
}
const row = (...tiles: TileSpec[]): RowSpec => ({ beats: 1, tiles });
const hub = (x: number, h = 1.45): RowSpec => row(isla(x, h));

/** Un paso lateral de `n` medios carriles que no se salga de la cancha. */
function stepFrom(c: PatternCtx, x: number, n: number): number {
  const dir = c.rng.sign();
  const a = x + dir * n * STEP_X;
  return Math.abs(a) <= LANE_X + 0.01 ? a : clampX(x - dir * n * STEP_X);
}

/** Islas grandes y gemas regaladas: para respirar y mirar el paisaje. */
export const respiro: Pattern = (c) => {
  const rows: RowSpec[] = [];
  let x = c.x0;
  const n = c.d < 0.5 ? 4 : 3;
  for (let i = 0; i < n; i++) {
    if (i === 1) x = stepFrom(c, x, 1);
    rows.push(row(isla(x, 1.62 - 0.2 * c.d, i > 0)));
  }
  return rows;
};

/** Caminito que dobla, con islotes al costado que pagan una gema por desviarse. */
export const sendero: Pattern = (c) => {
  const rows: RowSpec[] = [];
  let x = c.x0;
  const n = c.rng.int(5, 8);
  for (let i = 0; i < n; i++) {
    const r = c.rng.next();
    const steps = r < 0.18 ? 0 : r < 0.62 - 0.25 * c.d ? 1 : 2;
    x = stepFrom(c, x, steps);
    const tiles = [isla(x, half(c))];
    if (i > 0 && i < n - 1 && c.rng.chance(0.6)) {
      const side = x > 0.1 ? -1 : x < -0.1 ? 1 : c.rng.sign();
      const sx = x + side * 2 * STEP_X;
      if (Math.abs(sx) <= LANE_X + 0.01) tiles.push(isla(sx, half(c, 0.84), true));
    }
    rows.push(row(...tiles));
  }
  return rows;
};

/** Una ese larga: se maneja de corrido, con gemas en las puntas. */
export const curva: Pattern = (c) => {
  const rows: RowSpec[] = [];
  const n = c.rng.int(7, 10);
  const pace = c.rng.range(0.55, 0.72) + 0.25 * c.d;
  const dir = c.x0 > 0.5 ? -1 : c.x0 < -0.5 ? 1 : c.rng.sign();
  const start = Math.asin(Math.max(-1, Math.min(1, (c.x0 * dir) / LANE_X)));
  for (let i = 1; i <= n; i++) {
    const s = Math.sin(start + i * pace);
    rows.push(row(isla(dir * LANE_X * s, half(c), Math.abs(s) > 0.86)));
  }
  return rows;
};

/** Ida y vuelta con el mismo paso: una vez que agarras el ritmo, sale solo. */
export const zigzag: Pattern = (c) => {
  const rows: RowSpec[] = [];
  const wide = c.reach >= 3 && c.rng.chance(0.25 + 0.4 * c.d) ? 3 : 2;
  const n = c.rng.int(4, 6) + Math.round(2 * c.d);
  let a = c.x0;
  let b = stepFrom(c, a, wide);
  if (Math.abs(b - a) < STEP_X * 1.5) b = a > 0 ? a - 2 * STEP_X : a + 2 * STEP_X;
  for (let i = 0; i < n; i++) {
    rows.push(row(isla(b, half(c, 1.02), i % 2 === 1)));
    [a, b] = [b, a];
  }
  return rows;
};

/**
 * El camino se abre en dos y se vuelve a juntar: de un lado ancho, derecho y sin
 * premio; del otro islas chicas que serpentean, cada una con su gema.
 */
export const bifurcacion: Pattern = (c) => {
  const rows: RowSpec[] = [hub(Math.abs(c.x0) > STEP_X + 0.1 ? Math.sign(c.x0) * STEP_X * 0.5 : 0)];
  const s = c.rng.sign();
  const n = c.rng.int(4, 6);
  const drift = c.known.has("balsa") && c.rng.chance(0.2 + 0.4 * c.d);
  for (let i = 0; i < n; i++) {
    const safe = isla(-s * LANE_X, half(c, 1.06));
    const inner = i % 2 === 1 && !(drift && i % 3 === 1);
    const rx = inner ? s * STEP_X * 0.3 : s * LANE_X;
    const risky = isla(rx, half(c, 0.8), true);
    if (drift && i % 3 === 1) {
      risky.kind = "balsa";
      risky.x = s * (LANE_X - 0.5);
      risky.amp = 0.8 + 0.3 * c.d;
      risky.omega = 2.2;
      risky.phase = c.rng.range(0, Math.PI * 2);
      risky.half = 1;
    }
    rows.push(row(safe, risky));
  }
  rows.push(hub(0, 1.4));
  return rows;
};

/** Corto, corto, largo: derecho en los cortos y el cruce en el largo. */
export const galope: Pattern = (c) => {
  const rows: RowSpec[] = [];
  let x = c.x0;
  const n = c.rng.int(2, 3);
  for (let i = 0; i < n; i++) {
    x = stepFrom(c, x, c.reach >= 2 && c.rng.chance(0.6) ? 3 : 2);
    rows.push({ beats: 1.38, tiles: [isla(x, half(c, 1.05))] });
    rows.push({ beats: 0.8, tiles: [isla(x, half(c, 1.05), true)] });
    rows.push({ beats: 0.8, tiles: [isla(x, half(c, 1.05), true)] });
  }
  return rows;
};

/** Archipielago abierto: varias rutas a la vez y un rastro de gemas que marca una. */
export const campo: Pattern = (c) => {
  const rows: RowSpec[] = [hub(0, 1.4)];
  const n = c.rng.int(4, 6);
  let trail = 0;
  for (let i = 0; i < n; i++) {
    const move = c.rng.chance(0.3) ? 0 : trail === 0 ? c.rng.sign() : -trail;
    trail = Math.max(-1, Math.min(1, trail + move));
    const tiles: TileSpec[] = [];
    for (let lane = -1; lane <= 1; lane++) {
      const jitter = c.rng.range(-0.12, 0.12);
      if (lane === trail) tiles.push(isla(lane * LANE_X + jitter, half(c, 0.84), true));
      else if (lane === 0 || c.rng.chance(0.62 - 0.3 * c.d)) {
        tiles.push(isla(lane * LANE_X + jitter, half(c, 0.96)));
      }
    }
    // Sin la del medio, la fila obliga a elegir un lado.
    if (i % 2 === 1 && tiles.length === 3 && trail !== 0) tiles.splice(1, 1);
    rows.push(row(...tiles));
  }
  rows.push(hub(0, 1.35));
  return rows;
};

/** Hongo solo y al medio del camino: no hay forma de no usarlo. */
export const hongoFacil: Pattern = (c) => {
  const x1 = stepFrom(c, c.x0, 1);
  return [
    hub(c.x0),
    row({ kind: "hongo", x: c.x0, half: 1.3 }),
    row(),
    { beats: 1, tiles: [isla(x1, 1.55)], arc: { from: c.x0, to: x1 } },
    hub(x1),
    row({ kind: "hongo", x: x1, half: 1.3 }),
    row(),
    { beats: 1, tiles: [isla(0, 1.5)], arc: { from: x1, to: 0 } },
  ];
};

/** De hongo en hongo sobre el vacio, con las gemas dibujando el arco. */
export const hongoCadena: Pattern = (c) => {
  const rows: RowSpec[] = [];
  let x = stepFrom(c, c.x0, c.rng.int(0, 1));
  rows.push(row({ kind: "hongo", x, half: 1.2 }));
  const n = c.rng.int(1, 2) + (c.d > 0.5 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const nx = stepFrom(c, x, c.rng.int(2, 4));
    const last = i === n - 1;
    rows.push(row());
    rows.push({
      beats: 1,
      tiles: [last ? isla(nx, half(c, 1.1)) : { kind: "hongo", x: nx, half: 1.12 }],
      arc: { from: x, to: nx },
    });
    x = nx;
  }
  return rows;
};

/** El hongo es la ruta con premio; la otra va saltito a saltito por abajo. */
export const hongoDesvio: Pattern = (c) => {
  const s = c.rng.sign();
  const rows: RowSpec[] = [hub(0)];
  const n = c.rng.int(1, 2);
  for (let i = 0; i < n; i++) {
    rows.push(row({ kind: "hongo", x: s * LANE_X, half: 1.08 }, isla(-s * LANE_X, half(c, 1.02))));
    rows.push(row(isla(-s * LANE_X, half(c, 1.02))));
    rows.push({
      beats: 1,
      tiles: [isla(-s * LANE_X, half(c)), isla(s * LANE_X, half(c, 0.92))],
      arc: { from: s * LANE_X, to: s * LANE_X },
    });
  }
  rows.push(hub(0, 1.4));
  return rows;
};

/**
 * Dos hileras de lajas: la que pisas se cae y se lleva a la siguiente de su hilera,
 * asi que hay que ir cruzando. Las gemas estan en una sola de las dos alternancias:
 * por cual entras decide si te las llevas.
 */
function lajas(c: PatternCtx, n: number, gap: number, size: number): RowSpec[] {
  const rows: RowSpec[] = [hub(0)];
  const first = c.rng.int(0, 1);
  for (let i = 0; i < n; i++) {
    const rich = (i + first) % 2;
    rows.push(
      row(
        { kind: "laja", x: -gap, half: size, column: 0, gem: rich === 0 },
        { kind: "laja", x: gap, half: size, column: 1, gem: rich === 1 },
      ),
    );
  }
  rows.push(hub(0, 1.4));
  return rows;
}
export const lajasFacil: Pattern = (c) => lajas(c, 3, STEP_X, 1.2);
export const lajasLargo: Pattern = (c) =>
  lajas(c, c.rng.int(4, 6), c.rng.range(1.3, 1.35 + 0.25 * c.d), 1.18 - 0.16 * c.d);

/** Dos balsas lentas, cada una entre islas grandes. */
export const balsasFacil: Pattern = (c) => {
  const balsa = (): TileSpec => ({
    kind: "balsa",
    x: 0,
    half: 1.3,
    amp: 1.25,
    omega: 1.5,
    phase: c.rng.range(0, Math.PI * 2),
    gem: true,
  });
  return [hub(0, 1.55), row(balsa()), hub(0, 1.55), row(balsa()), hub(0, 1.5)];
};

/** Balsas seguidas, cada vez mas largas y rapidas. */
export const balsas: Pattern = (c) => {
  const rows: RowSpec[] = [hub(c.x0 * 0.5)];
  const n = c.rng.int(2, 3) + Math.round(2 * c.d);
  const amp = c.rng.range(1.2, 1.5 + 0.9 * c.d);
  const omega = (2.3 + 1.5 * c.d) / amp;
  const phase = c.rng.range(0, Math.PI * 2);
  const lag = c.rng.range(0.4, 1.1) * c.rng.sign();
  for (let i = 0; i < n; i++) {
    rows.push(
      row({
        kind: "balsa",
        x: 0,
        half: 1.2 - 0.14 * c.d,
        amp,
        omega,
        phase: phase + i * lag,
        gem: i % 2 === 0,
      }),
    );
  }
  rows.push(hub(0, 1.4));
  return rows;
};

const zarza = (x: number): TileSpec => ({ kind: "zarza", x, half: 0.95 });

export const zarzasFacil: Pattern = (c) => {
  const s = c.rng.sign();
  return [
    hub(0),
    row(isla(-LANE_X, 1.25), zarza(0), isla(LANE_X, 1.25)),
    row(isla(-LANE_X, 1.25), isla(0, 1.25, true), isla(LANE_X, 1.25)),
    row(zarza(-s * LANE_X), isla(0, 1.25), isla(s * LANE_X, 1.2, true)),
    hub(0),
  ];
};

/** Filas llenas donde casi todo pincha: hay que leer por donde se pasa. */
export const zarzal: Pattern = (c) => {
  const rows: RowSpec[] = [hub(0)];
  const n = c.rng.int(3, 5) + Math.round(c.d);
  let lane = 0;
  for (let i = 0; i < n; i++) {
    lane = lane === 0 ? c.rng.sign() : c.rng.chance(0.75) ? 0 : lane;
    const tiles: TileSpec[] = [];
    for (let l = -1; l <= 1; l++) {
      if (l === lane) tiles.push(isla(l * LANE_X, half(c), i % 2 === 1));
      else if (Math.abs(l - lane) === 1 || c.rng.chance(0.6)) tiles.push(zarza(l * LANE_X));
    }
    rows.push(row(...tiles));
  }
  rows.push(hub(lane * STEP_X, 1.35));
  return rows;
};

/** Red de seguridad: derecho y ancho, siempre se puede. */
export const puente: Pattern = (c) => [hub(c.x0 * 0.6), hub(c.x0 * 0.3)];

/** Altura de la bola (centro) a `p` (0..1) de un salto de hongo. */
export function arcHeight(p: number): number {
  return BALL_RADIUS + SPRING_HEIGHT * 4 * p * (1 - p);
}
