import { Course, type DebrisKind, type Gate } from "./Course";
import {
  CELL_REACH,
  COLLISION_TOLERANCE,
  DESPAWN_BEHIND,
  MAX_FIELDS,
  PLAYER_HALF_HEIGHT,
  PLAYER_HALF_WIDTH,
  PLAYER_Z,
  SPAWN_AHEAD,
} from "./constants";
import type { Layout } from "./layout";

/** Un campo del recorrido ya puesto en pantalla (x / y). Los objetos se reciclan. */
export interface Field {
  active: boolean;
  /** Cambia cada vez que el lugar se vuelve a usar: las vistas lo miran para rearmarse. */
  serial: number;
  time: number;
  distance: number;
  z: number;
  x: number;
  y: number;
  /** Medio ancho y medio alto del marco. */
  halfW: number;
  halfH: number;
  debris: DebrisKind;
  hasCell: boolean;
  cellX: number;
  cellY: number;
  passed: boolean;
}

export interface TrackEvents {
  /** La nave cruzo el campo por adentro del carril. */
  onPass(field: Field, gotCell: boolean): void;
  onHit(field: Field): void;
}

/**
 * Los campos que estan en pantalla. Cada uno tiene su distancia fija sobre el
 * recorrido y su `z` se calcula restando lo avanzado: no hay una posicion que se
 * vaya sumando, asi que la separacion no puede correrse.
 */
export class FieldTrack {
  readonly fields: Field[] = [];
  /** El proximo a cruzar (o el que mato), o null. */
  next: Field | null = null;

  private course = new Course(0);
  private pending: Gate = this.course.next();
  private layout: Layout;
  private serial = 0;

  constructor(layout: Layout) {
    this.layout = layout;
    for (let i = 0; i < MAX_FIELDS; i++) {
      this.fields.push({
        active: false, serial: 0, time: 0, distance: 0, z: 0, x: 0, y: 0, halfW: 0, halfH: 0,
        debris: "meteor", hasCell: false, cellX: 0, cellY: 0, passed: false,
      });
    }
  }

  reset(seed: number, layout: Layout): void {
    this.layout = layout;
    this.course = new Course(seed);
    this.pending = this.course.next();
    this.next = null;
    for (const f of this.fields) f.active = false;
  }

  /** Acomoda los campos para una distancia recorrida (negativa durante la cuenta). */
  advance(travelled: number): void {
    for (const f of this.fields) {
      if (!f.active) continue;
      f.z = PLAYER_Z - (f.distance - travelled);
      if (f.z > PLAYER_Z + DESPAWN_BEHIND) f.active = false;
    }
    while (this.pending.distance - travelled < SPAWN_AHEAD) {
      const slot = this.fields.find((f) => !f.active);
      if (!slot) break;
      this.place(slot, this.pending, travelled);
      this.pending = this.course.next();
    }
    this.pickNext();
  }

  /**
   * Resuelve los cruces entre `t - dt` y `t`. La posicion de la nave se interpola al
   * instante exacto del cruce: a 30 Hz se choca y se pasa igual que a 165.
   */
  resolve(t: number, dt: number, fromX: number, fromY: number, toX: number, toY: number, events: TrackEvents): void {
    while (this.next && this.next.time <= t) {
      const f = this.next;
      const k = dt > 0 ? Math.min(1, Math.max(0, 1 - (t - f.time) / dt)) : 1;
      const x = fromX + (toX - fromX) * k;
      const y = fromY + (toY - fromY) * k;
      const safe =
        Math.abs(x - f.x) + PLAYER_HALF_WIDTH <= f.halfW + COLLISION_TOLERANCE &&
        Math.abs(y - f.y) + PLAYER_HALF_HEIGHT <= f.halfH + COLLISION_TOLERANCE;
      if (!safe) {
        events.onHit(f);
        return;
      }
      const gotCell = f.hasCell && Math.abs(x - f.cellX) < CELL_REACH && Math.abs(y - f.cellY) < CELL_REACH;
      f.passed = true;
      if (gotCell) f.hasCell = false;
      this.pickNext();
      events.onPass(f, gotCell);
    }
  }

  private pickNext(): void {
    this.next = null;
    for (const f of this.fields) {
      if (f.active && !f.passed && (!this.next || f.distance < this.next.distance)) this.next = f;
    }
  }

  private place(f: Field, gate: Gate, travelled: number): void {
    const turned = this.layout.portrait;
    f.active = true;
    f.passed = false;
    f.serial = ++this.serial;
    f.time = gate.time;
    f.distance = gate.distance;
    f.z = PLAYER_Z - (gate.distance - travelled);
    f.x = turned ? gate.short : gate.long;
    f.y = turned ? gate.long : gate.short;
    f.halfW = (turned ? gate.freeShort : gate.freeLong) + PLAYER_HALF_WIDTH - COLLISION_TOLERANCE;
    f.halfH = (turned ? gate.freeLong : gate.freeShort) + PLAYER_HALF_HEIGHT - COLLISION_TOLERANCE;
    f.debris = gate.debris;
    f.hasCell = gate.hasCell;
    f.cellX = turned ? gate.cellShort : gate.cellLong;
    f.cellY = turned ? gate.cellLong : gate.cellShort;
  }
}
