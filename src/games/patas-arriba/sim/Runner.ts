import {
  BUFFER_STEPS,
  CAT_H,
  CAT_HALF_W,
  COYOTE_STEPS,
  FALL_MAX,
  FLOOR_Y,
  GRAVITY,
  HEAD_FORGIVE,
  LIP,
  SUB,
  VOID_Y,
} from "./constants.ts";
import type { Course } from "./Course.ts";
import { xAt } from "./track.ts";

export const ALIVE = 0;
/** Choco algo de frente (o los pinches). */
export const DEAD_CRASH = 1;
/** Se cayo al vacio, por arriba o por abajo. */
export const DEAD_VOID = 2;

const H = CAT_H * SUB;
const HALF_W = CAT_HALF_W * SUB;
const LIP_SUB = LIP * SUB;
const HEAD_SUB = HEAD_FORGIVE * SUB;
/** Holgura al aterrizar: lo que una plataforma movil puede correrse en un paso. */
const LAND_SLACK = 3 * SUB;

/**
 * Un gato corriendo. Es la MISMA clase para el jugador propio, para cada rival
 * reconstruido desde la red y para el bot que valida los recorridos.
 *
 * Metodo (SIMULATION_ARCHITECTURE.md, "Endless Runner"): cinematica analitica de
 * proyectil a paso fijo + maquina de estados jerarquica. Vivo se divide en
 * apoyado (`on >= 0`) y en el aire; muerto anula todo lo demas.
 *
 * `y` son las PATAS. Con gravedad hacia abajo (`dir` = 1) el cuerpo va de `y - H`
 * a `y`; con gravedad hacia arriba, de `y` a `y + H`.
 */
export class Runner {
  n = 0;
  y = FLOOR_Y * SUB;
  vy = 0;
  dir = 1;
  /** Indice del solido donde esta apoyado, o -1 en el aire. */
  on = -1;
  coyote = 0;
  buffer = 0;
  dead = ALIVE;
  /** Paso de la ultima inversion y del ultimo aterrizaje: para animar. */
  flipStep = -1000;
  landStep = -1000;
  /** Con cuanta velocidad cayo la ultima vez. */
  landVy = 0;
  private chunk = 0;
  private readonly course: Course;

  constructor(course: Course) {
    this.course = course;
  }

  reset(): void {
    this.n = 0;
    this.y = FLOOR_Y * SUB;
    this.vy = 0;
    this.dir = 1;
    this.on = 0;
    this.coyote = 0;
    this.buffer = 0;
    this.dead = ALIVE;
    this.flipStep = -1000;
    this.landStep = -1000;
    this.landVy = 0;
    this.chunk = 0;
  }

  copyFrom(o: Runner): void {
    this.n = o.n;
    this.y = o.y;
    this.vy = o.vy;
    this.dir = o.dir;
    this.on = o.on;
    this.coyote = o.coyote;
    this.buffer = o.buffer;
    this.dead = o.dead;
    this.flipStep = o.flipStep;
    this.landStep = o.landStep;
    this.landVy = o.landVy;
    this.chunk = o.chunk;
  }

  get canFlip(): boolean {
    return this.on >= 0 || this.coyote > 0;
  }

  /**
   * Avanza un paso. `press` = el jugador apreto en este paso. Devuelve true si
   * la gravedad se invirtio (que puede ser varios pasos despues de apretar, por
   * el margen). Ese numero de paso es lo unico que viaja por la red: repetirlo
   * como `press` en otro Runner da exactamente la misma partida.
   */
  step(press: boolean): boolean {
    if (this.dead !== ALIVE) return false;
    const n = ++this.n;
    this.course.ensure(n + 60);

    let flipped = false;
    if (press) this.buffer = BUFFER_STEPS + 1;
    if (this.buffer > 0) {
      if (this.on >= 0 || this.coyote > 0) {
        // Las patas pasan a estar donde estaba la cabeza: el cuerpo no salta.
        this.y -= this.dir * H;
        this.dir = -this.dir;
        this.vy = 0;
        this.on = -1;
        this.coyote = 0;
        this.buffer = 0;
        this.flipStep = n;
        flipped = true;
      } else this.buffer--;
    }

    const x = xAt(n);
    const left = x - HALF_W;
    const right = x + HALF_W;
    this.chunk = this.course.chunkAt(Math.floor(left / SUB), this.chunk);

    if (this.on >= 0) this.followGround(left, right);
    if (this.on < 0) this.fall(left, right);
    this.collide(left, right);
    if (this.dead === ALIVE && (this.y > VOID_Y * SUB || this.y < -VOID_Y * SUB)) this.dead = DEAD_VOID;
    return flipped;
  }

  /** Superficie del solido `i` que mira a las patas, en este paso. */
  private surface(i: number): number {
    const c = this.course;
    return (this.dir > 0 ? c.y0[i] : c.y1[i]) * SUB + c.moverOffset(i, this.n);
  }

  /** Apoyado: sigue a la plataforma, o se queda sin piso. */
  private followGround(left: number, right: number): void {
    const c = this.course;
    const i = this.on;
    if (left < c.x1[i] * SUB && right > c.x0[i] * SUB) {
      this.y = this.surface(i);
      return;
    }
    // Se termino esa terraza: puede seguir en la de al lado, a la misma altura.
    const end = c.solidEnd(Math.min(this.chunk + 1, c.chunkCount - 1));
    for (let k = c.chunkSolid[this.chunk]; k < end; k++) {
      if (left >= c.x1[k] * SUB || right <= c.x0[k] * SUB) continue;
      if (this.surface(k) === this.y) {
        this.on = k;
        return;
      }
    }
    this.on = -1;
    this.vy = 0;
    this.coyote = COYOTE_STEPS + 1;
  }

  private fall(left: number, right: number): void {
    const c = this.course;
    if (this.coyote > 0) this.coyote--;
    this.vy = Math.min(FALL_MAX, this.vy + GRAVITY);
    const from = this.y;
    const to = from + this.dir * this.vy;
    let best = -1;
    let bestS = 0;
    const end = c.solidEnd(Math.min(this.chunk + 1, c.chunkCount - 1));
    for (let k = c.chunkSolid[this.chunk]; k < end; k++) {
      if (left >= c.x1[k] * SUB || right <= c.x0[k] * SUB) continue;
      const s = this.surface(k);
      if (this.dir * (s - from) < -LAND_SLACK || this.dir * (to - s) < 0) continue;
      if (best < 0 || this.dir * (s - bestS) < 0) {
        best = k;
        bestS = s;
      }
    }
    if (best >= 0) this.land(best, bestS);
    else this.y = to;
  }

  private land(i: number, s: number): void {
    this.landVy = this.vy;
    this.landStep = this.n;
    this.y = s;
    this.vy = 0;
    this.on = i;
    this.coyote = 0;
  }

  private collide(left: number, right: number): void {
    const c = this.course;
    const last = Math.min(this.chunk + 1, c.chunkCount - 1);
    const end = c.solidEnd(last);
    for (let k = c.chunkSolid[this.chunk]; k < end; k++) {
      if (k === this.on || left >= c.x1[k] * SUB || right <= c.x0[k] * SUB) continue;
      const off = c.moverOffset(k, this.n);
      const near = (this.dir > 0 ? c.y0[k] : c.y1[k]) * SUB + off;
      const far = (this.dir > 0 ? c.y1[k] : c.y0[k]) * SUB + off;
      // Cuanto se metieron las patas pasando la superficie, y la cabeza la de atras.
      const feetIn = this.dir * (this.y - near);
      const headIn = this.dir * (far - (this.y - this.dir * H));
      if (feetIn <= 0 || headIn <= HEAD_SUB) continue;
      if (feetIn <= LIP_SUB) {
        this.land(k, near);
        continue;
      }
      this.dead = DEAD_CRASH;
      return;
    }
    const top = this.dir > 0 ? this.y - H : this.y;
    const send = c.spikeEnd(last);
    for (let k = c.chunkSpike[this.chunk]; k < send; k++) {
      if (c.spikeHits(k, left, right, top, top + H)) {
        this.dead = DEAD_CRASH;
        return;
      }
    }
  }
}
