import { BALL_R, FORGIVE, PLAYER_HALF } from "./constants";

/**
 * Un nivel: un mapa de texto y sus bolitas.
 *
 * Las bolitas son **funciones puras del tiempo**: no tienen estado ni se integran. La
 * misma bolita en el mismo instante esta siempre en el mismo lugar, que es lo que deja
 * al verificador (`scripts/casi-imposible/check-levels.ts`) demostrar que cada nivel se
 * puede pasar, y lo que hace que aprenderse el ritmo sirva de algo.
 *
 * Mapa: ` ` vacio, `.` piso, `o` piso con moneda, `S` salida, `C` punto de control,
 * `G` meta. Las coordenadas de las bolitas van en casillas y el entero es el CENTRO.
 */
export type Ball =
  /** Ida y vuelta entre dos puntos, a velocidad constante. */
  | { k: "line"; x1: number; y1: number; x2: number; y2: number; v: number; ph: number }
  /** Vuelta alrededor de un centro. `w` en grados por segundo (negativo: antihorario). */
  | { k: "orbit"; cx: number; cy: number; r: number; a: number; w: number }
  /** Circuito cerrado por una lista de puntos. */
  | { k: "loop"; pts: [number, number][]; v: number; ph: number };

export interface LevelDef {
  name: string;
  map: string[];
  balls: Ball[];
}

export type Cell = " " | "." | "S" | "C" | "G";

export interface Zone {
  kind: "S" | "C" | "G";
  /** Caja en casillas (x0/y0 inclusive, x1/y1 exclusive). */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  cells: [number, number][];
}

export interface Pt {
  x: number;
  y: number;
}

export class Level {
  readonly w: number;
  readonly h: number;
  readonly cells: Cell[][];
  readonly coins: Pt[] = [];
  readonly zones: Zone[] = [];
  readonly balls: Ball[];
  readonly name: string;
  readonly start: Zone;

  constructor(def: LevelDef) {
    this.name = def.name;
    this.balls = def.balls;
    this.h = def.map.length;
    this.w = Math.max(...def.map.map((r) => r.length));
    this.cells = def.map.map((row, y) =>
      Array.from({ length: this.w }, (_, x) => {
        const ch = row[x] ?? " ";
        if (ch === "o") {
          this.coins.push({ x: x + 0.5, y: y + 0.5 });
          return ".";
        }
        return ch as Cell;
      }),
    );
    this.findZones();
    const start = this.zones.find((z) => z.kind === "S");
    if (!start) throw new Error(`Nivel sin salida: ${def.name}`);
    this.start = start;
  }

  isFloor(cx: number, cy: number): boolean {
    return cy >= 0 && cy < this.h && cx >= 0 && cx < this.w && this.cells[cy][cx] !== " ";
  }

  /** Zona verde que toca el centro del cuadrado, o null. */
  zoneAt(x: number, y: number): Zone | null {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (!this.isFloor(cx, cy) || this.cells[cy][cx] === ".") return null;
    return this.zones.find((z) => z.cells.some(([a, b]) => a === cx && b === cy)) ?? null;
  }

  /** Zonas verdes: casillas del mismo tipo pegadas entre si. */
  private findZones(): void {
    const seen = new Set<string>();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const kind = this.cells[y][x];
        if (kind === " " || kind === "." || seen.has(`${x},${y}`)) continue;
        const cells: [number, number][] = [];
        const stack: [number, number][] = [[x, y]];
        seen.add(`${x},${y}`);
        while (stack.length > 0) {
          const [a, b] = stack.pop()!;
          cells.push([a, b]);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const key = `${a + dx},${b + dy}`;
            if (seen.has(key) || this.cells[b + dy]?.[a + dx] !== kind) continue;
            seen.add(key);
            stack.push([a + dx, b + dy]);
          }
        }
        const xs = cells.map((c) => c[0]);
        const ys = cells.map((c) => c[1]);
        this.zones.push({
          kind,
          cells,
          x0: Math.min(...xs),
          y0: Math.min(...ys),
          x1: Math.max(...xs) + 1,
          y1: Math.max(...ys) + 1,
        });
      }
    }
  }
}

/** Donde se reaparece: el centro de la zona (son todas rectangulos). */
export function spawnOf(z: Zone): Pt {
  return { x: (z.x0 + z.x1) / 2, y: (z.y0 + z.y1) / 2 };
}

function frac(n: number): number {
  return n - Math.floor(n);
}

/** Posicion de una bolita en el instante `t`, en casillas. Escribe en `out`. */
export function ballAt(b: Ball, t: number, out: Pt): Pt {
  if (b.k === "line") {
    const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1) || 1;
    const c = frac((t * b.v) / (2 * len) + b.ph);
    const k = c < 0.5 ? c * 2 : 2 - c * 2;
    out.x = b.x1 + (b.x2 - b.x1) * k + 0.5;
    out.y = b.y1 + (b.y2 - b.y1) * k + 0.5;
  } else if (b.k === "orbit") {
    const a = ((b.a + b.w * t) * Math.PI) / 180;
    out.x = b.cx + Math.cos(a) * b.r + 0.5;
    out.y = b.cy + Math.sin(a) * b.r + 0.5;
  } else {
    const n = b.pts.length;
    let total = 0;
    for (let i = 0; i < n; i++) total += segLen(b.pts, i);
    let d = frac((t * b.v) / total + b.ph) * total;
    let i = 0;
    while (i < n - 1 && d > segLen(b.pts, i)) {
      d -= segLen(b.pts, i);
      i++;
    }
    const p = b.pts[i];
    const q = b.pts[(i + 1) % n];
    const k = d / (segLen(b.pts, i) || 1);
    out.x = p[0] + (q[0] - p[0]) * k + 0.5;
    out.y = p[1] + (q[1] - p[1]) * k + 0.5;
  }
  return out;
}

function segLen(pts: [number, number][], i: number): number {
  const p = pts[i];
  const q = pts[(i + 1) % pts.length];
  return Math.hypot(q[0] - p[0], q[1] - p[1]);
}

/** La bolita toca el cuadrado centrado en (px, py). `extra` agranda la bolita. */
export function touches(px: number, py: number, bx: number, by: number, extra = -FORGIVE): boolean {
  const dx = Math.max(Math.abs(bx - px) - PLAYER_HALF, 0);
  const dy = Math.max(Math.abs(by - py) - PLAYER_HALF, 0);
  const r = BALL_R + extra;
  return dx * dx + dy * dy < r * r;
}

/**
 * El mismo nivel acostado: en un celular vertical el mapa va parado, asi las casillas
 * se ven casi al doble. Se transpone el DATO y no la camara, para que luces, sombras,
 * joystick y colisiones no se enteren.
 */
export function transpose(def: LevelDef): LevelDef {
  const w = Math.max(...def.map.map((r) => r.length));
  const map = Array.from({ length: w }, (_, x) => def.map.map((row) => row[x] ?? " ").join(""));
  const balls = def.balls.map((b): Ball => {
    if (b.k === "line") return { ...b, x1: b.y1, y1: b.x1, x2: b.y2, y2: b.x2 };
    if (b.k === "orbit") return { ...b, cx: b.cy, cy: b.cx, a: 90 - b.a, w: -b.w };
    return { ...b, pts: b.pts.map(([x, y]) => [y, x] as [number, number]) };
  });
  return { name: def.name, map, balls };
}
