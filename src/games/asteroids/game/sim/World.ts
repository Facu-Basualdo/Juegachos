import {
  BOMB_RADIUS,
  BOMB_TIME,
  CAPSULE_LIFE,
  CAPSULE_PULL_RADIUS,
  CAPSULE_RADIUS,
  DROP_CHANCE,
  DROP_GAP,
  DROP_PITY,
  ENEMY_SHOT_LIFE,
  ENEMY_SHOT_RADIUS,
  ENEMY_SHOT_SPEED,
  FIELD_AREA,
  INVULNERABLE_GRACE,
  FIELD_MAX_ASPECT,
  HUNTER_SCORE,
  MAX_CAPSULES,
  MAX_SHOTS,
  MINE_BLAST_RADIUS,
  MINE_SCORE,
  POWER_KINDS,
  POWER_TIME,
  type PowerKind,
  RAY_COOLDOWN,
  RAY_HALF_WIDTH,
  RAY_LENGTH,
  REINFORCEMENT_SCORE,
  RESPAWN_CLEARANCE,
  RESPAWN_DELAY,
  RESPAWN_INVULNERABLE,
  ROCK_RADII,
  ROCK_SCORES,
  SAUCER_SCORE,
  SHIP_DRAG,
  SHIP_HIT_RADIUS,
  SHIP_MASS,
  SHIP_ROTATION_SPEED,
  SHIP_SHIELD_RADIUS,
  SHIP_SIZE,
  SHIP_THRUST,
  SHOT_COOLDOWN,
  SHOT_LIFE,
  SHOT_RADIUS,
  SHOT_SPEED,
  SLOW_FACTOR,
  SPAWN_MIN_DIST,
  START_LIVES,
  TRACE_TIME,
  TRIPLE_SPREAD,
  WAVE_BREAK,
  WAVE_PATIENCE,
  WAVE_PATIENCE_REPEAT,
} from "../constants";
import { makeEnemy, stunHunter, updateEnemy, type EnemyWorld } from "./enemies";
import { collideRocks, makeRock, moveRock, rockMass, splitRock } from "./rocks";
import { delta, wrap, wrapAngle } from "./torus";
import type { Blast, Capsule, Enemy, RayShot, Rock, Ship, ShipControls, Shot, WorldEvent } from "./types";
import { buildWave, waveSpeed, type SpawnOrder } from "./waves";

/** Paso maximo de la simulacion: a 30 fps se parte el cuadro en varios. */
const MAX_STEP = 1 / 90;

/**
 * Toda la partida, sin dibujo ni sonido ni DOM: se puede correr en Node a mil por
 * hora (asi se afino la dificultad). Lo que pasa se publica en `events` y el juego
 * lo consume despues de cada `update`.
 */
export class World implements EnemyWorld {
  w = 1027;
  h = 642;
  readonly rng: () => number;
  readonly ship: Ship = {
    x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, alive: true, thrusting: false, invulnerable: 0, respawnIn: 0,
  };
  rocks: Rock[] = [];
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  enemyShots: Shot[] = [];
  capsules: Capsule[] = [];
  blasts: Blast[] = [];
  rays: RayShot[] = [];
  readonly events: WorldEvent[] = [];
  /** Segundos que le quedan a cada mejora. */
  readonly power: Record<PowerKind, number> = { triple: 0, ray: 0, shield: 0, slow: 0, bomb: 0 };

  score = 0;
  lives = START_LIVES;
  wave = 0;
  waveName = "";
  over = false;
  time = 0;

  private cooldown = 0;
  private grace = 0;
  private orders: SpawnOrder[] = [];
  private waveTime = 0;
  private breakLeft = 0;
  private hurryAt = WAVE_PATIENCE;
  private sinceDrop = 0;
  private dropGap = 0;
  private lastDrop: PowerKind | null = null;
  private blastCounter = 0;
  private speedScale = 1;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  get pressure(): number {
    return this.speedScale;
  }

  emit(e: WorldEvent): void {
    this.events.push(e);
  }

  /** Adapta la forma del campo a la pantalla sin cambiar su area. */
  setAspect(aspect: number): void {
    const a = Math.min(FIELD_MAX_ASPECT, Math.max(1 / FIELD_MAX_ASPECT, aspect));
    const w = Math.sqrt(FIELD_AREA * a);
    const h = FIELD_AREA / w;
    const kx = w / this.w;
    const ky = h / this.h;
    this.w = w;
    this.h = h;
    this.ship.x *= kx;
    this.ship.y *= ky;
    for (const list of [this.rocks, this.enemies, this.shots, this.enemyShots, this.capsules, this.blasts, this.rays]) {
      for (const o of list) {
        o.x *= kx;
        o.y *= ky;
      }
    }
  }

  reset(): void {
    this.rocks = [];
    this.enemies = [];
    this.shots = [];
    this.enemyShots = [];
    this.capsules = [];
    this.blasts = [];
    this.rays = [];
    this.events.length = 0;
    for (const k of POWER_KINDS) this.power[k] = 0;
    this.score = 0;
    this.lives = START_LIVES;
    this.wave = 0;
    this.waveName = "";
    this.over = false;
    this.time = 0;
    this.cooldown = 0;
    this.orders = [];
    this.breakLeft = 0;
    this.sinceDrop = 0;
    this.dropGap = 0;
    this.lastDrop = null;
    this.placeShip(this.w / 2, this.h / 2);
    this.ship.invulnerable = 0;
  }

  /** Rocas de fondo para la pantalla de inicio. */
  seedAttract(): void {
    this.reset();
    for (const size of [4, 3, 3, 3, 2, 2, 2, 1, 1, 1]) {
      const a = this.rng() * Math.PI * 2;
      this.rocks.push(makeRock(this.rng, this.rng() * this.w, this.rng() * this.h, size, a, 0.8, 0));
    }
  }

  /** Arranca la primera oleada: las rocas se trazan recien con el YA. */
  begin(): void {
    this.startWave(1);
  }

  update(dt: number, controls: ShipControls): void {
    if (this.over) return;
    const steps = Math.max(1, Math.ceil(dt / MAX_STEP));
    const h = dt / steps;
    for (let i = 0; i < steps && !this.over; i++) this.step(h, controls);
  }

  /** El mundo sigue rodando sin nave ni reglas (menu, cuenta regresiva, final). */
  drift(dt: number): void {
    for (const rock of this.rocks) moveRock(rock, dt, this.w, this.h);
    this.bounceRocks();
    for (const s of this.enemyShots) this.moveShot(s, dt);
    this.updateBlastClocks(dt);
  }

  private step(dt: number, controls: ShipControls): void {
    this.time += dt;
    // La camara lenta frena a todos menos a la nave y a sus disparos.
    const slow = this.power.slow > 0;
    const worldDt = slow ? dt * SLOW_FACTOR : dt;

    this.updatePowers(dt);
    this.updateShip(dt, controls);
    this.updateShots(dt, worldDt);
    this.holdTraces(worldDt);
    for (const rock of this.rocks) moveRock(rock, worldDt, this.w, this.h);
    this.bounceRocks();
    for (const e of this.enemies) updateEnemy(this, e, worldDt);
    this.updateCapsules(dt);
    this.updateBlasts(worldDt, dt);

    this.hitRocksWithShots();
    this.hitEnemiesWithShots();
    this.hitEnemiesWithRocks();
    this.hitShip();

    this.sweep();
    this.updateWave(worldDt);
  }

  // ------------------------------------------------------------------ nave

  private placeShip(x: number, y: number): void {
    const s = this.ship;
    s.x = x;
    s.y = y;
    s.vx = 0;
    s.vy = 0;
    s.angle = -Math.PI / 2;
    s.alive = true;
    s.thrusting = false;
    s.respawnIn = 0;
  }

  private updateShip(dt: number, c: ShipControls): void {
    const s = this.ship;
    if (!s.alive) {
      s.thrusting = false;
      s.respawnIn -= dt;
      if (s.respawnIn <= 0) this.respawn();
      return;
    }
    if (c.turn !== 0) s.angle = wrapAngle(s.angle + c.turn * SHIP_ROTATION_SPEED * dt);
    else if (c.aim !== null) {
      const diff = wrapAngle(c.aim - s.angle);
      const max = SHIP_ROTATION_SPEED * dt;
      s.angle = wrapAngle(s.angle + Math.max(-max, Math.min(max, diff)));
    }
    s.thrusting = c.thrust;
    if (c.thrust) {
      s.vx += Math.cos(s.angle) * SHIP_THRUST * dt;
      s.vy += Math.sin(s.angle) * SHIP_THRUST * dt;
    }
    const drag = Math.exp(-SHIP_DRAG * dt);
    s.vx *= drag;
    s.vy *= drag;
    s.x = wrap(s.x + s.vx * dt, this.w);
    s.y = wrap(s.y + s.vy * dt, this.h);
    if (s.invulnerable > 0) {
      // No vence con algo encima: se estira hasta que haya aire (con tope).
      if (s.invulnerable > dt * 2 || this.grace <= 0 || this.clearance(s.x, s.y) > 62) s.invulnerable -= dt;
      else this.grace -= dt;
    }
    if (this.cooldown > 0) this.cooldown -= dt;
    if (c.fire && this.cooldown <= 0) this.fire();
  }

  private fire(): void {
    const s = this.ship;
    if (this.power.ray > 0) {
      this.cooldown = RAY_COOLDOWN;
      this.castRay();
      this.emit({ type: "shot", weapon: "ray" });
      return;
    }
    const triple = this.power.triple > 0;
    if (this.shots.length + (triple ? 3 : 1) > MAX_SHOTS) return;
    this.cooldown = SHOT_COOLDOWN;
    for (let i = triple ? -1 : 0; i <= (triple ? 1 : 0); i++) {
      const a = s.angle + i * TRIPLE_SPREAD;
      this.shots.push({
        x: wrap(s.x + Math.cos(s.angle) * SHIP_SIZE * 1.2, this.w),
        y: wrap(s.y + Math.sin(s.angle) * SHIP_SIZE * 1.2, this.h),
        vx: Math.cos(a) * SHOT_SPEED + s.vx,
        vy: Math.sin(a) * SHOT_SPEED + s.vy,
        life: SHOT_LIFE,
      });
    }
    this.emit({ type: "shot", weapon: triple ? "triple" : "normal" });
  }

  /** El rayo atraviesa todo en linea recta y da la vuelta por los bordes. */
  private castRay(): void {
    const s = this.ship;
    this.rays.push({ x: s.x, y: s.y, angle: s.angle, life: 0.16 });
    const dx = Math.cos(s.angle);
    const dy = Math.sin(s.angle);
    const touches = (x: number, y: number, r: number): boolean => {
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const rx = x + ox * this.w - s.x;
          const ry = y + oy * this.h - s.y;
          const along = rx * dx + ry * dy;
          if (along < 0 || along > RAY_LENGTH) continue;
          if (Math.abs(rx * dy - ry * dx) < r + RAY_HALF_WIDTH) return true;
        }
      }
      return false;
    };
    const count = this.rocks.length; // los pedazos nuevos no se comen el mismo rayo
    for (let i = 0; i < count; i++) {
      const rock = this.rocks[i];
      if (rock.trace <= 0 && rock.hp > 0 && touches(rock.x, rock.y, rock.r)) this.damageRock(rock, 2, s.angle);
    }
    for (const e of this.enemies) {
      if (e.trace <= 0 && !e.dead && touches(e.x, e.y, e.r)) this.damageEnemy(e, 2);
    }
  }

  /** Reaparece en el medio si hay lugar; si no, en el punto mas despejado. */
  private respawn(): void {
    const s = this.ship;
    let bestX = this.w / 2;
    let bestY = this.h / 2;
    let best = this.clearance(bestX, bestY);
    for (let i = 0; i < 40 && best < RESPAWN_CLEARANCE; i++) {
      const x = this.rng() * this.w;
      const y = this.rng() * this.h;
      const c = this.clearance(x, y);
      if (c > best) {
        best = c;
        bestX = x;
        bestY = y;
      }
    }
    // Todavia no hay aire: espera un poco mas, pero no para siempre.
    if (best < RESPAWN_CLEARANCE * 0.55 && s.respawnIn > -2.5) return;
    this.placeShip(bestX, bestY);
    s.invulnerable = RESPAWN_INVULNERABLE;
    this.grace = INVULNERABLE_GRACE;
    this.emit({ type: "respawn", x: bestX, y: bestY });
  }

  /** Distancia libre alrededor de un punto, mirando tambien donde va a estar todo en 1 s. */
  private clearance(x: number, y: number): number {
    let min = Infinity;
    const check = (o: { x: number; y: number; vx: number; vy: number; r: number }): void => {
      for (let t = 0; t <= 1; t += 0.5) {
        const d = Math.hypot(delta(x, o.x + o.vx * t, this.w), delta(y, o.y + o.vy * t, this.h)) - o.r;
        if (d < min) min = d;
      }
    };
    for (const r of this.rocks) check(r);
    for (const e of this.enemies) check(e);
    return min;
  }

  // -------------------------------------------------------------- disparos

  private moveShot(s: Shot, dt: number): void {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
  }

  private updateShots(dt: number, worldDt: number): void {
    for (const s of this.shots) {
      this.moveShot(s, dt);
      s.x = wrap(s.x, this.w);
      s.y = wrap(s.y, this.h);
    }
    for (const s of this.enemyShots) {
      this.moveShot(s, worldDt);
      // Los enemigos no dan la vuelta: un tiro que entra por la espalda no avisa.
      if (s.x < -8 || s.x > this.w + 8 || s.y < -8 || s.y > this.h + 8) s.life = 0;
    }
    for (const r of this.rays) r.life -= dt;
  }

  enemyFire(x: number, y: number, angle: number): void {
    this.enemyShots.push({
      x,
      y,
      vx: Math.cos(angle) * ENEMY_SHOT_SPEED,
      vy: Math.sin(angle) * ENEMY_SHOT_SPEED,
      life: ENEMY_SHOT_LIFE,
    });
    this.emit({ type: "enemyShot", x, y });
  }

  private near(ax: number, ay: number, bx: number, by: number, r: number): boolean {
    const dx = delta(ax, bx, this.w);
    if (dx > r || dx < -r) return false;
    const dy = delta(ay, by, this.h);
    return dx * dx + dy * dy < r * r;
  }

  private hitRocksWithShots(): void {
    for (const s of this.shots) {
      if (s.life <= 0) continue;
      const count = this.rocks.length;
      for (let i = 0; i < count; i++) {
        const rock = this.rocks[i];
        if (rock.trace > 0 || rock.hp <= 0) continue;
        if (!this.near(s.x, s.y, rock.x, rock.y, rock.r + SHOT_RADIUS)) continue;
        s.life = 0;
        this.damageRock(rock, 1, Math.atan2(s.vy, s.vx));
        break;
      }
    }
  }

  private hitEnemiesWithShots(): void {
    for (const s of this.shots) {
      if (s.life <= 0) continue;
      for (const e of this.enemies) {
        if (e.trace > 0 || e.dead) continue;
        if (!this.near(s.x, s.y, e.x, e.y, e.r + SHOT_RADIUS + 2)) continue;
        s.life = 0;
        this.damageEnemy(e, 1);
        break;
      }
    }
  }

  // ------------------------------------------------------------ romper cosas

  private damageRock(rock: Rock, amount: number, hitAngle: number, points = true): void {
    rock.hp -= amount;
    if (rock.hp > 0) {
      rock.hitFlash = 0.18;
      rock.vx += Math.cos(hitAngle) * 6;
      rock.vy += Math.sin(hitAngle) * 6;
      this.emit({ type: "rockHit", rock });
      return;
    }
    rock.hp = 0;
    const gained = points ? ROCK_SCORES[rock.size] : 0;
    this.score += gained;
    splitRock(this.rng, rock, hitAngle, this.speedScale, this.rocks);
    this.emit({ type: "rockBreak", rock, points: gained });
    if (points) this.maybeDrop(rock.x, rock.y, DROP_CHANCE[rock.size] + this.sinceDrop * DROP_PITY);
  }

  private damageEnemy(e: Enemy, amount: number): void {
    if (e.dead) return;
    e.hp -= amount;
    if (e.hp > 0) {
      e.hitFlash = 0.2;
      this.emit({ type: "enemyHit", enemy: e });
      return;
    }
    e.dead = true;
    const points = e.reinforcement
      ? REINFORCEMENT_SCORE
      : e.kind === "saucer" ? SAUCER_SCORE : e.kind === "hunter" ? HUNTER_SCORE : MINE_SCORE;
    this.score += points;
    this.emit({ type: "enemyBreak", enemy: e, points });
    if (e.kind === "mine") this.addBlast(e.x, e.y, MINE_BLAST_RADIUS, 0.28, "mine-shot");
    else if (!e.reinforcement) this.maybeDrop(e.x, e.y, 1);
  }

  mineBlast(e: Enemy): void {
    this.emit({ type: "enemyBreak", enemy: e, points: 0 });
    this.addBlast(e.x, e.y, MINE_BLAST_RADIUS, 0.28, "mine");
  }

  private addBlast(x: number, y: number, maxRadius: number, duration: number, source: Blast["source"]): void {
    const blast: Blast = { x, y, radius: 0, maxRadius, time: 0, duration, id: ++this.blastCounter, source };
    this.blasts.push(blast);
    this.emit({ type: "blast", blast });
  }

  private updateBlastClocks(dt: number): void {
    for (const b of this.blasts) {
      b.time += dt;
      const k = Math.min(1, b.time / b.duration);
      b.radius = b.maxRadius * (1 - (1 - k) * (1 - k));
    }
    this.blasts = this.blasts.filter((b) => b.time < b.duration);
  }

  /** La onda toca cada cosa una sola vez, cuando el frente la alcanza. */
  private updateBlasts(worldDt: number, dt: number): void {
    if (this.blasts.length === 0) return;
    // La bomba es del jugador: no la frena la camara lenta.
    this.updateBlastClocks(this.blasts.some((b) => b.source === "bomb") ? dt : worldDt);
    for (const b of this.blasts) {
      const count = this.rocks.length;
      for (let i = 0; i < count; i++) {
        const rock = this.rocks[i];
        if (rock.hp <= 0 || rock.trace > 0 || rock.blastId === b.id) continue;
        if (!this.near(b.x, b.y, rock.x, rock.y, b.radius + rock.r * 0.7)) continue;
        rock.blastId = b.id;
        const out = Math.atan2(delta(b.y, rock.y, this.h), delta(b.x, rock.x, this.w));
        this.damageRock(rock, 3, out, b.source !== "mine");
      }
      for (const e of this.enemies) {
        if (e.dead || e.trace > 0 || e.blastId === b.id) continue;
        if (!this.near(b.x, b.y, e.x, e.y, b.radius + e.r * 0.5)) continue;
        e.blastId = b.id;
        this.damageEnemy(e, 3);
      }
      if (b.source === "bomb") {
        for (const s of this.enemyShots) if (this.near(b.x, b.y, s.x, s.y, b.radius)) s.life = 0;
      }
      const s = this.ship;
      if (b.source === "mine" && s.alive && this.near(b.x, b.y, s.x, s.y, b.radius + SHIP_HIT_RADIUS * 0.4)) {
        this.strikeShip(b.x, b.y);
      }
    }
  }

  // ---------------------------------------------------------------- choques

  private bounceRocks(): void {
    const list = this.rocks;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const force = collideRocks(list[i], list[j], this.w, this.h);
        if (force > 70) {
          const a = list[i];
          const b = list[j];
          const k = a.r / (a.r + b.r);
          this.emit({
            type: "bump",
            x: wrap(a.x + delta(a.x, b.x, this.w) * k, this.w),
            y: wrap(a.y + delta(a.y, b.y, this.h) * k, this.h),
            force,
          });
        }
      }
    }
  }

  private hitEnemiesWithRocks(): void {
    for (const e of this.enemies) {
      if (e.dead || e.trace > 0) continue;
      const count = this.rocks.length;
      for (let i = 0; i < count; i++) {
        const rock = this.rocks[i];
        if (rock.trace > 0 || rock.hp <= 0) continue;
        if (!this.near(e.x, e.y, rock.x, rock.y, e.r + rock.r * 0.9)) continue;
        if (e.kind === "hunter" && e.state === "dash") {
          // Hacerlo embestir una roca es la jugada: la parte y queda aturdido.
          this.damageRock(rock, 3, e.angle, false);
          stunHunter(e);
          this.damageEnemy(e, 1);
          break;
        }
        this.shove(rock, e, 60);
      }
    }
  }

  /** Separa a `o` de una roca y los hace rebotar. `mass` es la de `o`. */
  private shove(rock: Rock, o: { x: number; y: number; vx: number; vy: number }, mass: number, radius = 0): number {
    const dx = delta(rock.x, o.x, this.w);
    const dy = delta(rock.y, o.y, this.h);
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d;
    const ny = dy / d;
    if (radius > 0) {
      const overlap = rock.r + radius - d;
      if (overlap > 0) {
        o.x = wrap(o.x + nx * overlap, this.w);
        o.y = wrap(o.y + ny * overlap, this.h);
      }
    }
    const approach = (rock.vx - o.vx) * nx + (rock.vy - o.vy) * ny;
    if (approach <= 0) return 0;
    const mr = rockMass(rock);
    const j = (1.8 * approach) / (mr + mass);
    o.vx += j * mr * nx;
    o.vy += j * mr * ny;
    rock.vx -= j * mass * nx;
    rock.vy -= j * mass * ny;
    return approach;
  }

  private hitShip(): void {
    const s = this.ship;
    if (!s.alive) return;
    const shielded = s.invulnerable > 0 || this.power.shield > 0;
    const reach = shielded ? SHIP_SHIELD_RADIUS : SHIP_HIT_RADIUS;
    for (const rock of this.rocks) {
      if (rock.trace > 0 || rock.hp <= 0) continue;
      // El 0.93 deja pasar el roce con los picos: la malla no es un circulo.
      if (!this.near(s.x, s.y, rock.x, rock.y, rock.r * 0.93 + reach)) continue;
      if (!shielded) {
        this.breakShip();
        return;
      }
      const force = this.shove(rock, s, SHIP_MASS, reach);
      if (force > 0) {
        if (s.invulnerable > 0) this.emit({ type: "shieldHit", x: s.x, y: s.y, broke: false });
        else this.strikeShip(rock.x, rock.y);
      }
    }
    for (const e of this.enemies) {
      if (!s.alive) return;
      if (e.dead || e.trace > 0 || e.kind === "mine") continue;
      if (!this.near(s.x, s.y, e.x, e.y, e.r * 0.85 + reach)) continue;
      if (e.kind === "hunter" && e.state === "dash" && shielded) stunHunter(e);
      if (s.invulnerable > 0) continue;
      this.strikeShip(e.x, e.y);
      this.damageEnemy(e, 1);
    }
    for (const b of this.enemyShots) {
      if (!s.alive) return;
      if (b.life <= 0 || !this.near(s.x, s.y, b.x, b.y, ENEMY_SHOT_RADIUS + reach)) continue;
      b.life = 0;
      if (s.invulnerable > 0) this.emit({ type: "shieldHit", x: b.x, y: b.y, broke: false });
      else this.strikeShip(b.x, b.y);
    }
  }

  /** Un golpe a la nave: lo paga el escudo si esta, si no una vida. */
  private strikeShip(x: number, y: number): void {
    const s = this.ship;
    if (!s.alive || s.invulnerable > 0) return;
    if (this.power.shield > 0) {
      this.power.shield = 0;
      s.invulnerable = 0.9;
      this.emit({ type: "shieldHit", x, y, broke: true });
      this.emit({ type: "powerEnd", kind: "shield" });
      return;
    }
    this.breakShip();
  }

  private breakShip(): void {
    const s = this.ship;
    if (!s.alive) return;
    s.alive = false;
    s.respawnIn = RESPAWN_DELAY;
    this.lives--;
    for (const k of POWER_KINDS) this.power[k] = 0;
    this.enemyShots.length = 0;
    this.emit({ type: "shipBreak", x: s.x, y: s.y, vx: s.vx, vy: s.vy, angle: s.angle });
    if (this.lives <= 0) {
      this.over = true;
      this.emit({ type: "gameOver" });
    }
  }

  // ---------------------------------------------------------------- mejoras

  private maybeDrop(x: number, y: number, chance: number): void {
    this.sinceDrop++;
    if (this.dropGap > 0 || this.capsules.length >= MAX_CAPSULES || this.rng() >= chance) return;
    this.sinceDrop = 0;
    this.dropGap = DROP_GAP;
    let kind: PowerKind;
    do kind = POWER_KINDS[Math.floor(this.rng() * POWER_KINDS.length)];
    while (kind === this.lastDrop || this.power[kind] > 0);
    this.lastDrop = kind;
    const a = this.rng() * Math.PI * 2;
    const capsule: Capsule = { x, y, vx: Math.cos(a) * 26, vy: Math.sin(a) * 26, kind, life: CAPSULE_LIFE, age: 0 };
    this.capsules.push(capsule);
    this.emit({ type: "capsule", capsule });
  }

  private updateCapsules(dt: number): void {
    const s = this.ship;
    for (const c of this.capsules) {
      c.life -= dt;
      c.age += dt;
      if (s.alive) {
        const dx = delta(c.x, s.x, this.w);
        const dy = delta(c.y, s.y, this.h);
        const d = Math.hypot(dx, dy) || 1;
        if (d < CAPSULE_RADIUS + SHIP_SIZE + 4) {
          c.life = 0;
          this.takePower(c);
          continue;
        }
        if (d < CAPSULE_PULL_RADIUS) {
          const pull = 520 * (1 - d / CAPSULE_PULL_RADIUS) * dt;
          c.vx += (dx / d) * pull;
          c.vy += (dy / d) * pull;
        }
      }
      c.x = wrap(c.x + c.vx * dt, this.w);
      c.y = wrap(c.y + c.vy * dt, this.h);
    }
  }

  private takePower(c: Capsule): void {
    this.emit({ type: "power", kind: c.kind, x: c.x, y: c.y });
    if (c.kind === "bomb") {
      this.addBlast(this.ship.x, this.ship.y, BOMB_RADIUS, BOMB_TIME, "bomb");
      return;
    }
    // Triple y rayo comparten el caniion: el ultimo manda.
    if (c.kind === "triple") this.power.ray = 0;
    if (c.kind === "ray") this.power.triple = 0;
    this.power[c.kind] = POWER_TIME[c.kind];
  }

  private updatePowers(dt: number): void {
    if (this.dropGap > 0) this.dropGap -= dt;
    for (const k of POWER_KINDS) {
      if (this.power[k] <= 0) continue;
      this.power[k] -= dt;
      if (this.power[k] <= 0) {
        this.power[k] = 0;
        this.emit({ type: "powerEnd", kind: k });
      }
    }
  }

  // ---------------------------------------------------------------- oleadas

  private startWave(n: number): void {
    this.wave = n;
    this.speedScale = waveSpeed(n);
    const def = buildWave(n, this.rng);
    this.waveName = def.name;
    this.orders = def.orders;
    this.waveTime = 0;
    this.hurryAt = WAVE_PATIENCE;
    this.emit({ type: "waveStart", wave: n, name: def.name, tip: def.tip });
  }

  private updateWave(dt: number): void {
    if (this.breakLeft > 0) {
      this.breakLeft -= dt;
      if (this.breakLeft <= 0) this.startWave(this.wave + 1);
      return;
    }
    if (this.wave === 0) return;
    this.waveTime += dt;
    for (const o of this.orders) {
      if (o.at > this.waveTime) continue;
      this.spawn(o);
      o.at = Infinity;
    }
    if (this.orders.length > 0) this.orders = this.orders.filter((o) => o.at !== Infinity);
    // Apurados: llega un cazador si quedo algo dando vueltas.
    if (this.waveTime > this.hurryAt) {
      this.hurryAt += WAVE_PATIENCE_REPEAT;
      if (this.enemies.filter((e) => e.reinforcement).length < 2) {
        const p = this.safeSpot(20);
        this.enemies.push(makeEnemy(this, "hunter", p.x, p.y, true));
        this.emit({ type: "hurry" });
      }
    }
    const pending = this.orders.length > 0 || this.rocks.length > 0 || this.enemies.some((e) => !e.reinforcement);
    if (!pending && this.ship.alive) {
      const points = this.wave * 50;
      this.score += points;
      this.breakLeft = WAVE_BREAK;
      this.emit({ type: "waveClear", wave: this.wave, points });
    }
  }

  private spawn(o: SpawnOrder): void {
    if (o.what !== "rock") {
      const p = this.safeSpot(30);
      this.enemies.push(makeEnemy(this, o.what, p.x, p.y));
      return;
    }
    const r = ROCK_RADII[o.size];
    const p = this.safeSpot(r);
    // El rumbo nunca apunta derecho a la nave: como mucho la cruza de costado.
    const away = Math.atan2(delta(this.ship.y, p.y, this.h), delta(this.ship.x, p.x, this.w));
    const heading = o.heading ?? away + (this.rng() * 2 - 1) * 2.1;
    const wobble = o.heading === undefined ? 0 : (this.rng() - 0.5) * 0.5;
    this.rocks.push(makeRock(this.rng, p.x, p.y, o.size, heading + wobble, this.speedScale, TRACE_TIME));
  }

  /** Un lugar lejos de la nave (donde esta y donde va a estar) y sin nada encima. */
  private safeSpot(r: number): { x: number; y: number } {
    const s = this.ship;
    const nextX = s.x + s.vx * TRACE_TIME * 0.7;
    const nextY = s.y + s.vy * TRACE_TIME * 0.7;
    let best = -Infinity;
    let x = 0;
    let y = 0;
    for (let i = 0; i < 28; i++) {
      const cx = this.rng() * this.w;
      const cy = this.rng() * this.h;
      const d = Math.min(
        Math.hypot(delta(s.x, cx, this.w), delta(s.y, cy, this.h)),
        Math.hypot(delta(nextX, cx, this.w), delta(nextY, cy, this.h)),
      ) - r;
      let room = Infinity;
      for (const o of this.rocks) room = Math.min(room, Math.hypot(delta(o.x, cx, this.w), delta(o.y, cy, this.h)) - o.r - r);
      for (const o of this.enemies) room = Math.min(room, Math.hypot(delta(o.x, cx, this.w), delta(o.y, cy, this.h)) - o.r - r);
      const score = Math.min(0, d - (SPAWN_MIN_DIST - 45)) * 10 + Math.min(40, room);
      if (score > best) {
        best = score;
        x = cx;
        y = cy;
      }
      if (score >= 40) break;
    }
    return { x, y };
  }

  private sweep(): void {
    if (this.rocks.some((r) => r.hp <= 0)) this.rocks = this.rocks.filter((r) => r.hp > 0);
    if (this.enemies.some((e) => e.dead)) this.enemies = this.enemies.filter((e) => !e.dead);
    if (this.shots.some((s) => s.life <= 0)) this.shots = this.shots.filter((s) => s.life > 0);
    if (this.enemyShots.some((s) => s.life <= 0)) this.enemyShots = this.enemyShots.filter((s) => s.life > 0);
    if (this.capsules.some((c) => c.life <= 0)) this.capsules = this.capsules.filter((c) => c.life > 0);
    if (this.rays.some((r) => r.life <= 0)) this.rays = this.rays.filter((r) => r.life > 0);
  }

  /**
   * Ultimo control antes de que algo trazado cobre vida: si la nave se metio debajo
   * del trazo, espera a que salga. Con esto nada puede "aparecer encima".
   */
  private holdTraces(dt: number): void {
    const s = this.ship;
    if (!s.alive) return;
    const hold = (o: { x: number; y: number; r: number; trace: number }): void => {
      if (o.trace <= 0 || o.trace > dt) return;
      if (this.near(s.x, s.y, o.x, o.y, o.r + SHIP_SHIELD_RADIUS + 34)) o.trace = dt * 1.5;
    };
    for (const r of this.rocks) hold(r);
    for (const e of this.enemies) hold(e);
  }
}
