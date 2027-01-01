import { COLLISION_ANGLE } from "./constants";

/** Un kunai clavado, en un angulo fijo respecto de la madera. */
export interface StuckKunai {
  readonly rel: number;
  /** Ya estaba puesto al empezar el nivel (ajeno, rojo). */
  readonly enemy: boolean;
  /** Vibracion que le queda por un golpe, 1..0 (solo dibujo). */
  shiver: number;
}

/** Menor diferencia entre dos angulos, en [0, PI]. */
function angleDelta(a: number, b: number): number {
  const d = Math.abs(a - b) % (Math.PI * 2);
  return d > Math.PI ? Math.PI * 2 - d : d;
}

/** El tronco: giro, patron de cada nivel y kunais clavados. Reglas puras, sin dibujo. */
export class Log {
  rotation = 0;
  /** Velocidad de giro de este instante (rad/s, con signo). */
  spin = 0;
  readonly stuck: StuckKunai[] = [];

  private baseSpeed = 1.4;
  private dir = 1;
  private reverses = false;
  private reverseInterval = 1.4;
  private reverseTimer = 1.4;
  private sineAmp = 0;
  private sineFreq = 1.5;
  private time = 0;

  setLevel(level: number): void {
    this.stuck.length = 0;
    this.time = 0;
    this.rotation = 0;
    this.dir = Math.random() < 0.5 ? 1 : -1;

    // La velocidad sube con el nivel, con tope.
    this.baseSpeed = Math.min(1.3 + level * 0.22, 4.2);

    // Desde el nivel 3 invierte el giro cada tanto.
    this.reverses = level >= 3;
    this.reverseInterval = 1.0 + Math.random() * 1.2;
    this.reverseTimer = this.reverseInterval;

    // Desde el nivel 5 la velocidad late.
    this.sineAmp = level >= 5 ? Math.min(0.6 + level * 0.12, 2.2) : 0;
    this.sineFreq = 1.2 + Math.random();

    // Kunais ajenos ya clavados.
    const obstacles = Math.min(Math.max(level - 1, 0), 6);
    for (let tries = 0; this.stuck.length < obstacles && tries < 200; tries++) {
      const rel = Math.random() * Math.PI * 2;
      if (this.canPlaceAt(rel, COLLISION_ANGLE * 1.6)) this.stuck.push({ rel, enemy: true, shiver: 0 });
    }
  }

  update(dt: number): void {
    this.time += dt;
    if (this.reverses) {
      this.reverseTimer -= dt;
      if (this.reverseTimer <= 0) {
        this.dir *= -1;
        this.reverseTimer = this.reverseInterval;
      }
    }
    let speed = this.baseSpeed;
    if (this.sineAmp) speed += this.sineAmp * Math.sin(this.time * this.sineFreq);
    this.spin = speed * this.dir;
    this.rotation += this.spin * dt;
  }

  /** Angulo respecto de la madera que ocuparia un kunai que llega por ahi. */
  worldToRel(worldAngle: number): number {
    return worldAngle - this.rotation;
  }

  canPlaceAt(rel: number, gap = COLLISION_ANGLE): boolean {
    for (const k of this.stuck) if (angleDelta(k.rel, rel) < gap) return false;
    return true;
  }

  addStuck(rel: number): void {
    this.stuck.push({ rel, enemy: false, shiver: 1 });
  }

  /** El clavado mas cercano a ese angulo (el que recibio el choque). */
  nearest(rel: number): StuckKunai | null {
    let best: StuckKunai | null = null;
    for (const k of this.stuck) if (!best || angleDelta(k.rel, rel) < angleDelta(best.rel, rel)) best = k;
    return best;
  }
}
