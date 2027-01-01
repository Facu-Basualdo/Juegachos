import {
  BASE_WIDTH,
  BLOCK_HEIGHT,
  GROW_FADE_FLOORS,
  GROW_MAX,
  GROW_MIN,
  MIN_OVERLAP,
  PERFECT_EPS,
  POINTS_FLOOR,
  POINTS_PERFECT,
  STREAK_TO_GROW,
  TRAVEL_BASE,
  TRAVEL_PER_LOST,
} from "./constants";
import { directionAt, makeMotion, offsetAt, type Motion } from "./motion";

/** Un bloque apoyado. `x` es el borde izquierdo; el centro de la base es x = 0. */
export interface Block {
  /** 0 = la base. El bloque ocupa de floor * BLOCK_HEIGHT para arriba. */
  floor: number;
  x: number;
  width: number;
  /** Bordes cortados con tijera (se dibujan rasgados). */
  tornL: boolean;
  tornR: boolean;
  perfect: boolean;
  /** Ancho recuperado a cada lado al encastrar; lo anima el dibujo. */
  grownL: number;
  grownR: number;
  /** Momento (reloj de la simulacion) en que se apoyo. */
  at: number;
}

export interface MovingBlock {
  floor: number;
  /** Borde izquierdo cuando esta justo arriba del de abajo. */
  homeX: number;
  width: number;
  motion: Motion;
  /** Segundos desde que aparecio. */
  t: number;
}

/** Pedazo que sobra (o el bloque entero, si erro). */
export interface Cut {
  floor: number;
  x: number;
  width: number;
  /** Lado de la torre por el que cae. */
  side: -1 | 1;
}

export interface DropOutcome {
  kind: "placed" | "perfect" | "miss";
  block: Block | null;
  cut: Cut | null;
  /** Desvio con signo respecto del bloque de abajo. */
  error: number;
  points: number;
  /** Ancho total recuperado. */
  grown: number;
}

/**
 * Reglas de la torre, sin dibujo ni sonido: el bloque que cruza, el encastre, el corte,
 * la racha y el puntaje. No depende de los fps: la posicion sale del tiempo (motion.ts).
 */
export class Tower {
  readonly blocks: Block[] = [];
  moving: MovingBlock | null = null;
  score = 0;
  streak = 0;
  bestStreak = 0;
  perfects = 0;
  clock = 0;

  constructor() {
    this.reset();
  }

  reset(): void {
    this.blocks.length = 0;
    this.blocks.push({
      floor: 0,
      x: -BASE_WIDTH / 2,
      width: BASE_WIDTH,
      tornL: false,
      tornR: false,
      perfect: false,
      grownL: 0,
      grownR: 0,
      at: -10,
    });
    this.moving = null;
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.perfects = 0;
    this.clock = 0;
  }

  /** Pisos apoyados, sin contar la base. */
  get floors(): number {
    return this.blocks.length - 1;
  }

  get top(): Block {
    return this.blocks[this.blocks.length - 1];
  }

  /** Larga el primer bloque (al terminar la cuenta). */
  begin(): void {
    this.spawn();
  }

  update(dt: number): void {
    this.clock += dt;
    if (this.moving) this.moving.t += dt;
  }

  movingX(): number {
    const m = this.moving;
    return m ? m.homeX + offsetAt(m.motion, m.t) : 0;
  }

  drop(): DropOutcome | null {
    const m = this.moving;
    if (!m) return null;
    const top = this.top;
    const error = offsetAt(m.motion, m.t);
    const x = m.homeX + error;
    this.moving = null;

    if (Math.abs(error) <= PERFECT_EPS) return this.placePerfect(m, top, error);

    const left = Math.max(x, top.x);
    const right = Math.min(x + m.width, top.x + top.width);
    const side = error > 0 ? 1 : -1;
    this.streak = 0;
    if (right - left < MIN_OVERLAP) {
      const cut: Cut = { floor: m.floor, x, width: m.width, side };
      return { kind: "miss", block: null, cut, error, points: 0, grown: 0 };
    }

    const block: Block = {
      floor: m.floor,
      x: left,
      width: right - left,
      tornL: side < 0,
      tornR: side > 0,
      perfect: false,
      grownL: 0,
      grownR: 0,
      at: this.clock,
    };
    const cut: Cut = side > 0
      ? { floor: m.floor, x: right, width: x + m.width - right, side }
      : { floor: m.floor, x, width: left - x, side };
    this.blocks.push(block);
    this.score += POINTS_FLOOR;
    this.spawn();
    return { kind: "placed", block, cut, error, points: POINTS_FLOOR, grown: 0 };
  }

  private placePerfect(m: MovingBlock, top: Block, error: number): DropOutcome {
    this.streak++;
    this.perfects++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);

    let grownL = 0;
    let grownR = 0;
    if (this.streak >= STREAK_TO_GROW) {
      // Crece para los dos lados sin salirse nunca de la base.
      const want = growFor(m.floor);
      const roomL = top.x + BASE_WIDTH / 2;
      const roomR = BASE_WIDTH / 2 - (top.x + top.width);
      grownL = Math.min(roomL, want / 2);
      grownR = Math.min(roomR, want - grownL);
      grownL = Math.min(roomL, want - grownR);
    }
    const block: Block = {
      floor: m.floor,
      x: top.x - grownL,
      width: top.width + grownL + grownR,
      tornL: false,
      tornR: false,
      perfect: true,
      grownL,
      grownR,
      at: this.clock,
    };
    this.blocks.push(block);
    const points = POINTS_FLOOR + POINTS_PERFECT;
    this.score += points;
    this.spawn();
    return { kind: "perfect", block, cut: null, error, points, grown: grownL + grownR };
  }

  private spawn(): void {
    const top = this.top;
    const floor = top.floor + 1;
    const amplitude = TRAVEL_BASE + (BASE_WIDTH - top.width) * TRAVEL_PER_LOST;
    this.moving = { floor, homeX: top.x, width: top.width, motion: makeMotion(floor, amplitude), t: 0 };
  }

  /** -1 / 1 segun para donde va el bloque; 0 si esta quieto en la punta. */
  movingDirection(): -1 | 0 | 1 {
    return this.moving ? directionAt(this.moving.motion, this.moving.t) : 0;
  }
}

/** Ancho que devuelve un perfecto con racha: se agota con la altura. */
export function growFor(floor: number): number {
  const k = Math.min(1, floor / GROW_FADE_FLOORS);
  return GROW_MAX + (GROW_MIN - GROW_MAX) * k;
}

/** Altura (unidades) a la que esta la base del bloque de ese piso. */
export function floorAltitude(floor: number): number {
  return floor * BLOCK_HEIGHT;
}
