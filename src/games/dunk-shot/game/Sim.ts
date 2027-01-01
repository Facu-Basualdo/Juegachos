import {
  BALL_RADIUS,
  GRAVITY,
  GROUND_Y,
  PHYSICS_STEP,
  RIM_END_RADIUS,
  RIM_RADIUS,
  RIM_RESTITUTION,
  VIEW_WIDTH,
  WALL_RESTITUTION,
  WEDGE_TIME,
} from "./constants";
import { makeHoop, spawnTarget, type Hoop } from "./Hoop";

/** Lo que pasa en la partida, para que el dibujo y el sonido reaccionen. */
export interface SimEvents {
  wall(x: number, y: number, speed: number): void;
  rim(hoop: Hoop, side: -1 | 1, speed: number): void;
  ground(x: number, speed: number): void;
  /** La pelota entro al aro destino, que ya es el actual. */
  basket(points: number, streak: number, vx: number, vy: number): void;
  /** Volvio a caer en su propio aro: no suma. */
  returned(vx: number, vy: number): void;
  lost(): void;
}

export type BallState = "resting" | "flight" | "lost";

/**
 * La fisica y las reglas, sin dibujo ni DOM. Paso fijo de 1/120 s: el resultado de un
 * tiro no depende de los fps, y la guia de tiro integra exactamente lo mismo.
 */
export class Sim {
  current: Hoop = makeHoop(VIEW_WIDTH * 0.3, 0);
  target: Hoop = makeHoop(VIEW_WIDTH * 0.7, -160, 1);
  x = 0;
  y = 0;
  prevX = 0;
  prevY = 0;
  vx = 0;
  vy = 0;
  /** Por donde venia la pelota al quedar en el aro (para que el dibujo no salte). */
  hitX = 0;
  hitY = 0;
  ball: BallState = "resting";
  score = 0;
  streak = 0;
  baskets = 0;
  /** Altura del mundo por debajo de la cual se pierde (la pone la camara). */
  killY = Infinity;

  private touchedRim = false; // en este vuelo; corta la racha
  private moveTime = 0;
  private acc = 0;
  private wedgeX = 0;
  private wedgeY = 0;
  private wedgeTime = 0;
  private readonly events: SimEvents;
  private readonly rnd: () => number;

  constructor(events: SimEvents, rnd: () => number = Math.random) {
    this.events = events;
    this.rnd = rnd;
    this.reset();
  }

  reset(): void {
    this.score = this.streak = this.baskets = 0;
    this.moveTime = this.acc = 0;
    this.current = makeHoop(VIEW_WIDTH * 0.3, 0);
    this.target = spawnTarget(this.current, 0, this.rnd);
    this.rest();
  }

  /** Fraccion del paso pendiente: interpola el dibujo entre el paso anterior y el actual. */
  get alpha(): number {
    return this.acc / PHYSICS_STEP;
  }

  launch(vx: number, vy: number): void {
    if (this.ball !== "resting") return;
    this.vx = vx;
    this.vy = vy;
    this.ball = "flight";
    this.touchedRim = false;
    this.wedgeTime = 0;
  }

  advance(dt: number): void {
    this.acc += dt;
    while (this.acc >= PHYSICS_STEP) {
      this.acc -= PHYSICS_STEP;
      this.step(PHYSICS_STEP);
    }
  }

  private step(dt: number): void {
    this.prevX = this.x;
    this.prevY = this.y;
    this.moveTime += dt;
    this.moveHoop(this.current);
    this.moveHoop(this.target);

    if (this.ball === "resting") {
      this.x = this.current.x; // acompana a su aro
      return;
    }

    this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.collideWalls();
    if (this.ball === "lost") {
      this.bounceOnGround();
      return;
    }

    this.collideRims(this.current);
    this.collideRims(this.target);

    if (this.vy > 0) {
      if (this.crosses(this.target)) return this.scoreBasket();
      if (this.crosses(this.current)) {
        const { vx, vy } = this;
        this.rest();
        this.events.returned(vx, vy);
        return;
      }
    }
    this.unwedge(dt);

    if (this.y > GROUND_Y - BALL_RADIUS || this.y > this.killY) {
      this.ball = "lost";
      this.bounceOnGround();
      this.events.lost();
    }
  }

  private moveHoop(h: Hoop): void {
    h.prevX = h.x;
    if (h.amp > 0) h.x = h.baseX + Math.sin(this.moveTime * h.speed + h.phase) * h.amp;
  }

  private collideWalls(): void {
    const left = this.x < BALL_RADIUS;
    if (!left && this.x <= VIEW_WIDTH - BALL_RADIUS) return;
    const speed = Math.abs(this.vx);
    this.x = left ? BALL_RADIUS : VIEW_WIDTH - BALL_RADIUS;
    this.vx = (left ? 1 : -1) * speed * WALL_RESTITUTION;
    this.events.wall(left ? 0 : VIEW_WIDTH, this.y, speed);
  }

  private collideRims(h: Hoop): void {
    for (const side of [-1, 1] as const) {
      const dx = this.x - (h.x + side * RIM_RADIUS);
      const dy = this.y - h.y;
      const dist = Math.hypot(dx, dy);
      const min = BALL_RADIUS + RIM_END_RADIUS;
      if (dist >= min || dist === 0) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      this.x = h.x + side * RIM_RADIUS + nx * min;
      this.y = h.y + ny * min;
      const dot = this.vx * nx + this.vy * ny;
      if (dot < 0) {
        this.vx -= (1 + RIM_RESTITUTION) * dot * nx;
        this.vy -= (1 + RIM_RESTITUTION) * dot * ny;
        this.touchedRim = true;
        this.events.rim(h, side, -dot);
      }
    }
  }

  /** Cruzo la linea del aro hacia abajo, con el centro adentro de la abertura. */
  private crosses(h: Hoop): boolean {
    return this.prevY <= h.y && this.y >= h.y && Math.abs(this.x - h.x) <= RIM_RADIUS - 12;
  }

  private scoreBasket(): void {
    const { vx, vy } = this;
    const perfect = !this.touchedRim;
    this.streak = perfect ? this.streak + 1 : 0;
    const points = 1 + this.streak;
    this.score += points;
    this.baskets++;
    this.current = this.target;
    this.target = spawnTarget(this.current, this.baskets, this.rnd);
    this.rest();
    this.events.basket(points, this.streak, vx, vy);
  }

  private rest(): void {
    this.hitX = this.x;
    this.hitY = this.y;
    this.ball = "resting";
    this.x = this.prevX = this.current.x;
    this.y = this.prevY = this.current.y + 8;
    this.vx = this.vy = 0;
  }

  /**
   * Con el aro pegado a la pared queda un hueco mas chico que la pelota: apoyada en la
   * pared y en la punta del aro no cae nunca y la partida quedaba trabada. Si lleva
   * WEDGE_TIME sin moverse, pega un saltito hacia el aro (con el aro ya tocado).
   */
  private unwedge(dt: number): void {
    if (Math.hypot(this.x - this.wedgeX, this.y - this.wedgeY) > 6) {
      this.wedgeX = this.x;
      this.wedgeY = this.y;
      this.wedgeTime = 0;
      return;
    }
    this.wedgeTime += dt;
    if (this.wedgeTime < WEDGE_TIME) return;
    this.wedgeTime = 0;
    const near = Math.abs(this.y - this.target.y) < Math.abs(this.y - this.current.y) ? this.target : this.current;
    this.vx = Math.sign(near.x - this.x) * 130;
    this.vy = -430;
  }

  /** Ya perdida: la pelota pica en el piso de la cancha (si todavia esta ahi abajo). */
  private bounceOnGround(): void {
    if (this.y < GROUND_Y - BALL_RADIUS || this.y > GROUND_Y + 60) return;
    const speed = Math.abs(this.vy);
    this.y = GROUND_Y - BALL_RADIUS;
    this.vy = speed > 90 ? -speed * 0.58 : 0;
    this.vx *= 0.9;
    if (speed > 90) this.events.ground(this.x, speed);
  }
}
