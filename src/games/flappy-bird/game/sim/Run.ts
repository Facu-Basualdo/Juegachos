import {
  CAP_HEIGHT,
  COLUMN_BODY,
  COLUMN_WIDTH,
  FLAP_VELOCITY,
  FLOOR_Y,
  FRUIT_POINTS,
  FRUIT_REACH,
  GRAVITY,
  HIT_RADIUS,
  START_Y,
  STEP,
} from "../constants";
import { Course, centerAt, type Column, type Fruit } from "./Course";
import { speedAt } from "./pace";

/** Lo que paso en un paso, para que el juego le ponga sonido y pintura. */
export interface RunEvents {
  onPass(column: Column): void;
  onFruit(fruit: Fruit): void;
  onCrash(what: "columna" | "suelo"): void;
}

/** Que tan lejos se mantiene el recorrido armado (alcanza para una pantalla muy ancha). */
const AHEAD = 1500;
const BEHIND = 2200;

/**
 * Una partida, sin dibujar nada: pajaro, recorrido, choques y puntaje a paso fijo. El
 * pajaro esta siempre en la distancia `dist`; la pantalla decide donde lo pone. Guarda el
 * paso anterior para que el dibujo interpole.
 */
export class Run {
  readonly course: Course;
  y = START_Y;
  v = 0;
  dist = 0;
  time = 0;
  speed = speedAt(0);
  prevY = START_Y;
  prevDist = 0;
  prevTime = 0;
  passed = 0;
  fruits = 0;
  score = 0;
  over = false;

  constructor(seed: number) {
    this.course = new Course(seed);
    this.course.update(-BEHIND, AHEAD);
  }

  flap(): void {
    if (!this.over) this.v = FLAP_VELOCITY;
  }

  step(events: RunEvents): void {
    this.prevY = this.y;
    this.prevDist = this.dist;
    this.prevTime = this.time;
    if (this.over) return;

    this.time += STEP;
    this.speed += (speedAt(this.passed) - this.speed) * (1 - Math.exp(-1.5 * STEP));
    this.dist += this.speed * STEP;
    this.v += GRAVITY * STEP;
    this.y += this.v * STEP;
    // El techo es de nubes: frena, no mata.
    if (this.y < HIT_RADIUS) {
      this.y = HIT_RADIUS;
      this.v = Math.max(this.v, 0);
    }
    this.course.update(this.dist - BEHIND, this.dist + AHEAD);

    for (const fruit of this.course.fruits) {
      if (fruit.taken) continue;
      const dx = fruit.x - this.dist;
      if (dx > FRUIT_REACH) break;
      const dy = fruit.y - this.y;
      if (dx * dx + dy * dy < FRUIT_REACH * FRUIT_REACH) {
        fruit.taken = true;
        this.fruits++;
        this.score += FRUIT_POINTS;
        events.onFruit(fruit);
      }
    }

    for (const column of this.course.columns) {
      if (column.passed) continue;
      if (column.x > this.dist + HIT_RADIUS) break;
      if (this.hits(column)) {
        this.over = true;
        events.onCrash("columna");
        return;
      }
      if (this.clears(column)) {
        column.passed = true;
        this.passed++;
        this.score++;
        events.onPass(column);
      }
    }

    if (this.y >= FLOOR_Y - HIT_RADIUS) {
      this.y = FLOOR_Y - HIT_RADIUS;
      this.over = true;
      events.onCrash("suelo");
    }
  }

  /** Ya no la puede tocar: el circulo entero quedo del otro lado. */
  private clears(c: Column): boolean {
    return c.x + COLUMN_WIDTH < this.dist - HIT_RADIUS;
  }

  /** Cuerpo y tapa por separado: choca exactamente lo que se ve. */
  private hits(c: Column): boolean {
    const mid = centerAt(c, this.time);
    const top = mid - c.gap / 2;
    const bottom = mid + c.gap / 2;
    const body = c.x + (COLUMN_WIDTH - COLUMN_BODY) / 2;
    return (
      this.touches(c.x, top - CAP_HEIGHT, COLUMN_WIDTH, CAP_HEIGHT) ||
      this.touches(c.x, bottom, COLUMN_WIDTH, CAP_HEIGHT) ||
      this.touches(body, -2000, COLUMN_BODY, 2000 + top) ||
      this.touches(body, bottom, COLUMN_BODY, 2000)
    );
  }

  private touches(rx: number, ry: number, rw: number, rh: number): boolean {
    const dx = this.dist - Math.max(rx, Math.min(this.dist, rx + rw));
    const dy = this.y - Math.max(ry, Math.min(this.y, ry + rh));
    return dx * dx + dy * dy < HIT_RADIUS * HIT_RADIUS;
  }
}
