import {
  BIRD_RADIUS,
  COLUMN_MARGIN,
  COLUMN_WIDTH,
  FIRST_COLUMN,
  FLOOR_Y,
  FRUIT_CHANCE,
  FRUIT_RADIUS,
  STAGE_COLUMNS,
} from "../constants";
import { gapAt, maxDelta, spacingAt, speedAt } from "./pace";
import { between, makeRng, sign, type Rng } from "./rng";

/** Tramos con caracter. `libre` es el juego de siempre; el resto entra de a uno. */
export type Section = "libre" | "escalera" | "vaiven" | "pares" | "zigzag" | "respiro";

export interface Column {
  index: number;
  section: Section;
  /** Borde izquierdo, en distancia recorrida. */
  x: number;
  /** Centro del hueco en reposo. */
  center: number;
  gap: number;
  /** Vaiven vertical (0 = quieta). */
  amp: number;
  period: number;
  phase: number;
  passed: boolean;
}

export interface Fruit {
  x: number;
  y: number;
  stage: number;
  taken: boolean;
}

interface Spec {
  section: Section;
  /** Multiplica la separacion normal, o la fija en unidades (`dx`). */
  space?: number;
  dx?: number;
  /** Cambio de altura pedido, como fraccion del maximo volable; sin el, al azar. */
  delta?: number;
  /** Cambio de altura en unidades. */
  step?: number;
  gapBonus?: number;
  amp?: number;
}

/** El orden en que se presenta cada cosa; despues se sortea de una bolsa. */
const INTRO: Section[] = [
  "libre",
  "escalera",
  "respiro",
  "libre",
  "vaiven",
  "respiro",
  "libre",
  "pares",
  "respiro",
  "zigzag",
  "respiro",
];
/** Cambio de altura de las primeras columnas, y cuanto crece por columna. */
const WARMUP_DELTA = 60;
const WARMUP_GROWTH = 9;
const BAG: Section[] = ["escalera", "vaiven", "pares", "zigzag", "libre"];

export const centerAt = (c: Column, time: number): number =>
  c.amp === 0 ? c.center : c.center + c.amp * Math.sin((time / c.period) * Math.PI * 2 + c.phase);

/**
 * Genera el recorrido columna por columna. Puro: depende solo de la semilla, asi en una
 * sala todos vuelan el mismo.
 */
export class Course {
  readonly columns: Column[] = [];
  readonly fruits: Fruit[] = [];
  private readonly rng: Rng;
  private readonly queue: Spec[] = [];
  private bag: Section[] = [];
  private sections = 0;
  private count = 0;
  private last: Column | null = null;

  constructor(seed: number) {
    this.rng = makeRng(seed);
  }

  /** Crea lo que falte hasta `ahead` y suelta lo que quedo atras de `behind`. */
  update(behind: number, ahead: number): void {
    while (!this.last || this.last.x < ahead) this.addColumn();
    while (this.columns.length > 0 && this.columns[0].x < behind) this.columns.shift();
    while (this.fruits.length > 0 && this.fruits[0].x < behind) this.fruits.shift();
  }

  private addColumn(): void {
    if (this.queue.length === 0) this.pushSection();
    const spec = this.queue.shift()!;
    const n = this.count++;
    const prev = this.last;
    const gap = gapAt(n) + (spec.gapBonus ?? 0);
    const amp = spec.amp ?? 0;
    const dx = spec.dx ?? spacingAt(n) * (spec.space ?? 1);
    const lo = COLUMN_MARGIN + gap / 2 + amp;
    const hi = FLOOR_Y - COLUMN_MARGIN - gap / 2 - amp;

    let center: number;
    if (!prev) {
      center = FLOOR_Y * 0.5;
    } else {
      // Las columnas que se mueven gastan parte del cambio de altura posible.
      const limit = Math.max(20, maxDelta(dx, speedAt(n)) - (amp + prev.amp) * 0.8);
      // Las primeras presentan el aleteo casi a la misma altura y se abren de a poco.
      const reach = Math.min(limit, WARMUP_DELTA + n * WARMUP_GROWTH);
      const wanted = spec.step ?? (spec.delta ?? this.freeDelta()) * reach;
      const delta = Math.max(-limit, Math.min(limit, wanted));
      center = prev.center + delta;
      // Si el pedido se sale del cielo, rebota para el otro lado en vez de pegarse al borde.
      if (center < lo || center > hi) center = prev.center - delta;
      center = Math.max(lo, Math.min(hi, center));
    }

    const column: Column = {
      index: n,
      section: spec.section,
      x: prev ? prev.x + dx : FIRST_COLUMN,
      center,
      gap,
      amp,
      period: between(this.rng, 3.4, 4.4),
      phase: this.rng() * Math.PI * 2,
      passed: false,
    };
    this.columns.push(column);
    this.last = column;
    if (prev) this.addFruits(prev, column);
  }

  /** Un cambio de altura al azar que evita quedarse siempre en el mismo lugar. */
  private freeDelta(): number {
    return sign(this.rng) * between(this.rng, 0.22, 1);
  }

  private pushSection(): void {
    const section = this.nextSection();
    const late = this.count > 45;
    const dir = this.last && this.last.center > FLOOR_Y * 0.47 ? -1 : 1;
    const add = (spec: Omit<Spec, "section">): void => void this.queue.push({ section, ...spec });
    switch (section) {
      case "libre": {
        const total = this.sections === 1 ? 6 : 3;
        for (let i = 0; i < total; i++) add({});
        break;
      }
      case "escalera": {
        // Cuatro escalones parejos hacia el lado con mas cielo.
        const step = between(this.rng, 56, 72) * dir;
        for (let i = 0; i < 4; i++) add({ space: i === 0 ? 1 : 0.88, step, amp: late ? 14 : 0 });
        break;
      }
      case "vaiven": {
        for (let i = 0; i < 3; i++)
          add({ space: 1.1, delta: sign(this.rng) * between(this.rng, 0.1, 0.7), gapBonus: 8, amp: late ? 40 : 30 });
        break;
      }
      case "pares": {
        for (let i = 0; i < 2; i++) {
          add({ space: 1.22, delta: this.freeDelta() * 0.8, gapBonus: 10 });
          add({ dx: COLUMN_WIDTH + 58, step: sign(this.rng) * between(this.rng, 8, 26), gapBonus: 10 });
        }
        break;
      }
      case "zigzag": {
        for (let i = 0; i < 4; i++) add({ space: 1.04, delta: (i % 2 === 0 ? dir : -dir) * 0.82 });
        break;
      }
      case "respiro":
        add({ space: 1.5, delta: between(this.rng, -0.35, 0.35), gapBonus: 30 });
        break;
    }
  }

  private nextSection(): Section {
    const i = this.sections++;
    if (i < INTRO.length) return INTRO[i];
    // Despues de la presentacion: un tramo sorteado, un respiro, y asi.
    if ((i - INTRO.length) % 2 === 1) return "respiro";
    if (this.bag.length === 0) {
      this.bag = [...BAG];
      for (let k = this.bag.length - 1; k > 0; k--) {
        const j = Math.floor(this.rng() * (k + 1));
        [this.bag[k], this.bag[j]] = [this.bag[j], this.bag[k]];
      }
    }
    return this.bag.pop()!;
  }

  /** Frutas: siempre fuera de la linea comoda, nunca obligatorias. */
  private addFruits(prev: Column, col: Column): void {
    const stage = Math.floor(col.index / STAGE_COLUMNS);
    const from = prev.x + COLUMN_WIDTH;
    const free = col.x - from;
    const roll = this.rng();
    const side = sign(this.rng);

    if (col.section === "respiro") {
      // Tres en arco, del alto de un aleteo.
      const y = (prev.center + col.center) / 2;
      for (let i = 0; i < 3; i++) {
        this.fruits.push({
          x: from + free * (0.34 + i * 0.18),
          y: y - (i === 1 ? 46 : 0),
          stage,
          taken: false,
        });
      }
      return;
    }
    if (col.index < 2 || roll > FRUIT_CHANCE) return;
    if (roll < FRUIT_CHANCE * 0.5 && col.amp === 0) {
      // Pegada a un borde del hueco: para comerla hay que volar fino.
      const off = col.gap / 2 - BIRD_RADIUS - FRUIT_RADIUS - 2;
      this.fruits.push({ x: col.x + COLUMN_WIDTH / 2, y: col.center + side * off, stage, taken: false });
    } else if (free > 140) {
      // A mitad de camino, corrida de la recta entre los dos huecos.
      const y = (prev.center + col.center) / 2 + side * between(this.rng, 45, 80);
      this.fruits.push({
        x: from + free * 0.5,
        y: Math.max(50, Math.min(FLOOR_Y - 50, y)),
        stage,
        taken: false,
      });
    }
  }
}
