import {
  CAPSULE_LIFE,
  CAPSULE_RADIUS,
  ENEMY_SHOT_RADIUS,
  HUNTER_DASH_SPEED,
  HUNTER_DASH_TIME,
  HUNTER_LOCK_FREEZE,
  HUNTER_LOCK_TIME,
  MINE_BLAST_RADIUS,
  MINE_FUSE,
  POWER_TIME,
  RAY_LENGTH,
  RESPAWN_INVULNERABLE,
  SHIP_SHIELD_RADIUS,
  SHIP_SIZE,
  TRACE_TIME,
} from "../constants";
import type { World } from "../sim/World";
import type { Blast, Capsule, Enemy, Rock } from "../sim/types";
import type { BeamRenderer } from "./BeamRenderer";
import type { Debris } from "./Debris";
import { GIFT, MATTER, SHIP, THREAT } from "./palette";
import { EDGE_FRONT, EDGE_OUTLINE, type EdgeSink, eachEdge } from "./RockMesh";
import {
  CAPSULE_HULL,
  ENEMY_SHOT,
  HUNTER_DETAIL,
  HUNTER_HULL,
  MINE_DETAIL,
  MINE_HULL,
  POWER_GLYPH,
  SAUCER_DETAIL,
  SAUCER_HULL,
  SHIP_DETAIL,
  SHIP_HULL,
} from "./shapes";

/** Dibuja el estado del mundo con el haz. No guarda nada del juego: solo lo mira. */
export class Scene {
  private readonly beam: BeamRenderer;
  private readonly offsets = new Float32Array(8);
  // Como se dibuja la roca actual (la funcion de aristas es una sola, sin clausuras).
  private heat = 1;
  private traced = 1;
  private hit = 1;
  private worn = 0;
  private small = false;
  private time = 0;
  /** 0..1: cuanto de la nave trazo el haz (entrada de la cuenta regresiva). */
  shipReveal = 1;
  /** Unidades del campo por pixel de CSS. */
  px = 1;

  constructor(beam: BeamRenderer) {
    this.beam = beam;
  }

  draw(world: World, debris: Debris, dt: number, showShip: boolean): void {
    this.time += dt;
    for (const c of world.capsules) {
      for (let i = this.copies(world, c.x, c.y, 40) - 1; i >= 0; i--) {
        this.toCopy(i);
        this.capsule(c);
      }
    }
    for (const r of world.rocks) {
      for (let i = this.copies(world, r.x, r.y, r.r * 1.3) - 1; i >= 0; i--) {
        this.toCopy(i);
        this.rock(r);
      }
    }
    for (const b of world.blasts) {
      for (let i = this.copies(world, b.x, b.y, b.maxRadius) - 1; i >= 0; i--) {
        this.toCopy(i);
        this.blast(b);
      }
    }
    for (const e of world.enemies) {
      for (let i = this.copies(world, e.x, e.y, e.kind === "mine" ? MINE_BLAST_RADIUS : 44) - 1; i >= 0; i--) {
        this.toCopy(i);
        this.enemy(e);
      }
    }
    debris.draw(this.beam);

    for (const s of world.shots) {
      const k = 15 / Math.hypot(s.vx, s.vy);
      const fade = Math.min(1, s.life * 9);
      for (let i = this.copies(world, s.x, s.y, 16) - 1; i >= 0; i--) {
        this.toCopy(i);
        this.beam.stroke(s.x - s.vx * k, s.y - s.vy * k, s.x, s.y, SHIP, 1.9 * fade);
      }
    }
    for (const s of world.enemyShots) {
      this.beam.shape(ENEMY_SHOT, s.x, s.y, this.time * 7, ENEMY_SHOT_RADIUS * 1.25, THREAT, 1.5);
      this.beam.dot(s.x, s.y, THREAT, 1.2);
    }
    for (const r of world.rays) this.ray(world, r.x, r.y, r.angle, r.life / 0.16);
    if (showShip && world.ship.alive) {
      for (let i = this.copies(world, world.ship.x, world.ship.y, 46) - 1; i >= 0; i--) {
        this.toCopy(i);
        this.ship(world);
      }
    }
    this.beam.setOffset(0, 0);
  }

  /**
   * Cuantas veces hay que repetir un dibujo para que se vea en los bordes que toca: el
   * campo es un toro y se tiene que notar. La copia 0 es la original.
   */
  private copies(world: World, x: number, y: number, r: number): number {
    const o = this.offsets;
    const ox = x < r ? world.w : x > world.w - r ? -world.w : 0;
    const oy = y < r ? world.h : y > world.h - r ? -world.h : 0;
    let n = 1;
    if (ox !== 0) {
      o[n * 2] = ox;
      o[n * 2 + 1] = 0;
      n++;
    }
    if (oy !== 0) {
      o[n * 2] = 0;
      o[n * 2 + 1] = oy;
      n++;
    }
    if (ox !== 0 && oy !== 0) {
      o[n * 2] = ox;
      o[n * 2 + 1] = oy;
      n++;
    }
    return n;
  }

  private toCopy(i: number): void {
    this.beam.setOffset(this.offsets[i * 2], this.offsets[i * 2 + 1]);
  }

  // ---------------------------------------------------------------- rocas

  private rock(rock: Rock): void {
    this.traced = rock.trace > 0 ? 1 - rock.trace / TRACE_TIME : 1;
    this.hit = rock.hitFlash > 0 ? 1 + rock.hitFlash * 9 : 1;
    // Las chicas se dibujan despacio: arden mas.
    this.heat = (rock.size === 1 ? 1.12 : rock.size === 2 ? 0.98 : 0.9) * this.hit;
    this.worn = rock.size === 4 ? 1 - rock.hp / 6 : 0;
    this.small = rock.size < 3;
    eachEdge(rock, this.rockEdge);
  }

  private readonly rockEdge: EdgeSink = (x0, y0, x1, y1, kind, crease, i, total) => {
    const { traced, beam } = this;
    if (traced < 1 && i / total > traced) return;
    const pale = traced < 1 ? 0.5 : 1;
    if (kind === EDGE_OUTLINE) beam.stroke(x0, y0, x1, y1, MATTER, this.heat * pale);
    else if (kind === EDGE_FRONT) {
      beam.stroke(x0, y0, x1, y1, MATTER, (0.05 + 0.26 * crease + this.worn * 0.45 * crease) * this.hit * pale);
    } else if (this.small) beam.stroke(x0, y0, x1, y1, MATTER, 0.055 * pale);
    if (traced < 1 && i === Math.floor(traced * total)) beam.dot(x1, y1, MATTER, 3.2, this.px * 2);
  };

  // ------------------------------------------------------------- enemigos

  private enemy(e: Enemy): void {
    const beam = this.beam;
    const traced = e.trace > 0 ? 1 - e.trace / TRACE_TIME : 1;
    const hot = (e.hitFlash > 0 ? 2.2 : 1) * (traced < 1 ? 0.55 : 1);
    if (e.kind === "saucer") {
      const bank = Math.max(-0.3, Math.min(0.3, e.vy * 0.0022)) * Math.sign(e.vx || 1);
      beam.shape(SAUCER_HULL, e.x, e.y, bank, e.r, THREAT, 1.15 * hot, traced);
      if (traced < 1) return;
      beam.shape(SAUCER_DETAIL, e.x, e.y, bank, e.r, THREAT, 0.55 * hot);
      // Luces de la panza, corriendo.
      for (let i = -2; i <= 2; i++) {
        const on = Math.floor(this.time * 7) % 5 === i + 2;
        beam.dot(e.x + i * 8 * Math.cos(bank), e.y + 6 + i * 8 * Math.sin(bank), THREAT, on ? 2 : 0.4);
      }
      if (e.state === "aim") {
        const k = Math.floor(e.t * 16) % 2 === 0 ? 1 : 0.35;
        beam.ring(e.x, e.y, e.r * (2.5 - Math.min(1, e.t / 0.6) * 1.1), THREAT, 0.8 * k, 24);
      }
      return;
    }
    if (e.kind === "hunter") {
      const shake = e.state === "lock" ? (Math.random() - 0.5) * 2.4 : 0;
      const dim = e.state === "recover" ? 0.5 + 0.3 * Math.sin(e.t * 18) : 1;
      beam.shape(HUNTER_HULL, e.x + shake, e.y - shake, e.angle, e.r, THREAT, 1.15 * hot * dim, traced);
      if (traced < 1) return;
      beam.shape(HUNTER_DETAIL, e.x + shake, e.y - shake, e.angle, e.r, THREAT, 0.6 * hot * dim);
      if (e.state === "lock") this.sight(e);
      if (e.state === "dash") {
        const c = Math.cos(e.angle);
        const s = Math.sin(e.angle);
        for (const o of [-0.6, 0, 0.6]) {
          const sx = e.x - c * e.r * 1.1 - s * e.r * o;
          const sy = e.y - s * e.r * 1.1 + c * e.r * o;
          const l = 26 + Math.random() * 26;
          beam.stroke(sx, sy, sx - c * l, sy - s * l, THREAT, 0.9);
        }
      }
      return;
    }
    const armed = e.state === "armed";
    const beat = armed ? (Math.floor(e.t * (6 + e.t * 16)) % 2 === 0 ? 1.9 : 0.8) : 0.9 + 0.15 * Math.sin(e.age * 3);
    beam.shape(MINE_HULL, e.x, e.y, e.angle, e.r, THREAT, beat * hot, traced);
    if (traced < 1) return;
    beam.shape(MINE_DETAIL, e.x, e.y, -e.angle * 1.6, e.r, THREAT, beat * 0.8 * hot);
    // El radio se ve siempre: punteado y tenue dormida, entero y cerrandose armada.
    const n = 24;
    for (let i = 0; i < n; i++) {
      if (!armed && i % 2 === 1) continue;
      const a = (i / n) * Math.PI * 2 + e.angle * 0.2;
      beam.ring(e.x, e.y, MINE_BLAST_RADIUS, THREAT, armed ? 0.75 : 0.16, 48, a, a + (Math.PI * 2) / n);
    }
    if (armed) beam.ring(e.x, e.y, MINE_BLAST_RADIUS * (1 - e.t / MINE_FUSE) + e.r, THREAT, 0.9, 32);
  }

  /** La linea por la que va a embestir: rayada mientras apunta, llena cuando ya no corrige. */
  private sight(e: Enemy): void {
    const reach = HUNTER_DASH_SPEED * HUNTER_DASH_TIME * 1.05;
    const fixed = e.t > HUNTER_LOCK_TIME - HUNTER_LOCK_FREEZE;
    const c = Math.cos(e.angle);
    const s = Math.sin(e.angle);
    const step = fixed ? 15 : 22;
    for (let d = e.r * 1.8; d < reach; d += step) {
      const end = Math.min(reach, d + (fixed ? 15 : 9));
      const p = (fixed ? 1.15 : 0.5) * (1 - (d / reach) * 0.6);
      this.beam.stroke(e.x + c * d, e.y + s * d, e.x + c * end, e.y + s * end, THREAT, p);
    }
  }

  private blast(b: Blast): void {
    const k = b.time / b.duration;
    const c = b.source === "mine" ? THREAT : SHIP;
    const fade = (1 - k) * (1 - k);
    this.beam.ring(b.x, b.y, b.radius, c, 0.35 + 1.1 * fade, 56);
    this.beam.ring(b.x, b.y, b.radius * 0.86, c, 0.4 * fade, 48);
    this.beam.ring(b.x, b.y, b.radius * 0.62, c, 0.2 * fade, 40);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + b.id;
      const r0 = b.radius * (0.9 + 0.06 * (i % 3));
      const r1 = r0 + 10 + 16 * ((i * 7) % 5) * 0.25;
      this.beam.stroke(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0, b.x + Math.cos(a) * r1, b.y + Math.sin(a) * r1, c, 1.1 * fade);
    }
  }

  // ------------------------------------------------------------- mejoras

  private capsule(c: Capsule): void {
    const left = c.life;
    if (left < 2.5 && Math.floor(left * 7) % 2 === 0) return;
    const pop = Math.min(1, c.age * 4);
    const beat = 1 + 0.06 * Math.sin(c.age * 5);
    const r = CAPSULE_RADIUS * pop * beat;
    this.beam.shape(CAPSULE_HULL, c.x, c.y, 0, r * 1.25, GIFT, 1.05);
    this.beam.shape(POWER_GLYPH[c.kind], c.x, c.y, 0, r, GIFT, 1.5);
    // Lo que le queda, como una aguja alrededor.
    this.beam.ring(c.x, c.y, r * 1.75, GIFT, 0.4, 36, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (left / CAPSULE_LIFE));
  }

  private ray(world: World, x: number, y: number, angle: number, k: number): void {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const beam = this.beam;
    // Da la vuelta por los bordes: se dibuja en cada copia que pueda cruzar la pantalla.
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        beam.setOffset(ox * world.w, oy * world.h);
        beam.setWidth(this.px * (1.4 + 3.4 * k));
        beam.stroke(x + dx * 24, y + dy * 24, x + dx * RAY_LENGTH, y + dy * RAY_LENGTH, SHIP, 2.6 * k);
        beam.setWidth(this.px * 1.1);
        for (const side of [-1, 1]) {
          const ax = -dy * side * 9 * (1.3 - k);
          const ay = dx * side * 9 * (1.3 - k);
          beam.stroke(x + dx * 30 + ax, y + dy * 30 + ay, x + dx * RAY_LENGTH * 0.94 + ax, y + dy * RAY_LENGTH * 0.94 + ay, SHIP, 0.6 * k);
        }
      }
    }
    beam.setOffset(0, 0);
    this.defaultWidth();
  }

  defaultWidth(): void {
    this.beam.setWidth(this.px * 1.3);
  }

  // ---------------------------------------------------------------- nave

  private ship(world: World): void {
    const s = world.ship;
    const beam = this.beam;
    const ghost = s.invulnerable > 0;
    const p = ghost ? 0.85 + 0.45 * Math.sin(this.time * 22) : 1.5;
    beam.shape(SHIP_HULL, s.x, s.y, s.angle, SHIP_SIZE, SHIP, p, this.shipReveal);
    if (this.shipReveal >= 1) beam.shape(SHIP_DETAIL, s.x, s.y, s.angle, SHIP_SIZE, SHIP, 0.5);

    if (s.thrusting) {
      const c = Math.cos(s.angle);
      const n = Math.sin(s.angle);
      const l = SHIP_SIZE * (1.35 + Math.random() * 0.9);
      const bx = s.x - c * SHIP_SIZE * 0.55;
      const by = s.y - n * SHIP_SIZE * 0.55;
      const tx = s.x - c * l;
      const ty = s.y - n * l;
      const w = SHIP_SIZE * 0.3;
      beam.stroke(bx - n * w, by + c * w, tx, ty, SHIP, 1.5);
      beam.stroke(bx + n * w, by - c * w, tx, ty, SHIP, 1.5);
      beam.stroke(bx, by, (bx + tx) / 2, (by + ty) / 2, SHIP, 1);
    }

    if (ghost) {
      // Proteccion al reaparecer: el anillo se consume con el tiempo que queda.
      const k = Math.min(1, s.invulnerable / RESPAWN_INVULNERABLE);
      beam.ring(s.x, s.y, SHIP_SHIELD_RADIUS, SHIP, 0.55, 36, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
    } else if (world.power.shield > 0) {
      const left = world.power.shield;
      if (left > 2.5 || Math.floor(left * 7) % 2 === 1) {
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + this.time * 0.9;
          beam.ring(s.x, s.y, SHIP_SHIELD_RADIUS, GIFT, 0.95, 6 * 6, a, a + Math.PI / 3 - 0.16);
        }
      }
    }
    const weapon = world.power.triple > 0 ? world.power.triple / POWER_TIME.triple : world.power.ray / POWER_TIME.ray;
    if (weapon > 0) {
      const half = 0.95 * weapon;
      beam.ring(s.x, s.y, SHIP_SHIELD_RADIUS + 8, GIFT, 0.7, 40, s.angle + Math.PI - half, s.angle + Math.PI + half);
    }
  }
}
