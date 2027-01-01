import {
  CELL_CHANCE,
  CELL_MIN_GAP,
  CELL_OFFSET,
  FIELD_HALF_LONG,
  FIELD_HALF_SHORT,
  FIRST_GATE_TIME,
  LANE_EDGE_PADDING,
  PLAYER_HALF_WIDTH,
} from "./constants";
import { clamp } from "./mathUtils";
import { distanceAt, freeLongAt, freeShortAt, intervalAt, pressureAt } from "./Pace";
import { Rng } from "./Rng";
import { reachIn } from "./shipMotion";

export type DebrisKind = "meteor" | "ice" | "debris";
export type SegmentKind = "largada" | "respiro" | "slalom" | "oleaje" | "escalera" | "espiral" | "tunel" | "salto";

/** Un campo del recorrido: cuando llega y donde tiene el carril libre. */
export interface Gate {
  index: number;
  /** Segundo de la corrida en el que la nave lo cruza, y su distancia desde la largada. */
  time: number;
  distance: number;
  interval: number;
  /** Centro del carril en el eje largo y en el corto. */
  long: number;
  short: number;
  /** Lo que puede correrse el CENTRO de la nave para cada lado sin chocar. */
  freeLong: number;
  freeShort: number;
  /** Celda de energia adentro del carril, corrida del centro hacia el borde. Opcional. */
  hasCell: boolean;
  cellLong: number;
  cellShort: number;
  segment: SegmentKind;
  segmentIndex: number;
  debris: DebrisKind;
}

interface SegmentSpec {
  /** Cantidad de campos, minimo y maximo. */
  length: [number, number];
  /** Multiplicadores sobre el intervalo y el carril del momento. */
  interval: number;
  width: number;
}

const SEGMENTS: Record<SegmentKind, SegmentSpec> = {
  largada: { length: [3, 3], interval: 1, width: 1.1 },
  respiro: { length: [2, 3], interval: 1.12, width: 1.4 },
  slalom: { length: [5, 7], interval: 1, width: 1 }, // de lado a lado
  oleaje: { length: [4, 6], interval: 1, width: 1 }, // lo mismo, arriba y abajo
  escalera: { length: [4, 6], interval: 0.94, width: 1 }, // siempre para el mismo lado
  espiral: { length: [6, 8], interval: 1, width: 1 }, // vueltas alrededor del eje
  tunel: { length: [6, 9], interval: 0.76, width: 0.84 }, // angosto y seguido, casi derecho
  salto: { length: [2, 3], interval: 1.28, width: 1 }, // de una punta a la otra
};

const ACTION: SegmentKind[] = ["slalom", "oleaje", "escalera", "espiral", "tunel", "salto"];
const DEBRIS: DebrisKind[] = ["meteor", "ice", "debris"];

/**
 * Genera el recorrido por SECUENCIAS, no por saltos sueltos: cada una tiene una idea
 * (slalom, escalera, tunel...), un ritmo parejo y un solo tipo de objeto, asi se
 * aprende y se anticipa. Salen de una bolsa mezclada (no se repite ninguna hasta
 * pasar por todas) y cada dos hay un respiro.
 *
 * Regla que ninguna secuencia puede romper: el carril se corre como mucho lo que la
 * nave alcanza con margen humano (`reachIn`), aunque haya cruzado el anterior por el
 * borde de mas lejos y a fondo para el otro lado. Modulo puro: sin Three ni DOM.
 */
export class Course {
  private readonly rng: Rng;
  private bag: SegmentKind[] = [];
  private segment: SegmentKind = "largada";
  private segmentIndex = 0;
  private remaining = SEGMENTS.largada.length[0];
  private step = 0;
  private sinceRest = 0;
  private sinceCell = 0;
  private debris: DebrisKind;

  /** Parametros sorteados al abrir la secuencia. */
  private dir = 1;
  private axisLong = true;
  private drift = 0;
  private angle = 0;
  private anchor = 0;

  private index = 0;
  private time = 0;
  private long = 0;
  private short = 0;
  private freeLong = 0;
  private freeShort = 0;
  /** Scratch del destino que pide la secuencia. */
  private wantLong = 0;
  private wantShort = 0;

  constructor(seed: number) {
    this.rng = new Rng(seed);
    this.debris = DEBRIS[this.rng.int(0, 2)];
  }

  next(): Gate {
    if (this.remaining === 0) this.openSegment();
    const spec = SEGMENTS[this.segment];
    const first = this.index === 0;
    const interval = first ? FIRST_GATE_TIME : intervalAt(this.time) * spec.interval;
    const time = this.time + interval;

    const freeLong = freeLongAt(time) * spec.width;
    const freeShort = freeShortAt(time) * spec.width;
    const rangeLong = FIELD_HALF_LONG - LANE_EDGE_PADDING - PLAYER_HALF_WIDTH - freeLong;
    const rangeShort = FIELD_HALF_SHORT - LANE_EDGE_PADDING - PLAYER_HALF_WIDTH - freeShort;

    const reach = reachIn(interval);
    this.plan(reach * pressureAt(time), rangeLong, rangeShort);

    // Al pasar de un carril ancho a uno angosto, parte del alcance se va en entrar.
    const maxLong = Math.max(0, reach - Math.max(0, this.freeLong - freeLong));
    const maxShort = Math.max(0, reach - Math.max(0, this.freeShort - freeShort));
    const prevLong = this.long;
    this.long = clamp(clamp(this.wantLong, -rangeLong, rangeLong), this.long - maxLong, this.long + maxLong);
    this.short = clamp(clamp(this.wantShort, -rangeShort, rangeShort), this.short - maxShort, this.short + maxShort);
    this.freeLong = freeLong;
    this.freeShort = freeShort;
    this.time = time;
    this.remaining--;
    this.step++;

    // La celda va del lado de MAS LEJOS segun de donde se viene: agarrarla es pasarse
    // del centro, gastar tiempo y quedar cerca del borde. Nunca es obligatoria.
    const hasCell = this.segment !== "largada" && ++this.sinceCell >= CELL_MIN_GAP && this.rng.next() < CELL_CHANCE;
    if (hasCell) this.sinceCell = 0;
    const away = Math.sign(this.long - prevLong) || 1;

    return {
      index: this.index++,
      time,
      distance: distanceAt(time),
      interval,
      long: this.long,
      short: this.short,
      freeLong,
      freeShort,
      hasCell,
      cellLong: this.long + away * freeLong * CELL_OFFSET,
      cellShort: this.short,
      segment: this.segment,
      segmentIndex: this.segmentIndex,
      debris: this.debris,
    };
  }

  private openSegment(): void {
    const { rng } = this;
    if (this.sinceRest >= 2) {
      this.segment = "respiro";
      this.sinceRest = 0;
    } else {
      if (this.bag.length === 0) {
        this.bag = rng.shuffle(ACTION.slice());
        // La bolsa nueva no puede arrancar con la que cerro la anterior.
        if (this.bag[this.bag.length - 1] === this.segment) this.bag.unshift(this.bag.pop()!);
      }
      this.segment = this.bag.pop()!;
      this.sinceRest++;
    }
    const [min, max] = SEGMENTS[this.segment].length;
    this.remaining = rng.int(min, max);
    this.step = 0;
    this.segmentIndex++;
    this.debris = DEBRIS[(DEBRIS.indexOf(this.debris) + rng.int(1, 2)) % 3];
    this.dir = rng.sign();
    this.axisLong = rng.next() < 0.4;
    this.drift = rng.range(-0.3, 0.3);
    this.angle = Math.atan2(this.short, this.long);
    this.anchor = this.segment === "oleaje" ? this.short : this.long;
  }

  /** Destino de la secuencia para este campo. `jump` es el salto que toca pedir ahora. */
  private plan(jump: number, rangeLong: number, rangeShort: number): void {
    const { rng } = this;
    this.wantLong = this.long;
    this.wantShort = this.short;
    switch (this.segment) {
      case "largada":
        this.wantLong = this.index === 0 ? 0 : this.long + rng.range(-1, 1) * jump * 0.8;
        this.wantShort = this.index === 0 ? 0 : this.short + rng.range(-1, 1) * jump * 0.6;
        break;
      case "respiro":
        this.wantLong = this.long * 0.6 + rng.range(-1, 1) * jump * 0.3;
        this.wantShort = this.short * 0.6 + rng.range(-1, 1) * jump * 0.3;
        break;
      case "slalom": {
        const half = Math.min(jump / 2, rangeLong);
        const center = clamp(this.anchor, half - rangeLong, rangeLong - half);
        this.wantLong = center + this.zigzag() * half;
        this.wantShort = this.short + this.drift * jump;
        break;
      }
      case "oleaje": {
        const half = Math.min(jump / 2, rangeShort);
        const center = clamp(this.anchor, half - rangeShort, rangeShort - half);
        this.wantShort = center + this.zigzag() * half;
        this.wantLong = this.long + this.drift * jump;
        break;
      }
      case "escalera": {
        const pos = this.axisLong ? this.long : this.short;
        const range = this.axisLong ? rangeLong : rangeShort;
        const stride = jump * 0.72;
        // Al llegar al borde da la vuelta en vez de quedarse pegada.
        if (pos + this.dir * stride * 0.6 > range || pos + this.dir * stride * 0.6 < -range) this.dir = -this.dir;
        const main = pos + this.dir * stride;
        const side = rng.range(-1, 1) * jump * 0.35;
        if (this.axisLong) {
          this.wantLong = main;
          this.wantShort = this.short + side;
        } else {
          this.wantShort = main;
          this.wantLong = this.long + side;
        }
        break;
      }
      case "espiral": {
        const turn = 1.15;
        const radius = Math.min(rangeShort, jump / (2 * Math.sin(turn / 2)));
        this.angle += this.dir * turn;
        this.wantLong = Math.cos(this.angle) * radius * 1.15;
        this.wantShort = Math.sin(this.angle) * radius;
        break;
      }
      case "tunel":
        this.wantLong = this.long + this.dir * jump * rng.range(0.15, 0.6);
        this.wantShort = this.short + rng.range(-1, 1) * jump * 0.45;
        if (Math.abs(this.wantLong) > rangeLong * 0.85 || rng.next() < 0.25) this.dir = -this.dir;
        break;
      case "salto":
        this.wantLong = -Math.sign(this.long || this.dir) * rangeLong * rng.range(0.55, 1);
        this.wantShort = -Math.sign(this.short || this.dir) * rangeShort * rng.range(0.3, 0.9);
        this.wantLong = clamp(this.wantLong, this.long - jump, this.long + jump);
        this.wantShort = clamp(this.wantShort, this.short - jump, this.short + jump);
        break;
    }
  }

  private zigzag(): number {
    return this.step % 2 === 0 ? this.dir : -this.dir;
  }
}
