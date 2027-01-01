import {
  BALL_RADIUS,
  BOUNCE_VELOCITY,
  BREAK_HOP_VELOCITY,
  COMBO_PER_FIRE,
  FLOOR_SPACING,
  GRAVITY,
  KEY_ACCEL,
  KEY_SPEED,
  KEY_START_SPEED,
  MAX_FALL_VELOCITY,
  MAX_FIRE_CHARGES,
  MAX_FLOOR_POINTS,
  MAX_FRAME_DT,
  PACE_FLOORS,
  PACE_GAIN,
  SIM_DT,
} from "../constants";
import { Surface, ringOffset, surfaceAt } from "./floor";
import { TowerGenerator } from "./TowerGenerator";

/** Lo que pasa en la partida, para que lo dibujen y lo hagan sonar otros. */
export interface SimListener {
  /** `ringAngle`: donde pego, en el sistema del anillo. */
  onBounce(floor: number, ringAngle: number): void;
  onPass(floor: number, points: number, combo: number): void;
  onFire(): void;
  onBreak(floor: number, points: number, combo: number): void;
  onDeath(floor: number): void;
}

export interface SimInput {
  /** -1 izquierda, 1 derecha, 0 nada. Se lee en cada paso. */
  readonly direction: number;
  /** Radianes arrastrados desde la ultima vez (los consume). */
  takeDrag(): number;
}

export const START_Y = BALL_RADIUS + BOUNCE_VELOCITY ** 2 / (2 * GRAVITY);

/** Altura de la cara de arriba de un piso. */
export function floorTop(index: number): number {
  return -index * FLOOR_SPACING;
}

/**
 * La partida, sin nada de Three.js. Paso fijo de 1/120 s con acumulador, y colision
 * CONTINUA: en cada paso se busca el instante exacto en que la pelota cruza el plano
 * del proximo piso, se resuelve ahi, y se sigue con lo que queda del paso. Como el
 * proximo piso es siempre uno solo (`next`) y se resuelven en orden, es imposible
 * atravesar uno sin verlo, a cualquier velocidad y a cualquier cantidad de fps.
 */
export class Simulation {
  tower = new TowerGenerator(1);

  y = START_Y;
  vy = 0;
  /** Reloj del juego (lo usan los pisos que se mueven). */
  time = 0;
  steps = 0;
  score = 0;
  /** Proximo piso que la pelota va a cruzar. */
  next = 0;
  combo = 0;
  fire = 0;
  dead = false;

  private accumulator = 0;
  private prevY = START_Y;
  private prevTime = 0;
  /** Giro por arrastre ya aplicado por la simulacion / pedido por el dedo. */
  private dragDone = 0;
  private dragTarget = 0;
  private keyRot = 0;
  private prevKeyRot = 0;
  private keyVel = 0;

  private readonly listener: SimListener;

  constructor(listener: SimListener) {
    this.listener = listener;
  }

  reset(seed: number, rotation = 0): void {
    this.tower = new TowerGenerator(seed);
    this.y = this.prevY = START_Y;
    this.vy = 0;
    this.time = this.prevTime = 0;
    this.steps = 0;
    this.score = 0;
    this.next = 0;
    this.combo = 0;
    this.fire = 0;
    this.dead = false;
    this.accumulator = 0;
    this.keyRot = this.prevKeyRot = this.keyVel = 0;
    this.dragDone = this.dragTarget = rotation;
  }

  /** Avanza `dt` segundos reales. */
  advance(dt: number, input: SimInput): void {
    this.dragTarget += input.takeDrag();
    if (this.dead) return;
    this.accumulator += Math.min(dt, MAX_FRAME_DT);
    let left = Math.floor(this.accumulator / SIM_DT + 1e-9);
    this.accumulator = Math.max(0, this.accumulator - left * SIM_DT);

    // El arrastre del cuadro se reparte entre sus pasos: a 20 fps el dedo no salta.
    while (left > 0 && !this.dead) {
      const dragFrom = this.dragDone;
      this.dragDone += (this.dragTarget - this.dragDone) / left;
      this.step(dragFrom, input.direction);
      left--;
    }
  }

  /** Gira sin que corra el juego (la cuenta regresiva). */
  turnOnly(dt: number, input: SimInput): void {
    this.dragTarget += input.takeDrag() + input.direction * KEY_SPEED * dt;
    this.dragDone = this.dragTarget;
  }

  // --- Lo que se dibuja: entre los dos ultimos pasos -------------------------
  private get alpha(): number {
    return this.dead ? 1 : this.accumulator / SIM_DT;
  }
  get drawY(): number {
    return this.prevY + (this.y - this.prevY) * this.alpha;
  }
  get drawTime(): number {
    return this.prevTime + (this.time - this.prevTime) * this.alpha;
  }
  /** El dedo se dibuja sin esperar al proximo paso: respuesta en el mismo cuadro. */
  get drawRotation(): number {
    return this.dragTarget + this.prevKeyRot + (this.keyRot - this.prevKeyRot) * this.alpha;
  }
  /** Giro que usa la fisica. */
  get rotation(): number {
    return this.dragDone + this.keyRot;
  }

  private step(dragFrom: number, direction: number): void {
    this.steps++;
    this.prevY = this.y;
    this.prevTime = this.time;
    this.prevKeyRot = this.keyRot;
    this.stepKeys(direction);

    const rotFrom = dragFrom + this.prevKeyRot;
    const rotTo = this.rotation;
    const pace = 1 + PACE_GAIN * (1 - Math.exp(-this.next / PACE_FLOORS));
    const total = SIM_DT * pace;
    let done = 0;

    // Cada vuelta avanza hasta el proximo cruce (o hasta el final del paso).
    for (let guard = 0; guard < 8 && done < total; guard++) {
      const h = total - done;
      const v1 = Math.max(this.vy - GRAVITY * h, -MAX_FALL_VELOCITY);
      const y1 = this.y + ((this.vy + v1) / 2) * h;
      const plane = floorTop(this.next) + BALL_RADIUS;

      if (v1 >= 0 || y1 > plane) {
        this.y = y1;
        this.vy = v1;
        done = total;
        break;
      }

      // Cruza el plano adentro de este tramo: instante y giro exactos del contacto.
      const hit = Math.min(h, Math.max(0, this.timeToPlane(plane)));
      this.vy = Math.max(this.vy - GRAVITY * hit, -MAX_FALL_VELOCITY);
      this.y = plane;
      done += hit;
      const rot = rotFrom + (rotTo - rotFrom) * (done / total);
      this.contact(rot, this.time + done);
      if (this.dead) break;
    }
    this.time += total;
  }

  /** Segundos hasta tocar `plane` cayendo con gravedad y velocidad terminal. */
  private timeToPlane(plane: number): number {
    const drop = this.y - plane;
    const v0 = -this.vy;
    const toCap = (MAX_FALL_VELOCITY - v0) / GRAVITY;
    const capDrop = v0 * toCap + (GRAVITY * toCap * toCap) / 2;
    if (toCap > 0 && drop <= capDrop) {
      return (-v0 + Math.sqrt(v0 * v0 + 2 * GRAVITY * drop)) / GRAVITY;
    }
    const before = Math.max(0, toCap);
    return before + (drop - Math.max(0, capDrop)) / MAX_FALL_VELOCITY;
  }

  private contact(rot: number, time: number): void {
    const index = this.next;
    const floor = this.tower.get(index);
    const surface = surfaceAt(floor, -rot, time);

    if (surface === Surface.Gap) {
      const points = this.advanceFloor();
      this.listener.onPass(index, points, this.combo);
      this.chargeFire();
      return;
    }

    if (this.fire > 0) {
      const points = this.advanceFloor();
      this.fire--;
      this.listener.onBreak(index, points, this.combo);
      this.chargeFire();
      if (this.fire === 0) {
        // Se apago: un saltito corta la caida y da tiempo a ver que hay abajo.
        this.combo = 0;
        this.vy = BREAK_HOP_VELOCITY;
      }
      return;
    }

    if (surface === Surface.Danger) {
      this.dead = true;
      this.vy = 0;
      this.listener.onDeath(index);
      return;
    }

    this.combo = 0;
    this.vy = BOUNCE_VELOCITY;
    this.listener.onBounce(index, -rot - ringOffset(floor, time));
  }

  private advanceFloor(): number {
    this.next++;
    this.combo++;
    const points = Math.min(this.combo, MAX_FLOOR_POINTS);
    this.score += points;
    return points;
  }

  private chargeFire(): void {
    if (this.combo % COMBO_PER_FIRE !== 0 || this.fire >= MAX_FIRE_CHARGES) return;
    this.fire++;
    this.listener.onFire();
  }

  private stepKeys(direction: number): void {
    if (direction === 0) {
      this.keyVel = 0;
      return;
    }
    const speed = Math.sign(this.keyVel) === direction ? Math.abs(this.keyVel) : KEY_START_SPEED;
    this.keyVel = direction * Math.min(KEY_SPEED, speed + KEY_ACCEL * SIM_DT);
    this.keyRot += this.keyVel * SIM_DT;
  }
}
