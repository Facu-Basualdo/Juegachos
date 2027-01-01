import { Car, type CarInput } from "./Car";
import {
  BARRIER_RESTITUTION,
  CAR_RADIUS,
  STEP_DT,
  WALL_ALIGN,
  WALL_HIT_LOSS,
  WALL_HIT_MIN,
  WALL_MARGIN,
  WALL_NOSE_MARGIN,
  WALL_RESTITUTION,
  WALL_SCRAPE_DRAG,
  wrapAngle,
} from "./constants";
import { BOOST_TRIGGER, hitBarrier, type BarrierHit, type Obstacles } from "./obstacles";
import type { Projection, Track } from "./tracks";

/** Sectores cronometrados por vuelta (el ultimo cierra en la meta). */
export const SECTORS = 3;

const COAST: CarInput = { up: false, down: true, left: false, right: false, drift: false };

/** Lo que paso en el ultimo paso, para sonido, particulas y HUD. */
export interface StepEvents {
  /** Fuerza del golpe contra pared o barrera (px/s), 0 si no hubo. */
  hit: number;
  /** Raspando la pared en este paso. */
  scraping: boolean;
  /** Punto de contacto y normal hacia adentro de la pista. */
  hitX: number;
  hitY: number;
  hitNx: number;
  hitNy: number;
  /** Se perdio un derrape con carga por el golpe. */
  lostDrift: boolean;
  /** Nivel recien alcanzado (1..3) o 0. */
  levelUp: number;
  /** Nivel de mini turbo soltado (1..3) o 0. */
  turbo: number;
  boostPad: boolean;
  /** Cerro un sector o la vuelta. */
  split: boolean;
  lapDone: boolean;
  /** Fraccion del paso que sobro despues de cruzar la linea (para el cronometro). */
  overshoot: number;
}

/**
 * La carrera de un auto, pura: pista + obstaculos + auto, sin DOM, sin reloj y sin
 * red. Avanza de a un paso fijo, asi la misma entrada da la misma carrera en
 * cualquier pantalla y se la puede correr en Node con un piloto automatico.
 */
export class RaceSim {
  readonly car = new Car();
  readonly events: StepEvents = {
    hit: 0,
    scraping: false,
    hitX: 0,
    hitY: 0,
    hitNx: 0,
    hitNy: 0,
    lostDrift: false,
    levelUp: 0,
    turbo: 0,
    boostPad: false,
    split: false,
    lapDone: false,
    overshoot: 0,
  };
  readonly track: Track;
  readonly obstacles: Obstacles;
  lap = 0;
  /** Progreso en la vuelta, en [0,1). */
  s = 0;
  /** Proyeccion del auto sobre la pista al final del ultimo paso. */
  readonly proj: Projection = { s: 0, dist: 0, x: 0, y: 0, angle: 0 };
  /** Hay que pasar por los tres tramos en orden para que la meta cuente. */
  private readonly checkpoints = [false, false, false];
  private sector = 0;
  private readonly insideBoost = new Set<number>();
  private readonly contact: BarrierHit = { nx: 0, ny: 0, depth: 0 };

  constructor(track: Track, obstacles: Obstacles) {
    this.track = track;
    this.obstacles = obstacles;
  }

  get finished(): boolean {
    return this.lap >= this.track.def.laps;
  }

  /** Pone el auto en la grilla, unos metros antes de la meta. */
  placeAtGrid(slot: number): void {
    const start = this.track.pointAt(1 - 70 / this.track.total);
    const lane = slot * (this.track.def.width / 6.5);
    const perp = start.angle + Math.PI / 2;
    this.car.reset(start.x + Math.cos(perp) * lane, start.y + Math.sin(perp) * lane, start.angle);
    this.track.project(this.car.x, this.car.y, null, this.proj);
    // `s` queda justo ANTES de la meta: es lo que hace que el primer cruce (largar)
    // no cuente como vuelta y que los siguientes si. No pisarlo al retomar un F5.
    this.s = this.proj.s;
    this.lap = 0;
    this.sector = 0;
    this.checkpoints.fill(false);
    this.insideBoost.clear();
  }

  step(input: CarInput, draft: number): void {
    const ev = this.events;
    ev.hit = ev.levelUp = ev.turbo = ev.overshoot = 0;
    ev.scraping = ev.lostDrift = ev.boostPad = ev.split = ev.lapDone = false;

    const level = this.car.level;
    ev.turbo = this.car.step(STEP_DT, input, draft);
    if (this.car.level > level) ev.levelUp = this.car.level;

    this.walls();
    this.boosts();
    this.barriers();
    this.progress();
  }

  /** Despues de la meta: el auto frena solo, sin que nada cuente. */
  coast(): void {
    const ev = this.events;
    ev.hit = ev.levelUp = ev.turbo = ev.overshoot = 0;
    ev.scraping = ev.lostDrift = ev.boostPad = ev.split = ev.lapDone = false;
    COAST.down = this.car.speed > 12;
    this.car.step(STEP_DT, COAST, 0);
    if (!COAST.down) this.car.vx = this.car.vy = this.car.speed = 0;
    this.walls();
    this.barriers();
    this.s = this.proj.s;
  }

  /**
   * Paredes al filo del asfalto. Ojo con la convencion: (nx, ny) va del centro de la
   * pista AL AUTO, o sea hacia AFUERA, al reves que en `Car.bounce`. Solo se corrige
   * lo que empuja hacia afuera (vn > 0), asi el auto siempre se puede despegar.
   */
  private walls(): void {
    const car = this.car;
    const p = this.track.project(car.x, car.y, this.s, this.proj);
    const tilt = Math.abs(Math.sin(car.angle - p.angle));
    const limit = this.track.def.width / 2 - WALL_MARGIN - WALL_NOSE_MARGIN * tilt;
    if (p.dist <= limit) return;

    const nx = (car.x - p.x) / p.dist;
    const ny = (car.y - p.y) / p.dist;
    car.x = p.x + nx * limit;
    car.y = p.y + ny * limit;
    p.dist = limit;

    const vn = car.vx * nx + car.vy * ny;
    if (vn <= 0) return;
    const ev = this.events;
    ev.scraping = true;
    ev.hitX = car.x + nx * WALL_MARGIN;
    ev.hitY = car.y + ny * WALL_MARGIN;
    ev.hitNx = -nx;
    ev.hitNy = -ny;
    if (vn > WALL_HIT_MIN) ev.hit = vn;

    // A lo largo de la pared: el golpe se lleva una parte y el roce otra.
    const tx = -ny;
    const ty = nx;
    let vt = car.vx * tx + car.vy * ty;
    const loss = (ev.hit > 0 ? vn * WALL_HIT_LOSS : 0) + Math.abs(vt) * WALL_SCRAPE_DRAG * STEP_DT;
    vt = Math.sign(vt) * Math.max(0, Math.abs(vt) - loss);
    const out = -vn * WALL_RESTITUTION;
    car.vx = tx * vt + nx * out;
    car.vy = ty * vt + ny * out;

    if (car.drifting) {
      ev.lostDrift = car.level > 0;
      car.breakDrift();
    }
    this.alignNose(tx, ty);
  }

  /**
   * El morro se acomoda a lo que toco, asi un choque cuesta velocidad pero nunca deja
   * al auto clavado empujando de punta. Gira hacia el lado al que ya apuntaba; si
   * pego casi de frente, hacia el sentido de la carrera.
   */
  private alignNose(tx: number, ty: number): void {
    const { car } = this;
    let along = Math.atan2(ty, tx);
    let facing = Math.cos(along - car.angle);
    if (Math.abs(facing) < 0.4) facing = Math.cos(along - this.proj.angle);
    if (facing < 0) along += Math.PI;
    car.angle += wrapAngle(along - car.angle) * (1 - Math.exp(-WALL_ALIGN * STEP_DT));
  }

  /** Flechas: el envion es al entrar, no en cada paso. */
  private boosts(): void {
    const { car } = this;
    const list = this.obstacles.boosts;
    for (let i = 0; i < list.length; i++) {
      const inside = (car.x - list[i].x) ** 2 + (car.y - list[i].y) ** 2 < BOOST_TRIGGER * BOOST_TRIGGER;
      if (inside && !this.insideBoost.has(i)) {
        car.applyBoost();
        this.insideBoost.add(i);
        this.events.boostPad = true;
      } else if (!inside) {
        this.insideBoost.delete(i);
      }
    }
  }

  /** Obras: empuje afuera, rebote y adios derrape. */
  private barriers(): void {
    const { car, contact: c, events: ev } = this;
    for (const b of this.obstacles.barriers) {
      const reach = b.half + b.depth + CAR_RADIUS * 2;
      if (Math.abs(car.x - b.x) > reach || Math.abs(car.y - b.y) > reach) continue;
      if (!hitBarrier(b, car.x, car.y, CAR_RADIUS, c)) continue;
      car.x += c.nx * c.depth;
      car.y += c.ny * c.depth;
      const vn = -(car.vx * c.nx + car.vy * c.ny);
      if (vn <= 0) continue;
      ev.hitX = car.x - c.nx * CAR_RADIUS;
      ev.hitY = car.y - c.ny * CAR_RADIUS;
      ev.hitNx = c.nx;
      ev.hitNy = c.ny;
      ev.scraping = true;
      if (vn > WALL_HIT_MIN) ev.hit = Math.max(ev.hit, vn);
      car.bounce(c.nx, c.ny, BARRIER_RESTITUTION);
      this.alignNose(-c.ny, c.nx);
      if (car.drifting) {
        ev.lostDrift = car.level > 0;
        car.breakDrift();
      }
    }
  }

  /** Vueltas con puntos de control y sectores cronometrados. */
  private progress(): void {
    const prev = this.s;
    const s = this.track.project(this.car.x, this.car.y, prev, this.proj).s;
    const cp = this.checkpoints;
    if (s > 0.2 && s < 0.4) cp[0] = true;
    if (cp[0] && s > 0.45 && s < 0.65) cp[1] = true;
    if (cp[1] && s > 0.7 && s < 0.9) cp[2] = true;

    const ev = this.events;
    if (prev > 0.9 && s < 0.1) {
      if (cp[2]) {
        cp.fill(false);
        this.lap++;
        this.sector = 0;
        ev.split = ev.lapDone = true;
        ev.overshoot = s / (s + 1 - prev || 1);
      }
    } else if (this.sector < SECTORS - 1 && cp[this.sector]) {
      const line = (this.sector + 1) / SECTORS;
      if (prev < line && s >= line && s - prev < 0.5) {
        this.sector++;
        ev.split = true;
        ev.overshoot = (s - line) / (s - prev || 1);
      }
    }
    this.s = s;
  }
}
