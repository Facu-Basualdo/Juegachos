import { COYOTE_TIME, GRAVITY, JUMP_BUFFER, JUMP_VELOCITY, PHYSICS_STEP, STEP_UP, TERMINAL_VELOCITY } from "./constants";
import { pushOut, type Box, type CollisionWorld } from "./Physics";

/** Cuanto por encima del borde de arriba cuenta como "venia de arriba" (aterrizar). */
const LAND_EPS = 0.06;
/** Planta que se apoya: mas chica que el cuerpo, para poder pararse al borde. */
const FOOT = 0.13;
const ACCEL = 14;
const AIR_ACCEL = 5;
/** Lo que puede quedar metido en algo sin que se note. */
const FIT_EPS = 0.02;

/** Con que choca un cuerpo: bolitas (x, y, z, radio en su marco) y alto. */
export interface Shape {
  probes: Float32Array;
  height: number;
}

/**
 * Para caminar, una columna redonda y angosta. Con los brazos chocando el maniqui mide
 * 0.59 m de ancho y se trababa de costado en todas las puertas. Arranca arriba del
 * escalon, que se sube solo.
 */
export const WALK_SHAPE: Shape = {
  probes: Float32Array.from([0.5, 0.74, 0.98, 1.22, 1.44].flatMap((y) => [0, y, 0, 0.2])),
  height: 1.64,
};

/**
 * El que camina: cinematico y de paso fijo, contra cajas. `y` son los pies.
 *
 * Con una pose puesta el cuerpo choca con las bolitas de esa POSE, no con un cilindro:
 * acostado entra abajo de la cama y con los brazos abiertos no pasa por una puerta. Las
 * bolitas solo empujan en planta; de la altura se ocupa el apoyo de los pies.
 */
export class Walker {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  yaw = 0;
  grounded = true;
  /** Cayo al piso en este cuadro (para el ruido). */
  landed = false;

  private probes: Float32Array;
  private height: number;
  private coyote = 0;
  private jumpBuffer = 0;
  private acc = 0;

  constructor(shape: Shape) {
    this.probes = shape.probes;
    this.height = shape.height;
  }

  placeAt(x: number, y: number, z: number, yaw: number): void {
    this.x = x;
    this.y = y;
    this.z = z;
    this.yaw = yaw;
    this.vx = this.vy = this.vz = 0;
    this.grounded = true;
  }

  get shape(): Shape {
    return { probes: this.probes, height: this.height };
  }

  setShape(shape: Shape): void {
    this.probes = shape.probes;
    this.height = shape.height;
  }

  get speed(): number {
    return Math.hypot(this.vx, this.vz);
  }

  /** `wx, wz`: velocidad pedida en el mundo. */
  update(dt: number, wx: number, wz: number, jump: boolean, world: CollisionWorld): void {
    if (jump) this.jumpBuffer = JUMP_BUFFER;
    this.landed = false;
    this.acc += dt;
    const near = world.around(this.x, this.z, 2.2);
    while (this.acc >= PHYSICS_STEP) {
      this.acc -= PHYSICS_STEP;
      this.step(PHYSICS_STEP, wx, wz, near);
    }
  }

  private step(h: number, wx: number, wz: number, boxes: Box[]): void {
    const k = 1 - Math.exp(-(this.grounded ? ACCEL : AIR_ACCEL) * h);
    this.vx += (wx - this.vx) * k;
    this.vz += (wz - this.vz) * k;

    const was = this.grounded;
    this.coyote = was ? COYOTE_TIME : Math.max(0, this.coyote - h);
    this.jumpBuffer = Math.max(0, this.jumpBuffer - h);
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = JUMP_VELOCITY;
      this.coyote = 0;
      this.jumpBuffer = 0;
    }
    this.vy = Math.max(-TERMINAL_VELOCITY, this.vy - GRAVITY * h);

    const feet = this.y;
    this.x += this.vx * h;
    this.z += this.vz * h;
    this.y += this.vy * h;

    // Apoyo: lo mas alto debajo de los pies (un escalon bajo se sube solo).
    const support = this.support(boxes, was ? feet + STEP_UP : feet + LAND_EPS);
    this.grounded = false;
    if (this.vy <= 0 && (this.y <= support || (was && this.y - support < 0.06))) {
      if (this.vy < -3) this.landed = true;
      this.y = support;
      this.vy = 0;
      this.grounded = true;
    }
    // Cabezazo.
    if (this.vy > 0) {
      for (const b of boxes) {
        const bottom = b.y - b.hy;
        if (feet + this.height <= bottom + LAND_EPS && this.y + this.height > bottom && this.over(b, FOOT)) {
          this.y = bottom - this.height;
          this.vy = 0;
        }
      }
    }
    this.separate(boxes, 2);
    if (!Number.isFinite(this.x + this.y + this.z) || this.y < -5) this.placeAt(0, 0, 0, this.yaw);
  }

  private over(b: Box, r: number): boolean {
    const dx = this.x - b.x;
    const dz = this.z - b.z;
    return Math.abs(dx * b.cos - dz * b.sin) < b.hx + r && Math.abs(dx * b.sin + dz * b.cos) < b.hz + r;
  }

  private support(boxes: Box[], max: number): number {
    let best = 0;
    for (const b of boxes) {
      const top = b.y + b.hy;
      if (top > best && top <= max && this.over(b, FOOT)) best = top;
    }
    return best;
  }

  /** Saca al cuerpo de las cajas. Devuelve lo que quedo metido en la ultima pasada. */
  private separate(boxes: Box[], rounds: number): number {
    let worst = 0;
    const p = this.probes;
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    for (let n = 0; n < rounds; n++) {
      worst = 0;
      for (let i = 0; i < p.length; i += 4) {
        const ox = p[i] * c + p[i + 2] * s;
        const oz = -p[i] * s + p[i + 2] * c;
        const y = this.y + p[i + 1];
        // Lo que esta por debajo del escalon se sube, no se choca.
        for (const b of boxes) {
          if (b.y + b.hy <= this.y + 0.02) continue;
          const q = pushOut(b, this.x + ox, y, this.z + oz, p[i + 3]);
          if (!q) continue;
          const len = Math.hypot(q.x, q.z);
          if (len < 1e-5) continue;
          worst = Math.max(worst, len);
          this.x += q.x;
          this.z += q.z;
          const into = (this.vx * q.x + this.vz * q.z) / len;
          if (into < 0) {
            this.vx -= (into * q.x) / len;
            this.vz -= (into * q.z) / len;
          }
        }
      }
      if (worst === 0) break;
    }
    return worst;
  }

  /**
   * Acomoda el cuerpo con otra pose: lo saca de lo que atraviesa, probando tambien girar
   * un poco. Devuelve false (y no toca nada) si en este lugar no entra.
   */
  fit(shape: Shape, world: CollisionWorld, turns: number[]): boolean {
    const from = { x: this.x, z: this.z, yaw: this.yaw, shape: this.shape };
    this.setShape(shape);
    const boxes = [...world.around(this.x, this.z, 3)];
    let best: { x: number; z: number; yaw: number; cost: number } | null = null;
    for (const turn of turns) {
      this.x = from.x;
      this.z = from.z;
      this.yaw = from.yaw + turn;
      const left = this.separate(boxes, 24);
      const moved = Math.hypot(this.x - from.x, this.z - from.z);
      const cost = moved + Math.abs(turn) * 0.12;
      if (left <= FIT_EPS && moved < 1.1 && !this.crossed(world, from) && (!best || cost < best.cost)) {
        best = { x: this.x, z: this.z, yaw: this.yaw, cost };
      }
      if (best && best.cost < 0.05) break;
    }
    if (!best) {
      this.x = from.x;
      this.z = from.z;
      this.yaw = from.yaw;
      this.setShape(from.shape);
      return false;
    }
    this.x = best.x;
    this.z = best.z;
    this.yaw = best.yaw;
    this.vx = this.vz = 0;
    return true;
  }

  /**
   * Parado, el cuerpo de verdad (con sus brazos) sale de a poco de lo que atraviesa. Si en
   * el lugar no entra, se queda donde esta.
   */
  ease(shape: Shape, max: number, world: CollisionWorld): void {
    const { x, z } = this;
    const mine = this.probes;
    this.probes = shape.probes;
    const left = this.separate(world.around(x, z, 2.2), 8);
    this.probes = mine;
    const dx = this.x - x;
    const dz = this.z - z;
    const d = Math.hypot(dx, dz);
    const k = left > FIT_EPS || d > 0.2 ? 0 : Math.min(1, max / (d || 1));
    this.x = x + dx * k;
    this.z = z + dz * k;
  }

  /** Acomodarse no puede hacer pasar al otro lado de una pared. */
  private crossed(world: CollisionWorld, from: { x: number; z: number }): boolean {
    const dx = this.x - from.x;
    const dz = this.z - from.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return false;
    const hit = world.raycast(from.x, this.y + 0.25, from.z, dx / d, 0, dz / d, d);
    return hit !== null;
  }

  /** Gira en el lugar si entra; si choca, lo acomoda, y si ni asi, no gira. */
  turn(delta: number, world: CollisionWorld): void {
    const from = { x: this.x, z: this.z, yaw: this.yaw };
    this.yaw += delta;
    const boxes = world.around(this.x, this.z, 2.2);
    if (this.separate(boxes, 12) > FIT_EPS || Math.hypot(this.x - from.x, this.z - from.z) > 0.25) {
      this.x = from.x;
      this.z = from.z;
      this.yaw = from.yaw;
    }
  }

  /**
   * Se pega de espaldas a la pared mas cercana (Estampilla, Estrella). `back` es cuanto
   * sobresale la pose hacia atras. Devuelve si encontro una.
   */
  hugWall(back: number, reach: number, world: CollisionWorld): boolean {
    let best: { t: number; nx: number; nz: number } | null = null;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      for (const h of [0.45, 1.1]) {
        const hit = world.raycast(this.x, this.y + h, this.z, dx, 0, dz, reach);
        if (!hit || Math.abs(hit.ny) > 0.5) continue;
        // Distancia perpendicular: una pared en diagonal no gana por estar enfrente.
        const t = hit.t * Math.abs(dx * hit.nx + dz * hit.nz);
        if (!best || t < best.t) best = { t, nx: hit.nx, nz: hit.nz };
      }
    }
    if (!best) return false;
    this.yaw = Math.atan2(best.nx, best.nz);
    const push = back - 0.012 - best.t;
    this.x += best.nx * push;
    this.z += best.nz * push;
    this.separate(world.around(this.x, this.z, 2.2), 8);
    return true;
  }
}
