import { CELL, CELLS, FLOORS_PER_LEVEL } from "../constants";
import { cellArc, type Danger, type FloorSpec, type PatternId } from "./floor";
import { Rng } from "./rng";

/** Angulo (en celdas) que separa el centro de la zona segura de su borde. */
const LANDING_EASY = 2.5;
const LANDING_HARD = 1.5;

/** 0 al principio, tiende a 1 sin llegar nunca: la torre siempre se pone mas brava. */
export function difficulty(index: number): number {
  return index / (index + 62);
}

/**
 * Arma la torre de a tandas de pisos ("patrones"), siempre en orden y con un PRNG
 * sembrado, asi la misma semilla da la misma torre.
 *
 * Reglas que cumple siempre:
 *  - todo piso tiene al menos un hueco de 2 celdas (30 grados);
 *  - la ZONA DE LLEGADA, lo que queda justo abajo del hueco anterior, no tiene puas
 *    ni se las cruza una que se mueve: caer derecho nunca mata;
 *  - abajo de un piso que gira (no se sabe por donde se sale) no hay puas;
 *  - una tira de puas mide 3 celdas (45 grados) como mucho y entre dos tiras queda
 *    lugar para picar.
 */
export class TowerGenerator {
  private readonly rng: Rng;
  private readonly floors = new Map<number, FloorSpec>();
  private built = 0;
  /** Centro del ultimo hueco, en celdas (puede ser fraccion). */
  private lane = CELLS / 2;
  private prevSpins = false;
  private queue: PatternId[] = [];
  private last: PatternId = "inicio";
  /** Estado del patron en curso. */
  private stepDir = 1;

  constructor(seed: number) {
    this.rng = new Rng(seed);
  }

  get(index: number): FloorSpec {
    while (this.built <= index) {
      const floor = this.build(this.built);
      this.floors.set(this.built, floor);
      this.built++;
    }
    return this.floors.get(index)!;
  }

  /** Olvida los pisos que ya no se ven (la torre no termina nunca). */
  forgetBefore(index: number): void {
    for (const key of this.floors.keys()) {
      if (key >= index) break;
      this.floors.delete(key);
    }
  }

  private build(index: number): FloorSpec {
    if (index === 0) {
      // Largada: el hueco queda atras, asi el primer movimiento es siempre girar.
      this.lane = CELLS / 2;
      return { index, pattern: "inicio", gaps: [cellArc(CELLS / 2 - 2.5, 5)], dangers: [], spin: 0 };
    }

    if (index % FLOORS_PER_LEVEL === 0) {
      this.queue.length = 0;
      this.queue.push("respiro");
    } else if (this.queue.length === 0) {
      this.pickPattern(index);
    }
    const pattern = this.queue.shift()!;
    const floor = this.make(index, pattern);
    this.last = pattern;
    this.prevSpins = floor.spin !== 0;
    return floor;
  }

  private pickPattern(index: number): void {
    const t = difficulty(index);
    const options: [PatternId, number, number, number][] = [
      // patron, desde que piso, peso, cuantos pisos dura
      ["simple", 0, 3, this.rng.int(1, 2)],
      ["tubo", 4, 2, this.rng.int(3, 4 + Math.round(t * 3))],
      ["escalera", 7, 2, this.rng.int(3, 5)],
      ["zigzag", 14, 1.3, this.rng.int(3, 4)],
      ["barrido", 18, 1 + 3 * t, this.rng.int(1, 2)],
      ["giro", 28, 0.6 + 2 * t, 1],
      ["ruleta", 55, 1.6 * t, 1],
    ];
    const open = options.filter(([id, from]) => index >= from && (id === "simple" || id !== this.last));
    let roll = this.rng.next() * open.reduce((sum, o) => sum + o[2], 0);
    let chosen = open[0];
    for (const o of open) {
      chosen = o;
      roll -= o[2];
      if (roll <= 0) break;
    }
    for (let i = 0; i < chosen[3]; i++) this.queue.push(chosen[0]);
    this.stepDir = this.rng.sign();
  }

  private make(index: number, pattern: PatternId): FloorSpec {
    const { rng } = this;
    const t = difficulty(index);
    const prevLane = this.lane;
    const starting = this.last !== pattern;

    let width = clamp(Math.round(5 - 2.6 * t + rng.range(-0.5, 0.5)), 2, 5);
    let lane: number;
    let dangerCount = index < 3 ? 0 : Math.floor(0.8 + 5.2 * t + rng.next());
    let spin = 0;
    let sweeps = 0;

    switch (pattern) {
      case "respiro":
        width = 6;
        dangerCount = 0;
        lane = prevLane + rng.sign() * rng.range(4, 9);
        break;
      case "tubo":
        // Huecos uno abajo del otro: se cae de largo y se junta racha.
        width = Math.max(width, 3);
        lane = starting ? this.farLane(prevLane) : prevLane + rng.int(-1, 1) * (t > 0.35 ? 1 : 0.5);
        break;
      case "escalera":
        // Cada hueco un escalon al costado: se encadena girando parejo.
        width = Math.max(width, 3);
        lane = starting ? this.farLane(prevLane) : prevLane + this.stepDir * (1.5 + t);
        break;
      case "zigzag":
        width = Math.max(width, 3);
        this.stepDir = -this.stepDir;
        lane = starting ? this.farLane(prevLane) : prevLane + this.stepDir * (2 + t);
        break;
      case "barrido":
        sweeps = 1 + (t > 0.5 && rng.chance(0.5) ? 1 : 0);
        dangerCount = Math.max(0, dangerCount - 1 - sweeps);
        lane = this.farLane(prevLane);
        break;
      case "giro":
        width = Math.max(width, 3);
        dangerCount = 0;
        spin = rng.sign() * rng.range(0.55, 0.75 + 0.5 * t);
        lane = this.farLane(prevLane);
        break;
      case "ruleta":
        // Gira con puas encima. Viene siempre despues de un piso que corta la caida
        // (farLane), se ve venir y gira despacio.
        width = Math.max(width, 3);
        dangerCount = t > 0.65 ? 2 : 1;
        spin = rng.sign() * rng.range(0.4, 0.5 + 0.3 * t);
        lane = this.farLane(prevLane);
        break;
      default:
        lane = this.farLane(prevLane);
    }
    if (this.prevSpins) dangerCount = sweeps = 0;

    const gapStart = lane - width / 2;
    this.lane = lane;
    const floor: FloorSpec = { index, pattern, gaps: [cellArc(gapStart, width)], dangers: [], spin };

    // Celdas donde no puede haber puas: el hueco y la zona de llegada. En la ruleta la
    // zona de llegada no existe (el anillo gira), pero un aire al lado del hueco si.
    const busy = new Array<boolean>(CELLS).fill(false);
    const flank = index < 30 ? 1 : 0;
    markBusy(busy, gapStart - flank, gapStart + width + flank);
    if (spin === 0) {
      const safe = LANDING_EASY + (LANDING_HARD - LANDING_EASY) * Math.min(1, t * 1.6);
      markBusy(busy, prevLane - safe, prevLane + safe);
    }

    for (let i = 0; i < sweeps; i++) this.addSweep(floor.dangers, busy, t);
    for (let i = 0; i < dangerCount; i++) this.addDanger(floor.dangers, busy, t);
    return floor;
  }

  /** Un carril lejos del anterior: corta la caida y obliga a girar. */
  private farLane(from: number): number {
    return from + this.rng.sign() * this.rng.range(5, 12);
  }

  private addDanger(dangers: Danger[], busy: boolean[], t: number): void {
    const size = clamp(1 + Math.floor(this.rng.next() * (1.3 + 2 * t)), 1, 3);
    const start = this.findRoom(busy, size);
    if (start < 0) return;
    dangers.push({ ...cellArc(start, size), amp: 0, freq: 0, phase: 0 });
    // Aire a los dos lados para poder picar entre dos tiras.
    const air = t > 0.55 ? 1 : 2;
    markBusy(busy, start - air, start + size + air);
  }

  /** Puas que van y vienen por un tramo libre, sin pisar nunca la zona de llegada. */
  private addSweep(dangers: Danger[], busy: boolean[], t: number): void {
    const size = t > 0.45 ? 2 : 1.5;
    for (let travel = 7; travel >= 4; travel--) {
      const start = this.findRoom(busy, travel);
      if (start < 0) continue;
      const amp = ((travel - size) / 2) * CELL;
      const speed = this.rng.range(1, 1.3) * (0.9 + 1.1 * t);
      dangers.push({
        center: cellArc(start, travel).center,
        half: (size * CELL) / 2,
        amp,
        freq: speed / amp,
        phase: this.rng.range(0, Math.PI * 2),
      });
      markBusy(busy, start - 1, start + travel + 1);
      return;
    }
  }

  /** Primera celda de un tramo libre de `size`, elegido al azar (-1 si no hay). */
  private findRoom(busy: boolean[], size: number): number {
    const from = this.rng.int(0, CELLS - 1);
    for (let k = 0; k < CELLS; k++) {
      const start = (from + k * 7) % CELLS;
      let free = true;
      for (let c = 0; c < size && free; c++) free = !busy[(start + c) % CELLS];
      if (free) return start;
    }
    return -1;
  }
}

function markBusy(busy: boolean[], from: number, to: number): void {
  for (let c = Math.floor(from + 1e-6); c < to - 1e-6; c++) {
    busy[((c % CELLS) + CELLS) % CELLS] = true;
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
