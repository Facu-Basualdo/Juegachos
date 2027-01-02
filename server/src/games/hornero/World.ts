// COPIA de src/games/hornero/game/World.ts (server/scripts/sync-hornero.sh). No editar aca.
import {
  ACT_BUFFER,
  BAKE_TIME,
  BIRD_SPEED,
  BIRD_SPEED_MATE,
  CAT_DASH,
  CAT_DIZZY,
  CAT_WIND,
  COLS,
  COMBO_WINDOW,
  DEAD_TIME,
  DIG_BAKED,
  DIG_FRESH,
  EXTRA_LIFE_EVERY,
  FOE_HOLD,
  HIT_DIST,
  HUNT_TIME,
  LEVEL_TIME,
  LIVES,
  MATE_TIME,
  MAX_LIVES,
  NIGHT_RESPITE,
  OVERO_DELAY,
  PECK_TIME,
  POWER_EVERY,
  POWER_FIRST,
  POWER_LIFE,
  RAM_BAKED,
  RAM_FRESH,
  RESPAWN_TIME,
  ROWS,
  SAFE_TIME,
  SIESTA_TIME,
  TAP_BUFFER,
  TIME_POINTS,
  TRAP_POINTS,
  TRAP_TIME,
  TURN_HOLD,
  WORK_STEP,
} from "./constants.js";
import { LEVELS, patternCells, type FoodKind } from "./levels.js";

export const FLOOR = 0;
export const STONE = 1;
export const MUD = 2;
export const WATER = 3;

/** 0 arriba, 1 derecha, 2 abajo, 3 izquierda. */
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];

export type FoeKind = "overo" | "sapo" | "lagarto" | "comadreja" | "gato" | "tordo" | "lechuza";
export type PowerKind = "mate" | "siesta";

/** Todo lo que camina por la grilla: va de (x, y) a (tx, ty) con avance `p`. */
export interface Walker {
  x: number;
  y: number;
  tx: number;
  ty: number;
  p: number;
  moving: boolean;
  dir: number;
  /** Posicion continua del paso actual y del anterior (para interpolar el dibujo). */
  px: number;
  py: number;
  ox: number;
  oy: number;
}

export interface Bird extends Walker {
  id: number;
  /** Puntos de comida propios (en el mapa compartido cada uno suma los suyos). */
  points: number;
  homeX: number;
  homeY: number;
  held: number;
  tap: number;
  tapT: number;
  actT: number;
  turnT: number;
  peckT: number;
  deadT: number;
  safeT: number;
  mateT: number;
  /** Distancia caminada: marca el paso de las patas. */
  walk: number;
}

export interface Foe extends Walker {
  kind: FoeKind;
  homeX: number;
  homeY: number;
  mode: "walk" | "wind" | "dash" | "dizzy" | "dig" | "gone" | "spawn";
  modeT: number;
  digX: number;
  digY: number;
  digTotal: number;
  trapT: number;
  walk: number;
}

export interface Food extends Walker {
  id: number;
  kind: FoodKind;
  t: number;
  /** Lombriz asomada (el resto siempre true). */
  up: boolean;
  born: number;
}

export interface Power {
  kind: PowerKind;
  x: number;
  y: number;
  t: number;
}

interface Work {
  build: boolean;
  x: number;
  y: number;
  dir: number;
  t: number;
  count: number;
}

export type GameEvent =
  | { t: "build" | "break" | "splat"; x: number; y: number; n: number; baked?: boolean }
  | { t: "eat"; x: number; y: number; pts: number; mult: number; combo: number }
  | { t: "act"; x: number; y: number; dir: number }
  | { t: "trap"; x: number; y: number; pts: number }
  | { t: "power"; x: number; y: number; kind: PowerKind }
  | { t: "die"; x: number; y: number; bird: number }
  | { t: "peck" | "wave" | "clear" | "over" | "night" | "life" | "alert" | "fail" };

/** Orden de los indices que viajan en los snapshots del mapa compartido. */
export const FOE_KINDS: FoeKind[] = ["overo", "sapo", "lagarto", "comadreja", "gato", "tordo", "lechuza"];
export const FOE_MODES: Foe["mode"][] = ["walk", "wind", "dash", "dizzy", "dig", "gone", "spawn"];
export const FOOD_KINDS: FoodKind[] = ["semilla", "mora", "vaquita", "mariposa", "lombriz"];
export const POWER_KINDS: PowerKind[] = ["mate", "siesta"];

const FOE_CHARS: Record<string, FoeKind> = { s: "sapo", l: "lagarto", c: "comadreja", g: "gato", t: "tordo" };
const FOE_SPEED: Record<FoeKind, number> = {
  overo: 2.35,
  sapo: 2.5,
  lagarto: 2.9,
  comadreja: 2.5,
  gato: 2.2,
  tordo: 2.3,
  lechuza: 3.2,
};
const FOOD_POINTS: Record<FoodKind, number> = { semilla: 50, mora: 60, vaquita: 90, lombriz: 100, mariposa: 120 };
const FAR = 9999;
const SCARE_DIST = 2.6;
const N = COLS * ROWS;

export const at = (x: number, y: number): number => y * COLS + x;
export const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Quien manda sobre que:
 *  - `solo`: todo aca (un jugador, dos en el teclado, o sala sin game server).
 *  - `server`: mapa compartido, lado server. Mueve bichos y comida; las posiciones de los
 *    horneros las declara cada cliente.
 *  - `client`: mapa compartido, lado jugador. Mueve SOLO su hornero y adelanta su barro;
 *    el resto llega en los snapshots.
 */
export type WorldMode = "solo" | "server" | "client";

function walker(x: number, y: number, dir = 2): Walker {
  return { x, y, tx: x, ty: y, p: 0, moving: false, dir, px: x, py: y, ox: x, oy: y };
}

/**
 * Las reglas de Hornero, sin DOM ni reloj propio: `step(dt)` a paso fijo y una lista
 * de `events` que el Game vacia para sonido y particulas.
 *
 * Todos se mueven de celda en celda, pero el sobrante de cada paso pasa a la celda
 * siguiente (`advance` devuelve cuanto sobro), asi la velocidad es constante y no hay
 * un tiron en cada cruce.
 */
export class World {
  readonly cells = new Uint8Array(N);
  /** Segundos que lleva puesto cada bloque de barro. */
  readonly age = new Float32Array(N);
  birds: Bird[] = [];
  foes: Foe[] = [];
  foods: Food[] = [];
  power: Power | null = null;
  events: GameEvent[] = [];

  level = 0;
  wave = 0;
  score = 0;
  lives = LIVES;
  timeLeft = LEVEL_TIME;
  night = false;
  siestaT = 0;
  combo = 0;
  comboT = 0;
  time = 0;
  /** Bichos horneados en toda la partida. */
  trapped = 0;
  phase: "play" | "clear" | "over" = "play";

  /** Presa actual de Don Overo (indice de hornero), o -1. */
  target = -1;
  /** Velocidad extra de Don Overo, que sube con el tiempo en el mapa compartido. */
  rage = 0;
  /** Mapa compartido: nombres sobre cada hornero y cual es el propio. */
  names: string[] = [];
  me = 0;

  private targetT = 0;
  private nextFood = 0;
  /** Hasta cuando vale lo que el cliente adelanto en cada celda. */
  private readonly guess = new Float64Array(N);
  private works: Work[] = [];
  private rng: () => number = Math.random;
  private hold = 0;
  private powerT = POWER_FIRST;
  private nextLife = EXTRA_LIFE_EVERY;
  private readonly fieldFree = new Int32Array(N);
  private readonly fieldDig = new Int32Array(N);
  private readonly fieldHunt = new Int32Array(N);
  private fieldAt = -1;
  private readonly queue: number[] = [];
  private readonly seed: number;
  private readonly players: number;
  private readonly mode: WorldMode;
  /** Corrimiento del primer mapa, para que cada ronda de sala arranque en otro. */
  private readonly shift: number;

  constructor(seed: number, players: number, level = 0, mode: WorldMode = "solo", shift = 0) {
    this.seed = seed;
    this.players = players;
    this.mode = mode;
    this.shift = shift;
    this.load(level);
  }

  get def() {
    return LEVELS[(this.level + this.shift) % LEVELS.length];
  }

  /** Vuelta al recorrido de patios (0 la primera). */
  get lap(): number {
    return Math.floor(this.level / LEVELS.length);
  }

  load(level: number): void {
    this.level = level;
    this.rng = mulberry(this.seed * 7919 + level * 104729 + 17);
    this.wave = 0;
    this.timeLeft = LEVEL_TIME;
    this.night = false;
    this.siestaT = 0;
    this.combo = 0;
    this.comboT = 0;
    this.hold = FOE_HOLD;
    this.powerT = POWER_FIRST;
    this.power = null;
    this.works = [];
    this.guess.fill(0);
    this.target = -1;
    this.targetT = 0;
    this.foes = [];
    this.foods = [];
    this.fieldAt = -1;
    this.phase = "play";
    const homes: { x: number; y: number }[] = [];
    // De la segunda vuelta en adelante, los mapas salen espejados vuelta por medio.
    const flip = this.lap % 2 === 1;
    this.def.map.forEach((row, y) => {
      for (let cx = 0; cx < COLS; cx++) {
        const x = flip ? COLS - 1 - cx : cx;
        const c = row[cx];
        const i = at(x, y);
        this.cells[i] = c === "#" ? STONE : c === "B" ? MUD : c === "~" ? WATER : FLOOR;
        this.age[i] = BAKE_TIME + 1;
        if (c === "H") homes[0] = { x, y };
        if (c === "J") homes[1] = { x, y };
        if (FOE_CHARS[c]) this.foes.push(this.makeFoe(FOE_CHARS[c], x, y));
      }
    });
    this.fillHomes(homes);
    if (this.lap > 0) this.foes.push(this.makeFoe("tordo", (COLS - 1) / 2, 0));
    this.birds = Array.from({ length: this.players }, (_, id) => ({
      ...walker(homes[id].x, homes[id].y),
      id,
      points: this.birds[id]?.points ?? 0,
      homeX: homes[id].x,
      homeY: homes[id].y,
      held: this.birds[id]?.held ?? -1,
      tap: -1,
      tapT: 0,
      actT: 0,
      turnT: 0,
      peckT: 0,
      deadT: this.birds[id]?.deadT === Infinity ? Infinity : 0,
      safeT: this.mode === "solo" ? 1 : SAFE_TIME,
      mateT: 0,
      walk: 0,
    }));
    this.foes.push({ ...this.makeFoe("overo", ...this.farCorner()), mode: "spawn", modeT: OVERO_DELAY });
    this.spawnWave();
  }

  /** Con mas de dos horneros, los nidos que faltan van en las celdas libres mas cercanas. */
  private fillHomes(homes: { x: number; y: number }[]): void {
    const seen = new Set(homes.map((h) => at(h.x, h.y)));
    const q = [...homes];
    for (let h = 0; h < q.length && homes.length < this.players; h++) {
      for (let d = 0; d < 4; d++) {
        const x = q[h].x + DX[d];
        const y = q[h].y + DY[d];
        if (!inside(x, y) || seen.has(at(x, y)) || this.cells[at(x, y)] === STONE) continue;
        seen.add(at(x, y));
        q.push({ x, y });
        if (this.cells[at(x, y)] === FLOOR && homes.length < this.players) homes.push({ x, y });
      }
    }
  }

  /** La esquina libre mas lejos del nido: de ahi sale Don Overo. */
  private farCorner(): [number, number] {
    const corners: [number, number][] = [
      [0, 0],
      [COLS - 1, 0],
      [0, ROWS - 1],
      [COLS - 1, ROWS - 1],
    ];
    const { homeX, homeY } = this.birds[0];
    const from = Math.floor(this.rng() * 4);
    let best = corners[from];
    let bd = -1;
    for (let k = 0; k < 4; k++) {
      const [x, y] = corners[(from + k) % 4];
      const d = Math.abs(x - homeX) + Math.abs(y - homeY);
      if (this.cells[at(x, y)] !== STONE && d > bd + 1) {
        bd = d;
        best = [x, y];
      }
    }
    return best;
  }

  // ---------- Input ----------

  setHeld(id: number, dir: number): void {
    const b = this.birds[id];
    if (b) b.held = dir;
  }

  tapDir(id: number, dir: number): void {
    const b = this.birds[id];
    if (!b) return;
    b.tap = dir;
    b.tapT = TAP_BUFFER;
  }

  act(id: number): void {
    const b = this.birds[id];
    if (b) b.actT = ACT_BUFFER;
  }

  // ---------- Consultas ----------

  asleep(f: Foe): boolean {
    return this.siestaT > 0 && f.kind !== "lechuza";
  }

  baked(i: number): boolean {
    return this.age[i] >= BAKE_TIME;
  }

  get foodLeft(): number {
    return this.foods.length;
  }

  private open(x: number, y: number): boolean {
    if (!inside(x, y)) return false;
    const c = this.cells[at(x, y)];
    return c === FLOOR || c === WATER;
  }

  /** Hay alguien que camina en la celda (los que vuelan no molestan al barro). */
  private occupied(x: number, y: number): boolean {
    const on = (w: Walker) => (w.x === x && w.y === y) || (w.moving && w.tx === x && w.ty === y);
    for (const b of this.birds) if (b.deadT <= 0 && on(b)) return true;
    for (const f of this.foes) if (f.kind !== "tordo" && f.kind !== "lechuza" && f.mode !== "gone" && on(f)) return true;
    return false;
  }

  // ---------- Paso ----------

  step(dt: number): void {
    this.time += dt;
    this.save(this.birds);
    this.save(this.foes);
    this.save(this.foods);
    if (this.phase !== "play") return;

    for (let i = 0; i < N; i++) if (this.cells[i] === MUD) this.age[i] += dt;
    this.stepWorks(dt);
    if (this.mode === "client") {
      const b = this.birds[this.me];
      if (b) this.stepBird(b, dt);
      this.touch();
      return;
    }
    this.stepClock(dt);
    if (this.mode === "solo") for (const b of this.birds) this.stepBird(b, dt);
    if (this.hold > 0) this.hold -= dt;
    else for (const f of this.foes) this.stepFoe(f, dt);
    this.stepFoods(dt);
    this.stepPower(dt);
    this.eat();
    if (this.mode === "solo") this.hits();
  }

  private save(list: Walker[]): void {
    for (const w of list) {
      w.ox = w.px;
      w.oy = w.py;
    }
  }

  private stepClock(dt: number): void {
    if (this.siestaT > 0) this.siestaT -= dt;
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }
    if (this.timeLeft > 0) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
    } else if (!this.night) {
      // Cae la noche: la lechuza vuela por encima de todo y no se cansa.
      this.night = true;
      const bird = this.birds[0];
      const x = bird.x > COLS / 2 ? 0 : COLS - 1;
      this.foes.push({ ...this.makeFoe("lechuza", x, 0), mode: "spawn", modeT: 1.2 });
      this.events.push({ t: "night" });
    }
  }

  /** Avanza un caminante; devuelve los segundos que sobraron si llego, o -1. */
  private advance(w: Walker, speed: number, dt: number): number {
    w.p += speed * dt;
    if (w.p < 1) {
      w.px = w.x + (w.tx - w.x) * w.p;
      w.py = w.y + (w.ty - w.y) * w.p;
      return -1;
    }
    const rest = (w.p - 1) / speed;
    w.x = w.px = w.tx;
    w.y = w.py = w.ty;
    w.p = 0;
    w.moving = false;
    return rest;
  }

  private go(w: Walker, dir: number, speed: number, rest: number): void {
    w.dir = dir;
    w.tx = w.x + DX[dir];
    w.ty = w.y + DY[dir];
    w.moving = true;
    w.p = Math.min(0.9, rest * speed);
    w.px = w.x + DX[dir] * w.p;
    w.py = w.y + DY[dir] * w.p;
  }

  // ---------- Hornero ----------

  private stepBird(b: Bird, dt: number): void {
    if (b.deadT > 0) {
      b.deadT -= dt;
      if (b.deadT <= 0) this.respawn(b);
      return;
    }
    b.safeT = Math.max(0, b.safeT - dt);
    b.mateT = Math.max(0, b.mateT - dt);
    b.tapT = Math.max(0, b.tapT - dt);
    b.actT = Math.max(0, b.actT - dt);
    const speed = b.mateT > 0 ? BIRD_SPEED_MATE : BIRD_SPEED;
    let rest = 0;
    let arrived = false;

    if (b.moving) {
      // Media vuelta en el medio de la celda, sin esperar a llegar.
      if (b.held >= 0 && b.held === (b.dir + 2) % 4) {
        [b.x, b.tx] = [b.tx, b.x];
        [b.y, b.ty] = [b.ty, b.y];
        b.p = 1 - b.p;
        b.dir = b.held;
      }
      b.walk += speed * dt;
      rest = this.advance(b, speed, dt);
      if (rest < 0) return;
      arrived = true;
    }

    if (b.peckT > 0) {
      b.peckT -= dt;
      if (b.held >= 0 && b.peckT <= 0) b.turnT = TURN_HOLD;
      return;
    }
    if (b.actT > 0) {
      // Quieto y apretando otro lado: el barro sale para donde se apunta.
      if (b.held >= 0) b.dir = b.held;
      b.actT = 0;
      this.work(b);
      return;
    }

    // Un toque guardado gana una celda; despues manda lo que se mantiene apretado.
    const tapped = b.tapT > 0 && b.tap >= 0;
    const want = arrived && tapped ? b.tap : b.held >= 0 ? b.held : tapped ? b.tap : -1;
    if (want < 0) {
      b.turnT = 0;
      return;
    }
    if (want !== b.dir) {
      b.dir = want;
      // Viniendo en movimiento dobla en el acto; quieto, primero gira.
      b.turnT = arrived ? TURN_HOLD : 0;
      if (!arrived) {
        if (b.held < 0) b.tapT = 0;
        return;
      }
    }
    b.turnT += dt;
    if (b.held >= 0 && b.turnT < TURN_HOLD && !arrived && b.tapT <= 0) return;
    if (b.turnT < TURN_HOLD && !arrived) return;
    if (!this.open(b.x + DX[want], b.y + DY[want])) return;
    b.tapT = 0;
    this.go(b, want, speed, rest);
  }

  private respawn(b: Bird): void {
    const i = at(b.homeX, b.homeY);
    if (this.cells[i] === MUD) this.crack(b.homeX, b.homeY, 0);
    Object.assign(b, walker(b.homeX, b.homeY));
    b.safeT = SAFE_TIME;
    b.actT = b.tapT = b.peckT = b.turnT = 0;
  }

  /** Un picotazo: si adelante hay barro rompe la hilera entera; si no, la levanta. */
  private work(b: Bird): void {
    b.peckT = PECK_TIME;
    this.events.push({ t: "peck" });
    if (this.mode === "client") this.events.push({ t: "act", x: b.x, y: b.y, dir: b.dir });
    if (!this.workFrom(b.x, b.y, b.dir)) {
      this.events.push({ t: "fail" });
    }
  }

  /** Arranca una hilera desde la celda (x, y) hacia `dir`; false si no hay nada que hacer. */
  workFrom(x: number, y: number, dir: number): boolean {
    const nx = x + DX[dir];
    const ny = y + DY[dir];
    const mud = inside(nx, ny) && this.cells[at(nx, ny)] === MUD;
    if (!mud && !this.canBuild(nx, ny)) return false;
    this.works.push({ build: !mud, x: nx, y: ny, dir, t: 0, count: 0 });
    return true;
  }

  private canBuild(x: number, y: number): boolean {
    return inside(x, y) && this.cells[at(x, y)] === FLOOR && !this.occupied(x, y);
  }

  private stepWorks(dt: number): void {
    for (const w of this.works) {
      w.t -= dt;
      while (w.t <= 0 && w.count >= 0) {
        const ok = w.build ? this.canBuild(w.x, w.y) : inside(w.x, w.y) && this.cells[at(w.x, w.y)] === MUD;
        if (!ok) {
          w.count = -1;
          break;
        }
        if (w.build) {
          this.cells[at(w.x, w.y)] = MUD;
          this.age[at(w.x, w.y)] = 0;
          this.events.push({ t: "build", x: w.x, y: w.y, n: w.count });
        } else {
          this.crack(w.x, w.y, w.count);
        }
        this.fieldAt = -1;
        this.guess[at(w.x, w.y)] = this.time + 0.6;
        w.count++;
        w.x += DX[w.dir];
        w.y += DY[w.dir];
        w.t += WORK_STEP;
      }
    }
    if (this.works.some((w) => w.count < 0)) this.works = this.works.filter((w) => w.count >= 0);
  }

  private crack(x: number, y: number, n: number): void {
    const i = at(x, y);
    this.events.push({ t: "break", x, y, n, baked: this.baked(i) });
    this.cells[i] = FLOOR;
    this.fieldAt = -1;
  }

  // ---------- Bichos ----------

  private makeFoe(kind: FoeKind, x: number, y: number): Foe {
    return {
      ...walker(x, y, x > COLS / 2 ? 3 : 1),
      kind,
      homeX: x,
      homeY: y,
      mode: "walk",
      modeT: 0,
      digX: 0,
      digY: 0,
      digTotal: 1,
      trapT: 0,
      walk: 0,
    };
  }

  private foeSpeed(f: Foe): number {
    if (f.mode === "dash") return CAT_DASH;
    const ramp = 1 + Math.min(0.55, this.level * 0.03);
    if (f.kind === "overo") return FOE_SPEED.overo * ramp + this.rage;
    // La lechuza acelera cuanto mas se estira la noche.
    return FOE_SPEED[f.kind] * ramp + (f.kind === "lechuza" ? Math.min(2.4, f.modeT * 0.08) : 0);
  }

  private stepFoe(f: Foe, dt: number): void {
    if (f.mode === "gone") {
      f.modeT -= dt;
      if (f.modeT <= 0) this.reviveFoe(f);
      return;
    }
    if (f.mode === "spawn") {
      f.modeT -= dt;
      if (f.modeT <= 0) {
        f.mode = "walk";
        f.modeT = 0;
      }
      return;
    }
    if (this.asleep(f)) return;
    if (f.kind === "lechuza") f.modeT += dt;

    let rest = 0;
    if (f.moving) {
      const speed = this.foeSpeed(f);
      f.walk += speed * dt;
      rest = this.advance(f, speed, dt);
      if (rest < 0) return;
    }
    if (f.mode === "wind" || f.mode === "dizzy") {
      f.modeT -= dt;
      if (f.modeT <= 0) f.mode = f.mode === "wind" ? "dash" : "walk";
      if (f.mode !== "dash") {
        this.checkTrap(f, dt);
        return;
      }
    }
    if (f.mode === "dash") {
      if (this.open(f.x + DX[f.dir], f.y + DY[f.dir])) this.go(f, f.dir, CAT_DASH, rest);
      else {
        f.mode = "dizzy";
        f.modeT = CAT_DIZZY;
        this.events.push({ t: "splat", x: f.x, y: f.y, n: 0 });
      }
      return;
    }
    if (f.mode === "dig") {
      if (this.cells[at(f.digX, f.digY)] !== MUD) f.mode = "walk";
      else {
        f.modeT -= dt;
        if (f.modeT > 0) return;
        this.crack(f.digX, f.digY, 0);
        f.mode = "walk";
      }
    }
    if (this.checkTrap(f, dt)) return;
    const dir = this.choose(f);
    if (dir >= 0) this.go(f, dir, this.foeSpeed(f), rest);
  }

  private reviveFoe(f: Foe): void {
    const i = at(f.homeX, f.homeY);
    if (this.cells[i] === MUD) this.crack(f.homeX, f.homeY, 0);
    Object.assign(f, walker(f.homeX, f.homeY));
    f.mode = "spawn";
    f.modeT = 1.4;
    f.trapT = 0;
  }

  /** Tapado por los cuatro lados: a los `TRAP_TIME` segundos queda horneado. */
  private checkTrap(f: Foe, dt: number): boolean {
    if (f.kind === "tordo" || f.kind === "lechuza" || f.kind === "comadreja" || f.kind === "overo") return false;
    for (let d = 0; d < 4; d++) {
      if (this.open(f.x + DX[d], f.y + DY[d])) {
        f.trapT = 0;
        return false;
      }
    }
    f.trapT += dt;
    if (f.trapT >= TRAP_TIME) {
      const pts = TRAP_POINTS + this.level * 10;
      f.mode = "gone";
      f.modeT = RESPAWN_TIME;
      f.trapT = 0;
      this.trapped++;
      this.addScore(pts);
      this.events.push({ t: "trap", x: f.x, y: f.y, pts });
    }
    return true;
  }

  private choose(f: Foe): number {
    switch (f.kind) {
      case "tordo":
        return this.chooseFlyer(f, 0.3);
      case "lechuza":
        return this.chooseFlyer(f, 1);
      case "lagarto": {
        const d = this.downhill(f, this.field(false));
        return d >= 0 && this.rng() > 0.08 ? d : this.wander(f, 0.3);
      }
      case "overo":
      case "comadreja": {
        const d = this.downhill(f, f.kind === "overo" ? this.hunt(f) : this.field(true));
        if (d < 0) return this.wander(f, 0.3);
        const x = f.x + DX[d];
        const y = f.y + DY[d];
        if (this.cells[at(x, y)] !== MUD) return d;
        f.dir = d;
        f.mode = "dig";
        f.digX = x;
        f.digY = y;
        f.digTotal = f.modeT = this.digTime(f, this.baked(at(x, y)));
        return -1;
      }
      case "gato": {
        const d = this.sight(f);
        if (d < 0) return this.wander(f, 0.35);
        f.dir = d;
        f.mode = "wind";
        f.modeT = CAT_WIND;
        this.events.push({ t: "alert" });
        return -1;
      }
      default:
        return this.wander(f, 0.16);
    }
  }

  private digTime(f: Foe, baked: boolean): number {
    if (f.kind === "overo") return baked ? RAM_BAKED : RAM_FRESH;
    return baked ? DIG_BAKED : DIG_FRESH;
  }

  private wander(f: Foe, turn: number): number {
    const free = (d: number) => this.open(f.x + DX[d], f.y + DY[d]);
    if (free(f.dir) && this.rng() > turn) return f.dir;
    const back = (f.dir + 2) % 4;
    const side = [0, 1, 2, 3].filter((d) => d !== back && free(d));
    if (side.length) return side[Math.floor(this.rng() * side.length)];
    return free(back) ? back : -1;
  }

  private nearest(f: Walker): Bird | null {
    let best: Bird | null = null;
    let bd = FAR;
    for (const b of this.birds) {
      const d = Math.abs(b.px - f.x) + Math.abs(b.py - f.y);
      if (b.deadT <= 0 && d < bd) {
        bd = d;
        best = b;
      }
    }
    return best;
  }

  private chooseFlyer(f: Foe, aim: number): number {
    const b = this.nearest(f);
    if (b && this.rng() < aim) {
      const dx = b.px - f.x;
      const dy = b.py - f.y;
      if (Math.abs(dx) + Math.abs(dy) >= 0.5) return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
    }
    if (inside(f.x + DX[f.dir], f.y + DY[f.dir])) return f.dir;
    const dirs = [0, 1, 2, 3].filter((d) => inside(f.x + DX[d], f.y + DY[d]));
    return dirs[Math.floor(this.rng() * dirs.length)];
  }

  /** El gato ve en linea recta hasta el primer obstaculo. */
  private sight(f: Foe): number {
    for (let d = 0; d < 4; d++) {
      let x = f.x + DX[d];
      let y = f.y + DY[d];
      while (this.open(x, y)) {
        for (const b of this.birds) if (b.deadT <= 0 && b.safeT <= 0 && b.x === x && b.y === y) return d;
        x += DX[d];
        y += DY[d];
      }
    }
    return -1;
  }

  /**
   * Distancia de cada celda al hornero mas cercano, por piso libre o (`dig`) contando
   * el barro como un piso caro. Se recalcula como mucho 10 veces por segundo y la
   * comparten todos los bichos.
   */
  private field(dig: boolean): Int32Array {
    if (this.fieldAt < 0 || this.time - this.fieldAt > 0.1) {
      this.fieldAt = this.time;
      this.flood(this.fieldFree, false);
      this.flood(this.fieldDig, true);
    }
    return dig ? this.fieldDig : this.fieldFree;
  }

  /** El campo de Don Overo va hacia UNA presa: la elige y no la suelta por un rato. */
  private hunt(f: Foe): Int32Array {
    const prey = this.birds[this.target];
    if (!prey || prey.deadT > 0 || this.time > this.targetT) {
      this.target = this.nearest(f)?.id ?? -1;
      this.targetT = this.time + HUNT_TIME;
    }
    this.flood(this.fieldHunt, true, this.target);
    return this.fieldHunt;
  }

  private flood(out: Int32Array, dig: boolean, only = -1): void {
    out.fill(FAR);
    const q = this.queue;
    q.length = 0;
    for (const b of this.birds) {
      if (b.deadT > 0 || (only >= 0 && b.id !== only)) continue;
      out[at(b.x, b.y)] = 0;
      q.push(at(b.x, b.y));
    }
    for (let h = 0; h < q.length; h++) {
      const i = q[h];
      const x = i % COLS;
      const y = (i - x) / COLS;
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d];
        const ny = y + DY[d];
        if (!inside(nx, ny)) continue;
        const j = at(nx, ny);
        const c = this.cells[j];
        if (c === STONE || (c === MUD && !dig)) continue;
        const cost = out[i] + (c === MUD ? 4 : 1);
        if (cost < out[j]) {
          out[j] = cost;
          q.push(j);
        }
      }
    }
  }

  private downhill(f: Foe, field: Int32Array): number {
    let best = -1;
    let bd = field[at(f.x, f.y)];
    if (bd >= FAR) return -1;
    const from = Math.floor(this.rng() * 4);
    for (let k = 0; k < 4; k++) {
      const d = (from + k) % 4;
      const x = f.x + DX[d];
      const y = f.y + DY[d];
      if (inside(x, y) && field[at(x, y)] < bd) {
        bd = field[at(x, y)];
        best = d;
      }
    }
    return best;
  }

  // ---------- Comida ----------

  private reachable(): Uint8Array {
    const seen = new Uint8Array(N);
    const q = this.birds.map((b) => at(b.homeX, b.homeY));
    for (const i of q) seen[i] = 1;
    for (let h = 0; h < q.length; h++) {
      const x = q[h] % COLS;
      const y = Math.floor(q[h] / COLS);
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d];
        const ny = y + DY[d];
        if (!inside(nx, ny) || seen[at(nx, ny)] || this.cells[at(nx, ny)] === STONE) continue;
        seen[at(nx, ny)] = 1;
        q.push(at(nx, ny));
      }
    }
    return seen;
  }

  private spawnWave(): void {
    const w = this.def.waves[this.wave];
    const ok = this.reachable();
    for (const c of patternCells(w.at)) {
      if (!ok[at(c.x, c.y)]) continue;
      if (this.birds.some((b) => b.homeX === c.x && b.homeY === c.y)) continue;
      this.foods.push({
        ...walker(c.x, c.y),
        id: this.nextFood++,
        kind: w.kind,
        t: this.rng() * 3,
        up: true,
        born: this.time + this.rng() * 0.25,
      });
    }
  }

  private stepFoods(dt: number): void {
    for (const f of this.foods) {
      f.t += dt;
      if (f.kind === "lombriz") f.up = f.t % 4.6 < 3;
      const buried = this.cells[at(f.x, f.y)] === MUD;
      if (f.kind === "vaquita") {
        // Con un hornero cerca escapa, mas rapido que cuando pasea pero siempre alcanzable.
        const near = this.nearest(f);
        const scared = near !== null && Math.hypot(near.px - f.px, near.py - f.py) < SCARE_DIST;
        const speed = scared ? 2.4 : 1.5;
        if (f.moving) this.advance(f, speed, dt);
        else if (!buried && f.t > (scared ? 0.1 : 0.5)) {
          f.t = 0;
          const free = [0, 1, 2, 3].filter((d) => this.open(f.x + DX[d], f.y + DY[d]));
          if (scared) {
            const away = (d: number) => Math.hypot(near.px - f.x - DX[d], near.py - f.y - DY[d]);
            free.sort((a, b) => away(b) - away(a));
          }
          if (free.length) this.go(f, scared ? free[0] : free[Math.floor(this.rng() * free.length)], speed, 0);
        }
      } else if (f.kind === "mariposa") {
        // Vuela sobre todo y se posa en otra celda libre cercana.
        if (f.moving) {
          f.p += dt * 1.6;
          const k = Math.min(1, f.p);
          const e = k * k * (3 - 2 * k);
          f.px = f.x + (f.tx - f.x) * e;
          f.py = f.y + (f.ty - f.y) * e;
          if (k >= 1) {
            f.x = f.tx;
            f.y = f.ty;
            f.moving = false;
            f.t = this.rng();
          }
        } else if (!buried && f.t > 3.8) {
          for (let k = 0; k < 12; k++) {
            const x = f.x + Math.floor(this.rng() * 9) - 4;
            const y = f.y + Math.floor(this.rng() * 9) - 4;
            if ((x === f.x && y === f.y) || !this.open(x, y)) continue;
            f.tx = x;
            f.ty = y;
            f.p = 0;
            f.moving = true;
            break;
          }
        }
      }
    }
  }

  private eat(): void {
    for (let k = this.foods.length - 1; k >= 0; k--) {
      const f = this.foods[k];
      if (!f.up) continue;
      if (this.cells[at(Math.round(f.px), Math.round(f.py))] === MUD && !f.moving) continue;
      const by = this.birds.find((b) => b.deadT <= 0 && Math.hypot(b.px - f.px, b.py - f.py) < 0.55);
      if (!by) continue;
      this.foods.splice(k, 1);
      this.combo++;
      this.comboT = COMBO_WINDOW;
      const mult = Math.min(5, 1 + Math.floor((this.combo - 1) / 4));
      const pts = (FOOD_POINTS[f.kind] + this.level * 5) * mult;
      by.points++;
      this.addScore(pts);
      this.events.push({ t: "eat", x: f.px, y: f.py, pts, mult, combo: this.combo });
    }
    if (this.foods.length > 0) return;
    if (this.wave < this.def.waves.length - 1) {
      this.wave++;
      this.spawnWave();
      this.events.push({ t: "wave" });
    } else {
      this.addScore(Math.ceil(this.timeLeft) * TIME_POINTS);
      this.phase = "clear";
      this.events.push({ t: "clear" });
    }
  }

  private addScore(pts: number): void {
    this.score += pts;
    while (this.score >= this.nextLife) {
      this.nextLife += EXTRA_LIFE_EVERY;
      if (this.lives < MAX_LIVES) {
        this.lives++;
        this.events.push({ t: "life" });
      }
    }
  }

  // ---------- Ayudas y golpes ----------

  private stepPower(dt: number): void {
    const p = this.power;
    if (!p) {
      this.powerT -= dt;
      if (this.powerT > 0) return;
      const free: number[] = [];
      for (let i = 0; i < N; i++) if (this.cells[i] === FLOOR && !this.occupied(i % COLS, Math.floor(i / COLS))) free.push(i);
      const ok = this.reachable();
      const spots = free.filter((i) => ok[i]);
      if (!spots.length) return;
      const i = spots[Math.floor(this.rng() * spots.length)];
      this.power = { kind: this.rng() < 0.5 ? "mate" : "siesta", x: i % COLS, y: Math.floor(i / COLS), t: POWER_LIFE };
      return;
    }
    p.t -= dt;
    const taken = this.birds.find(
      (b) => b.deadT <= 0 && this.cells[at(p.x, p.y)] !== MUD && Math.hypot(b.px - p.x, b.py - p.y) < 0.55,
    );
    if (taken) {
      if (p.kind === "mate") taken.mateT = MATE_TIME;
      else this.siestaT = SIESTA_TIME;
      this.addScore(100);
      this.events.push({ t: "power", x: p.x, y: p.y, kind: p.kind });
    }
    if (taken || p.t <= 0) {
      this.power = null;
      this.powerT = POWER_EVERY;
    }
  }

  // ---------- Mapa compartido ----------

  /** Posicion declarada por un cliente (lado server) o recibida de otro (lado cliente). */
  placeBird(id: number, px: number, py: number, dir: number): void {
    const b = this.birds[id];
    if (!b) return;
    b.walk += Math.min(1, Math.hypot(px - b.px, py - b.py));
    b.moving = Math.abs(px - Math.round(px)) + Math.abs(py - Math.round(py)) > 0.02;
    b.x = Math.floor(px);
    b.y = Math.floor(py);
    b.tx = Math.ceil(px);
    b.ty = Math.ceil(py);
    b.px = b.ox = px;
    b.py = b.oy = py;
    b.dir = dir;
  }

  /** Devuelve el hornero propio a una celda (reconexion). */
  resetBird(id: number, x: number, y: number): void {
    const b = this.birds[id];
    if (b) Object.assign(b, walker(x, y));
  }

  /** Aplica el barro del server, salvo donde lo propio todavia esta viajando. */
  applyMud(isMud: (i: number) => boolean): void {
    let n = 0;
    for (let i = 0; i < N; i++) {
      const c = this.cells[i];
      if (c !== FLOOR && c !== MUD) continue;
      const mud = isMud(i);
      if (mud === (c === MUD)) this.guess[i] = 0;
      else if (this.time >= this.guess[i]) {
        const x = i % COLS;
        const y = Math.floor(i / COLS);
        if (mud) {
          this.cells[i] = MUD;
          this.age[i] = 0;
          this.events.push({ t: "build", x, y, n: n++ });
        } else this.crack(x, y, n++);
      }
    }
  }

  /** Bichos recibidos: reusa los que ya habia para no perder el paso de las patas. */
  foeAt(i: number, kind: FoeKind): Foe {
    const f = this.foes[i];
    if (f && f.kind === kind) return f;
    return (this.foes[i] = this.makeFoe(kind, 0, 0));
  }

  /** El choque lo juzga cada uno contra lo que ve en su pantalla. */
  private touch(): void {
    const b = this.birds[this.me];
    if (!b || b.deadT > 0 || b.safeT > 0) return;
    if (!this.touched(b, HIT_DIST)) return;
    b.deadT = Infinity;
    this.events.push({ t: "die", x: b.px, y: b.py, bird: b.id });
  }

  touched(b: Bird, dist: number): boolean {
    return this.foes.some(
      (f) => f.mode !== "gone" && f.mode !== "spawn" && !this.asleep(f) && Math.hypot(b.px - f.px, b.py - f.py) < dist,
    );
  }

  private hits(): void {
    if (this.phase !== "play") return;
    for (const b of this.birds) {
      if (b.deadT > 0 || b.safeT > 0) continue;
      if (!this.touched(b, HIT_DIST)) continue;
      b.deadT = DEAD_TIME;
      this.lives--;
      this.combo = 0;
      this.events.push({ t: "die", x: b.px, y: b.py, bird: b.id });
      if (this.night) {
        this.night = false;
        this.timeLeft = NIGHT_RESPITE;
        this.foes = this.foes.filter((f) => f.kind !== "lechuza");
      }
      if (this.lives <= 0) {
        this.phase = "over";
        this.events.push({ t: "over" });
        return;
      }
    }
  }
}
