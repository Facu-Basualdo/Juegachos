import {
  ROCK_HP,
  ROCK_RADII,
  ROCK_RESTITUTION,
  ROCK_SPEED_CAP,
  ROCK_SPEED_MAX,
  ROCK_SPEED_MIN,
  SPLIT_KICK,
} from "../constants";
import { delta, wrap } from "./torus";
import type { Rock } from "./types";

export type Rng = () => number;

/** Masa en unidades de area: una grande pesa doce veces una chica. */
export const rockMass = (r: Rock): number => r.r * r.r;

export function makeRock(
  rng: Rng,
  x: number,
  y: number,
  size: number,
  heading: number,
  speedScale: number,
  trace: number,
): Rock {
  const speed = (ROCK_SPEED_MIN[size] + rng() * (ROCK_SPEED_MAX[size] - ROCK_SPEED_MIN[size])) * speedScale;
  const roll = 1.5 - size * 0.28;
  return {
    x,
    y,
    vx: Math.cos(heading) * speed,
    vy: Math.sin(heading) * speed,
    size,
    r: ROCK_RADII[size],
    hp: ROCK_HP[size],
    trace,
    fresh: 0,
    blastId: 0,
    hitFlash: 0,
    shape: Math.floor(rng() * 1024),
    spin: rng() * Math.PI * 2,
    spinSpeed: (rng() * 2 - 1) * roll,
    tumble: rng() * Math.PI * 2,
    tumbleSpeed: (rng() < 0.5 ? -1 : 1) * (0.35 + rng() * 0.65) * roll,
  };
}

/**
 * Parte una roca conservando el impulso: los pedazos siguen el rumbo de la madre y
 * se abren hacia los costados del golpe (`hitAngle`), no para cualquier lado.
 */
export function splitRock(rng: Rng, rock: Rock, hitAngle: number, speedScale: number, out: Rock[]): void {
  const sizes = rock.size === 4 ? [3, 3, 2, 2] : rock.size > 1 ? [rock.size - 1, rock.size - 1] : [];
  for (let i = 0; i < sizes.length; i++) {
    const size = sizes[i];
    const around = rock.size === 4 ? hitAngle + Math.PI / 4 + (i * Math.PI) / 2 : hitAngle + (i === 0 ? 1 : -1) * (Math.PI / 2);
    const dir = around + (rng() - 0.5) * 0.7;
    const child = makeRock(rng, rock.x, rock.y, size, dir, speedScale, 0);
    const kick = SPLIT_KICK[size] * (0.8 + rng() * 0.5) * speedScale;
    child.vx = rock.vx * 0.85 + Math.cos(dir) * kick + Math.cos(hitAngle) * kick * 0.35;
    child.vy = rock.vy * 0.85 + Math.sin(dir) * kick + Math.sin(hitAngle) * kick * 0.35;
    // Ninguna queda casi quieta: una roca parada es un blanco gratis.
    const speed = Math.hypot(child.vx, child.vy);
    const min = ROCK_SPEED_MIN[size] * speedScale;
    if (speed < min) {
      child.vx = Math.cos(dir) * min;
      child.vy = Math.sin(dir) * min;
    }
    const gap = Math.max(0, rock.r - child.r) * 0.72;
    child.x = rock.x + Math.cos(dir) * gap;
    child.y = rock.y + Math.sin(dir) * gap;
    child.fresh = 0.35;
    child.blastId = rock.blastId;
    out.push(child);
  }
}

export function moveRock(rock: Rock, dt: number, w: number, h: number): void {
  rock.spin += rock.spinSpeed * dt;
  rock.tumble += rock.tumbleSpeed * dt;
  if (rock.hitFlash > 0) rock.hitFlash -= dt;
  if (rock.trace > 0) {
    rock.trace -= dt;
    return;
  }
  if (rock.fresh > 0) rock.fresh -= dt;
  const cap = ROCK_SPEED_CAP[rock.size];
  const speed = Math.hypot(rock.vx, rock.vy);
  if (speed > cap) {
    // El exceso se va de a poco: un golpe fuerte se nota y despues se calma.
    const k = 1 - (1 - cap / speed) * (1 - Math.exp(-3 * dt));
    rock.vx *= k;
    rock.vy *= k;
  }
  rock.x = wrap(rock.x + rock.vx * dt, w);
  rock.y = wrap(rock.y + rock.vy * dt, h);
}

/**
 * Choque elastico entre dos rocas, con masa. Devuelve la fuerza del golpe (0 si no
 * se tocaron) y mueve las dos afuera en proporcion inversa a su peso.
 */
export function collideRocks(a: Rock, b: Rock, w: number, h: number): number {
  if (a.trace > 0 || b.trace > 0) return 0;
  if (a.fresh > 0 && b.fresh > 0) return 0;
  const dx = delta(a.x, b.x, w);
  const dy = delta(a.y, b.y, h);
  const min = (a.r + b.r) * 0.94;
  const d2 = dx * dx + dy * dy;
  if (d2 >= min * min || d2 === 0) return 0;
  const d = Math.sqrt(d2);
  const nx = dx / d;
  const ny = dy / d;
  const ma = rockMass(a);
  const mb = rockMass(b);
  const total = ma + mb;
  const overlap = min - d;
  a.x = wrap(a.x - nx * overlap * (mb / total), w);
  a.y = wrap(a.y - ny * overlap * (mb / total), h);
  b.x = wrap(b.x + nx * overlap * (ma / total), w);
  b.y = wrap(b.y + ny * overlap * (ma / total), h);
  const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (approach <= 0) return 0;
  const j = ((1 + ROCK_RESTITUTION) * approach) / total;
  a.vx -= j * mb * nx;
  a.vy -= j * mb * ny;
  b.vx += j * ma * nx;
  b.vy += j * ma * ny;
  return approach;
}
