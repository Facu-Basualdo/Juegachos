import { BALL_RADIUS, EDGE_FORGIVE, GEM_REACH, HOP_HEIGHT, MAX_BALL_X, POINTS_PER_GEM, SPRING_HEIGHT, STEER_SPEED } from "./constants";
import { Course, rowsPerHop } from "./Course";
import { tileX, type Gem, type Row, type Tile } from "./course.types";
import { distanceAt, hopTime } from "./pace";

/** Hacia donde maneja el jugador: un sentido (-1/0/1) o un punto al que ir. */
export interface Steering {
  dir: number;
  /** Destino lateral del mouse o el dedo; null si se maneja con el teclado. */
  target: number | null;
}

export interface RunEvents {
  onLand(tile: Tile, row: Row): void;
  onGem(gem: Gem): void;
  /** `thorn` es la zarza que pincho, o null si cayo al vacio. */
  onDie(thorn: Tile | null): void;
}

/** Lo que hay debajo de `x` en una fila: isla firme, zarza o nada. */
export function tileUnder(row: Row, x: number, t: number): Tile | null {
  let best: Tile | null = null;
  let bestGap = Infinity;
  for (const tile of row.tiles) {
    if (tile.brokenAt >= 0) continue;
    const thorn = tile.kind === "zarza";
    // La zarza perdona al reves: para pincharse hay que caerle bien encima.
    const gap = Math.abs(x - tileX(tile, t)) - tile.half - (thorn ? 0 : EDGE_FORGIVE);
    if (gap <= 0 && (best === null || (best.kind === "zarza" && !thorn) || (gap < bestGap && !thorn))) {
      best = tile;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * Una partida, sin nada de dibujo: el tiempo manda el avance y el jugador solo elige
 * `x`. Integra hasta el segundo exacto de cada aterrizaje y de cada gema, asi el
 * resultado no depende de los fps.
 */
export class Run {
  readonly course: Course;
  elapsed = 0;
  x = 0;
  gems = 0;
  alive = true;
  /** Salto en curso: de donde a donde y cuando. */
  hopFrom = 0;
  hopTo: number;
  from: Row;
  to: Row;
  spring = false;

  private readonly events: RunEvents;

  constructor(seed: number, events: RunEvents) {
    this.course = new Course(seed);
    this.events = events;
    this.from = this.course.row(0)!;
    this.to = this.course.row(1)!;
    this.hopTo = this.to.t;
  }

  get distance(): number {
    return distanceAt(this.elapsed);
  }

  /** Metros de la ultima isla pisada: lo que suma (caerse no da metros). */
  get metres(): number {
    return Math.floor(this.from.z);
  }

  get score(): number {
    return this.metres + this.gems * POINTS_PER_GEM;
  }

  /** Avance del salto en curso, 0..1. */
  get phase(): number {
    return (this.elapsed - this.hopFrom) / (this.hopTo - this.hopFrom);
  }

  /** Altura maxima del salto en curso: los saltos cortos son mas bajos. */
  get apex(): number {
    if (this.spring) return SPRING_HEIGHT;
    return HOP_HEIGHT * Math.pow((this.hopTo - this.hopFrom) / hopTime(0), 0.9);
  }

  /** Altura del centro de la bola. */
  get y(): number {
    const p = this.phase;
    return BALL_RADIUS + this.apex * 4 * p * (1 - p);
  }

  advance(dt: number, steer: Steering): void {
    let left = dt;
    while (left > 0 && this.alive) {
      const step = Math.min(left, this.hopTo - this.elapsed);
      const x0 = this.x;
      this.move(step, steer);
      this.collect(this.elapsed, this.elapsed + step, x0);
      this.elapsed += step;
      left -= step;
      if (this.hopTo - this.elapsed < 1e-6) this.land();
    }
    this.course.ensure(this.elapsed + 11);
  }

  private move(dt: number, steer: Steering): void {
    const max = STEER_SPEED * dt;
    let x = this.x;
    if (steer.dir !== 0) x += steer.dir * max;
    else if (steer.target !== null) x += Math.max(-max, Math.min(max, steer.target - x));
    this.x = Math.max(-MAX_BALL_X, Math.min(MAX_BALL_X, x));
  }

  /** Gemas del tramo (t0, t1]. Las de la fila de llegada incluyen las del aire. */
  private collect(t0: number, t1: number, x0: number): void {
    for (const gem of this.to.gems) {
      if (gem.taken || gem.t <= t0 || gem.t > t1 + 1e-6) continue;
      const k = t1 > t0 ? (gem.t - t0) / (t1 - t0) : 1;
      const x = x0 + (this.x - x0) * k;
      const gx = gem.tile ? tileX(gem.tile, gem.t) : gem.x;
      // Las del aire son del que salto desde el hongo, no del que va por abajo.
      if (Math.abs(x - gx) > GEM_REACH || (gem.tile === null && !this.spring)) continue;
      if (gem.tile && gem.tile.brokenAt >= 0) continue;
      gem.taken = true;
      this.gems++;
      this.events.onGem(gem);
    }
  }

  private land(): void {
    const row = this.to;
    const tile = tileUnder(row, this.x, row.t);
    if (!tile || tile.kind === "zarza") {
      this.alive = false;
      this.events.onDie(tile);
      return;
    }
    tile.landedAt = row.t;
    const next = this.course.row(row.index + 1)!;
    if (tile.column >= 0) {
      tile.brokenAt = row.t;
      for (const b of next.tiles) if (b.column === tile.column) b.brokenAt = row.t;
    }
    this.from = row;
    this.spring = tile.kind === "hongo";
    this.to = this.course.row(row.index + rowsPerHop(tile))!;
    this.hopFrom = row.t;
    this.hopTo = this.to.t;
    this.course.prune(row.index);
    this.events.onLand(tile, row);
  }
}
