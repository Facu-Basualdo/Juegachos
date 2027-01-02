import { COLS, ROWS } from "./constants";
import { LEVELS } from "./levels";
import type { Ghost } from "./Renderer";
import { at, FLOOR, MUD, STONE, WATER, type FoeKind, type World } from "./World";

/** Estado en vivo de un jugador (`RoomMode.broadcastLive`): plano y corto (~250 bytes). */
export interface HrLive {
  [key: string]: string | number | boolean;
  /** Marca del juego: el canal de la sala es el mismo en todas las paginas. */
  g: "hr";
  r: number;
  /** Patio, posicion, direccion, vidas, puntaje, y si ya termino. */
  l: number;
  x: number;
  y: number;
  d: number;
  v: number;
  s: number;
  o: number;
  /** Barro y comida: un bit por celda, en hexadecimal. */
  m: string;
  f: string;
  /** Bichos: letra, direccion, x e y en decimas de celda ("o1034120"). */
  b: string;
}

export interface MiniFoe {
  kind: FoeKind;
  dir: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  walk: number;
}

export interface Rival extends Ghost {
  level: number;
  tx: number;
  ty: number;
  lives: number;
  score: number;
  over: boolean;
  seenAt: number;
  cells: Uint8Array;
  food: boolean[];
  foes: MiniFoe[];
  /** Tiene a un bicho encima: su tarjeta se enciende. */
  chased: boolean;
}

const STALE_MS = 8000;
const CHASE_DIST = 3;
const N = COLS * ROWS;
const LETTERS: Record<string, FoeKind> = {
  o: "overo",
  s: "sapo",
  l: "lagarto",
  c: "comadreja",
  g: "gato",
  t: "tordo",
  n: "lechuza",
};
const LETTER_OF = Object.fromEntries(Object.entries(LETTERS).map(([k, v]) => [v, k])) as Record<FoeKind, string>;

function pack(on: (i: number) => boolean): string {
  let out = "";
  for (let i = 0; i < N; i += 4) {
    let v = 0;
    for (let k = 0; k < 4; k++) if (i + k < N && on(i + k)) v |= 1 << k;
    out += v.toString(16);
  }
  return out;
}

function unpack(hex: string, i: number): boolean {
  return ((parseInt(hex[i >> 2] ?? "0", 16) || 0) & (1 << (i & 3))) !== 0;
}

export function encode(w: World, round: number, over: boolean): HrLive {
  const b = w.birds[0];
  const food = new Set(w.foods.map((f) => at(Math.round(f.px), Math.round(f.py))));
  const dec = (n: number) => String(Math.max(0, Math.round(n * 10))).padStart(3, "0");
  return {
    g: "hr",
    r: round,
    l: w.level,
    x: Math.round(b.px * 100) / 100,
    y: Math.round(b.py * 100) / 100,
    d: b.dir,
    v: w.lives,
    s: w.score,
    o: over ? 1 : 0,
    m: pack((i) => w.cells[i] === MUD),
    f: pack((i) => food.has(i)),
    b: w.foes
      .filter((f) => f.mode !== "gone")
      .map((f) => `${LETTER_OF[f.kind]}${f.dir}${dec(f.px)}${dec(f.py)}`)
      .join(""),
  };
}

/**
 * Los demas jugadores de la sala. Cada uno juega su propio patio (mismos mapas y misma
 * semilla), asi que no hay nada que arbitrar y la latencia no decide nada: llega una
 * foto del patio cada 250 ms y aca se suavizan las posiciones. Un paquete perdido no
 * cambia nada, el siguiente trae todo de nuevo.
 */
export class Rivals {
  readonly list: Rival[];

  constructor(names: string[]) {
    this.list = names.map((name) => ({
      name,
      x: 0,
      y: 0,
      tx: 0,
      ty: 0,
      dir: 2,
      walk: 0,
      moving: false,
      level: -1,
      lives: 0,
      score: 0,
      over: false,
      seenAt: 0,
      cells: new Uint8Array(N),
      food: [],
      foes: [],
      chased: false,
    }));
  }

  apply(name: string, data: Record<string, unknown>, round: number): void {
    const r = this.list.find((k) => k.name === name);
    if (!r || data.g !== "hr" || data.r !== round) return;
    const num = (k: string) => (typeof data[k] === "number" && Number.isFinite(data[k]) ? (data[k] as number) : 0);
    const text = (k: string) => (typeof data[k] === "string" ? (data[k] as string).slice(0, 200) : "");
    const level = Math.max(0, Math.floor(num("l")));
    const jump = r.level !== level || Math.hypot(num("x") - r.x, num("y") - r.y) > 5;
    r.level = level;
    r.tx = num("x");
    r.ty = num("y");
    if (jump) {
      r.x = r.tx;
      r.y = r.ty;
    }
    r.dir = clampDir(num("d"));
    r.lives = num("v");
    r.score = num("s");
    r.over = num("o") === 1;
    r.seenAt = performance.now();

    const lap = Math.floor(level / LEVELS.length);
    const map = LEVELS[level % LEVELS.length].map;
    const mud = text("m");
    const food = text("f");
    for (let i = 0; i < N; i++) {
      const x = i % COLS;
      const c = map[Math.floor(i / COLS)][lap % 2 ? COLS - 1 - x : x];
      r.cells[i] = c === "#" ? STONE : unpack(mud, i) ? MUD : c === "~" ? WATER : FLOOR;
      r.food[i] = unpack(food, i);
    }

    // Cada bicho sigue al mas cercano de su tipo de la foto anterior.
    const old = r.foes;
    r.foes = [];
    for (const m of text("b").matchAll(/([oslcgtn])([0-3])(\d{3})(\d{3})/g)) {
      const kind = LETTERS[m[1]];
      const tx = Number(m[3]) / 10;
      const ty = Number(m[4]) / 10;
      const k = old.findIndex((f) => f.kind === kind && Math.hypot(f.tx - tx, f.ty - ty) < 3.5);
      const prev = k >= 0 ? old.splice(k, 1)[0] : null;
      r.foes.push({ kind, dir: Number(m[2]), tx, ty, x: prev?.x ?? tx, y: prev?.y ?? ty, walk: prev?.walk ?? 0 });
    }
  }

  update(dt: number): void {
    const k = 1 - Math.exp(-7 * dt);
    for (const r of this.list) {
      const d = ease(r, k);
      r.moving = d > 0.004;
      r.walk += d;
      r.chased = false;
      for (const f of r.foes) {
        f.walk += ease(f, k);
        if (Math.hypot(f.x - r.x, f.y - r.y) < CHASE_DIST) r.chased = true;
      }
    }
  }

  live(r: Rival): boolean {
    return r.level >= 0 && !r.over && performance.now() - r.seenAt < STALE_MS;
  }

  /** Los que estan en el mismo patio que uno: se ven como fantasmas. */
  ghosts(level: number): Rival[] {
    return this.list.filter((r) => r.level === level && this.live(r));
  }

  anyPlaying(): boolean {
    return this.list.some((r) => this.live(r));
  }
}

function clampDir(d: number): number {
  return Math.max(0, Math.min(3, Math.round(d)));
}

function ease(w: { x: number; y: number; tx: number; ty: number }, k: number): number {
  const dx = (w.tx - w.x) * k;
  const dy = (w.ty - w.y) * k;
  w.x += dx;
  w.y += dy;
  return Math.hypot(dx, dy);
}
