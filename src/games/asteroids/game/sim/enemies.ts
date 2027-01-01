import {
  HUNTER_DASH_SPEED,
  HUNTER_DASH_TIME,
  HUNTER_HP,
  HUNTER_LOCK_FREEZE,
  HUNTER_LOCK_RANGE,
  HUNTER_LOCK_TIME,
  HUNTER_RADIUS,
  HUNTER_RECOVER_TIME,
  HUNTER_STALK_SPEED,
  MINE_FUSE,
  MINE_RADIUS,
  MINE_TRIGGER_RADIUS,
  SAUCER_AIM_TIME,
  SAUCER_ERROR,
  SAUCER_FIRE_EVERY,
  SAUCER_RADIUS,
  SAUCER_SPEED,
  TRACE_TIME,
} from "../constants";
import { delta, wrap, wrapAngle } from "./torus";
import type { Enemy, EnemyKind, Rock, Ship, WorldEvent } from "./types";

/**
 * IA de los enemigos: una maquina de estados chica por bicho y steering suave para
 * moverse (la velocidad persigue a una velocidad deseada con aceleracion limitada).
 * Cada ataque tiene un estado de aviso que se ve y se oye antes de lastimar.
 */
export interface EnemyWorld {
  readonly w: number;
  readonly h: number;
  readonly ship: Ship;
  readonly rocks: Rock[];
  readonly rng: () => number;
  /** Cuanto apura la oleada (1 = la primera). */
  readonly pressure: number;
  emit(e: WorldEvent): void;
  enemyFire(x: number, y: number, angle: number): void;
  mineBlast(e: Enemy): void;
}

const RADIUS: Record<EnemyKind, number> = { saucer: SAUCER_RADIUS, hunter: HUNTER_RADIUS, mine: MINE_RADIUS };

export function makeEnemy(world: EnemyWorld, kind: EnemyKind, x: number, y: number, reinforcement = false): Enemy {
  const heading = world.rng() < 0.5 ? 0 : Math.PI;
  const drift = world.rng() * Math.PI * 2;
  return {
    kind,
    state: kind === "saucer" ? "cruise" : kind === "hunter" ? "stalk" : "idle",
    x,
    y,
    vx: kind === "mine" ? Math.cos(drift) * 14 : 0,
    vy: kind === "mine" ? Math.sin(drift) * 14 : 0,
    r: RADIUS[kind],
    hp: kind === "hunter" ? HUNTER_HP : 1,
    angle: kind === "hunter" ? Math.atan2(world.ship.y - y, world.ship.x - x) : 0,
    t: 0,
    age: world.rng() * 6,
    trace: TRACE_TIME,
    blastId: 0,
    hitFlash: 0,
    heading,
    burst: 0,
    reinforcement,
    dead: false,
  };
}

function enter(e: Enemy, state: Enemy["state"]): void {
  e.state = state;
  e.t = 0;
}

/** Lleva la velocidad hacia la deseada sin pasar de `accel`. */
function steer(e: Enemy, wantX: number, wantY: number, accel: number, dt: number): void {
  const dx = wantX - e.vx;
  const dy = wantY - e.vy;
  const d = Math.hypot(dx, dy);
  const step = accel * dt;
  const k = d <= step ? 1 : step / d;
  e.vx += dx * k;
  e.vy += dy * k;
}

// Resultado del ultimo `avoidance`, para no crear un objeto por cuadro.
let pushX = 0;
let pushY = 0;

/** Empuje para no chocarse con las rocas cercanas. */
function avoidance(world: EnemyWorld, e: Enemy, range: number): void {
  pushX = 0;
  pushY = 0;
  for (const rock of world.rocks) {
    if (rock.trace > 0) continue;
    const dx = delta(rock.x, e.x, world.w);
    const dy = delta(rock.y, e.y, world.h);
    const reach = rock.r + e.r + range;
    const d2 = dx * dx + dy * dy;
    if (d2 >= reach * reach || d2 === 0) continue;
    const d = Math.sqrt(d2);
    const k = (1 - (d - rock.r - e.r) / range) * (1 / d);
    pushX += dx * k;
    pushY += dy * k;
  }
}

/** La nave en linea recta, sin dar la vuelta por el borde: asi se apunta. */
function canSee(world: EnemyWorld, e: Enemy): boolean {
  const s = world.ship;
  return s.alive && Math.abs(s.x - e.x) < world.w / 2 && Math.abs(s.y - e.y) < world.h / 2;
}

function updateSaucer(world: EnemyWorld, e: Enemy, dt: number): void {
  const s = world.ship;
  avoidance(world, e, 70);
  let wantX = Math.cos(e.heading) * SAUCER_SPEED * (0.9 + world.pressure * 0.1);
  let wantY = Math.sin(e.age * 1.25) * 62;
  if (s.alive) {
    // No se te viene encima: mantiene distancia.
    const dx = delta(s.x, e.x, world.w);
    const dy = delta(s.y, e.y, world.h);
    const d = Math.hypot(dx, dy) || 1;
    if (d < 190) {
      const k = (1 - d / 190) * 190;
      wantX += (dx / d) * k;
      wantY += (dy / d) * k;
    }
  }
  steer(e, wantX + pushX * 190, wantY + pushY * 190, 260, dt);

  if (e.state === "cruise") {
    const every = SAUCER_FIRE_EVERY / (0.75 + world.pressure * 0.25);
    if (e.t > every && canSee(world, e)) {
      enter(e, "aim");
      e.burst = world.pressure > 1.4 ? 2 : 1;
      world.emit({ type: "enemyAim", enemy: e });
    }
  } else if (e.t > SAUCER_AIM_TIME) {
    if (canSee(world, e)) {
      const error = (world.rng() * 2 - 1) * SAUCER_ERROR * (1.15 - 0.3 * (world.pressure - 1));
      world.enemyFire(e.x, e.y, Math.atan2(s.y - e.y, s.x - e.x) + error);
    }
    e.burst--;
    if (e.burst > 0) e.t = SAUCER_AIM_TIME - 0.24;
    else enter(e, "cruise");
  }
}

function updateHunter(world: EnemyWorld, e: Enemy, dt: number): void {
  const s = world.ship;
  const dx = delta(e.x, s.x, world.w);
  const dy = delta(e.y, s.y, world.h);
  const d = Math.hypot(dx, dy) || 1;
  const toShip = Math.atan2(dy, dx);
  const turn = (target: number, rate: number): void => {
    e.angle = wrapAngle(e.angle + wrapAngle(target - e.angle) * (1 - Math.exp(-rate * dt)));
  };

  switch (e.state) {
    case "stalk": {
      avoidance(world, e, 60);
      const speed = HUNTER_STALK_SPEED * (0.85 + world.pressure * 0.15);
      // Se acerca en curva, nunca en linea recta a la nave.
      const swing = Math.sin(e.age * 0.9) * 0.75;
      const go = s.alive ? toShip + swing : e.angle;
      steer(e, Math.cos(go) * speed + pushX * 210, Math.sin(go) * speed + pushY * 210, 300, dt);
      turn(s.alive ? toShip : Math.atan2(e.vy, e.vx), 4);
      if (e.t > 1.3 && s.alive && s.invulnerable <= 0.6 && d < HUNTER_LOCK_RANGE && canSee(world, e)) {
        enter(e, "lock");
        world.emit({ type: "hunterLock", enemy: e });
      }
      break;
    }
    case "lock":
      steer(e, 0, 0, 420, dt);
      if (!s.alive) enter(e, "stalk");
      else {
        if (e.t < HUNTER_LOCK_TIME - HUNTER_LOCK_FREEZE) turn(toShip, 9);
        if (e.t >= HUNTER_LOCK_TIME) {
          enter(e, "dash");
          world.emit({ type: "hunterDash", enemy: e });
        }
      }
      break;
    case "dash":
      e.vx = Math.cos(e.angle) * HUNTER_DASH_SPEED;
      e.vy = Math.sin(e.angle) * HUNTER_DASH_SPEED;
      if (e.t >= HUNTER_DASH_TIME) enter(e, "recover");
      break;
    default:
      // Aturdido despues de embestir: la ventana para bajarlo.
      e.vx *= Math.exp(-3.4 * dt);
      e.vy *= Math.exp(-3.4 * dt);
      e.angle = wrapAngle(e.angle + 2.2 * dt);
      if (e.t >= HUNTER_RECOVER_TIME) enter(e, "stalk");
  }
}

function updateMine(world: EnemyWorld, e: Enemy, dt: number): void {
  const s = world.ship;
  e.angle += (e.state === "armed" ? 5 : 0.5) * dt;
  if (e.state === "idle") {
    if (!s.alive || s.invulnerable > 0.4) return;
    const dx = delta(e.x, s.x, world.w);
    const dy = delta(e.y, s.y, world.h);
    if (dx * dx + dy * dy < MINE_TRIGGER_RADIUS * MINE_TRIGGER_RADIUS) {
      enter(e, "armed");
      world.emit({ type: "mineArmed", enemy: e });
    }
  } else if (e.t >= MINE_FUSE) {
    e.dead = true;
    world.mineBlast(e);
  }
}

export function updateEnemy(world: EnemyWorld, e: Enemy, dt: number): void {
  e.age += dt;
  if (e.hitFlash > 0) e.hitFlash -= dt;
  if (e.trace > 0) {
    e.trace -= dt;
    return;
  }
  e.t += dt;
  if (e.kind === "saucer") updateSaucer(world, e, dt);
  else if (e.kind === "hunter") updateHunter(world, e, dt);
  else updateMine(world, e, dt);
  e.x = wrap(e.x + e.vx * dt, world.w);
  e.y = wrap(e.y + e.vy * dt, world.h);
}

/** El cazador que embiste una roca queda aturdido en el acto. */
export function stunHunter(e: Enemy): void {
  enter(e, "recover");
  e.vx *= -0.3;
  e.vy *= -0.3;
}
