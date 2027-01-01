import { CAR_LENGTH, CAR_WIDTH } from "../constants";
import type { View } from "./canvas";
import { Particles } from "./Particles";
import { Skids, type Trail } from "./Skids";

/** Del centro del auto al eje trasero, donde apoyan las ruedas que patinan. */
const REAR_AXLE = CAR_LENGTH * 0.28;

/** Movimiento de un auto, propio o ajeno, visto por los efectos. */
export interface Motion {
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  speed: number;
  slip: number;
  /** Nivel de carga del derrape (0 si no se sabe: los rivales no lo mandan). */
  level: number;
  drifting: boolean;
}

/** Memoria por auto: rastros de las dos ruedas y emision pendiente. */
export class Emitter {
  readonly left: Trail = { x: 0, y: 0, on: false };
  readonly right: Trail = { x: 0, y: 0, on: false };
  smoke = 0;
  spray = 0;
  sparks = 0;
}

/** Lo que cada auto deja atras: goma, humo, agua y las chispas de la carga. */
export class Effects {
  readonly particles = new Particles();
  readonly skids = new Skids();

  clear(): void {
    this.particles.clear();
    this.skids.clear();
  }

  tick(dt: number): void {
    this.particles.update(dt);
    this.skids.tick(dt);
  }

  emit(e: Emitter, m: Motion, v: View, dt: number): void {
    const cos = Math.cos(m.angle);
    const sin = Math.sin(m.angle);
    const half = CAR_WIDTH * 0.42;
    const rx = m.x - cos * REAR_AXLE;
    const ry = m.y - sin * REAR_AXLE;
    const skidding = m.slip > 62 && Math.abs(m.speed) > 70;
    this.skids.press(e.left, rx + sin * half, ry - cos * half, skidding);
    this.skids.press(e.right, rx - sin * half, ry + cos * half, skidding);

    // Lo que no se ve no gasta particulas.
    if (Math.abs(m.x - v.x) > v.radius + 60 || Math.abs(m.y - v.y) > v.radius + 60) return;
    const side = Math.random() < 0.5 ? 1 : -1;
    const wx = rx + sin * half * side;
    const wy = ry - cos * half * side;
    if (skidding) {
      e.smoke += dt * Math.min(70, 14 + m.slip * 0.2);
      for (; e.smoke >= 1; e.smoke--) this.particles.smoke(wx, wy, m.vx * 0.18, m.vy * 0.18);
    }
    const speed = Math.abs(m.speed);
    if (speed > 220) {
      e.spray += dt * (speed - 180) * 0.12;
      for (; e.spray >= 1; e.spray--) this.particles.spray(wx, wy, m.vx * 0.3, m.vy * 0.3);
    }
    if (m.drifting && m.level > 0) {
      e.sparks += dt * (44 + m.level * 20);
      // Salen para atras y para afuera de la rueda: se leen al costado del auto, no encima.
      const out = 55 + m.level * 25;
      const sx = sin * side * out - cos * 60 + m.vx * 0.06;
      const sy = -cos * side * out - sin * 60 + m.vy * 0.06;
      for (; e.sparks >= 1; e.sparks--) this.particles.charge(m.level, wx - cos * 8, wy - sin * 8, sx, sy);
    }
  }
}
