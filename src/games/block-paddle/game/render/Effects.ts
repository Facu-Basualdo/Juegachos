import { CELL_H, CELL_W, VIEW_WIDTH } from "../constants";
import { GLYPH_PLUS, GLYPH_TIMES, type Atlas, type Uv } from "./atlas";
import type { SpriteBatch } from "./SpriteBatch";

interface Particle {
  live: boolean;
  uv: Uv;
  x: number; y: number; vx: number; vy: number;
  size: number; grow: number;
  rot: number; spin: number;
  r: number; g: number; b: number; a: number;
  add: number; gravity: number;
  t: number; life: number;
}

interface Label {
  live: boolean;
  x: number; y: number;
  value: number; mult: number;
  t: number; size: number;
}

export type Rgb = readonly [number, number, number];

const MAX_PARTICLES = 420;
const MAX_LABELS = 14;
const LABEL_LIFE = 0.8;
const LABEL_MERGE = 0.13;
const labelSize = (mult: number): number => 20 + Math.min(10, mult) * 1.4;

/** Astillas, polvo de luz, estela y numeritos. Todo en reservas fijas, sin asignar por cuadro. */
export class Effects {
  private readonly atlas: Atlas;
  private readonly pool: Particle[] = [];
  private readonly labels: Label[] = [];
  private next = 0;
  private nextLabel = 0;
  private readonly digits: number[] = [];

  constructor(atlas: Atlas) {
    this.atlas = atlas;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pool.push({ live: false, uv: atlas.glow, x: 0, y: 0, vx: 0, vy: 0, size: 0, grow: 0, rot: 0, spin: 0, r: 1, g: 1, b: 1, a: 1, add: 0, gravity: 0, t: 0, life: 1 });
    }
    for (let i = 0; i < MAX_LABELS; i++) this.labels.push({ live: false, x: 0, y: 0, value: 0, mult: 1, t: 0, size: 0 });
  }

  clear(): void {
    for (const p of this.pool) p.live = false;
    for (const l of this.labels) l.live = false;
  }

  private spawn(uv: Uv, x: number, y: number, vx: number, vy: number, size: number, life: number, c: Rgb, a: number, add: number): Particle {
    const p = this.pool[this.next];
    this.next = (this.next + 1) % MAX_PARTICLES;
    p.live = true;
    p.uv = uv;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.size = size; p.grow = 0; p.rot = 0; p.spin = 0;
    p.r = c[0]; p.g = c[1]; p.b = c[2]; p.a = a;
    p.add = add; p.gravity = 0; p.t = 0; p.life = life;
    return p;
  }

  /** La pieza se deshace en astillas de su color que salen de donde pego la luz. */
  shatter(cx: number, cy: number, hitX: number, hitY: number, c: Rgb, count: number): void {
    for (let i = 0; i < count; i++) {
      const x = cx + (Math.random() - 0.5) * CELL_W * 0.85;
      const y = cy + (Math.random() - 0.5) * CELL_H * 0.75;
      const dx = x - hitX;
      const dy = y - hitY;
      const d = Math.hypot(dx, dy) || 1;
      const push = 40 + Math.random() * 120;
      const k = 0.75 + Math.random() * 0.5;
      const p = this.spawn(
        this.atlas.shards[i % this.atlas.shards.length], x, y, (dx / d) * push, (dy / d) * push - 50,
        9 + Math.random() * 15, 0.7 + Math.random() * 0.5, [c[0] * k, c[1] * k, c[2] * k], 0.85, 0.3,
      );
      p.gravity = 720;
      p.rot = Math.random() * 6.28;
      p.spin = (Math.random() - 0.5) * 11;
    }
    this.spawn(this.atlas.glow, cx, cy, 0, 0, 120, 0.22, c, 0.7, 1);
  }

  spark(x: number, y: number, c: Rgb, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.28;
      const v = 60 + Math.random() * 150;
      this.spawn(this.atlas.glow, x, y, Math.cos(a) * v, Math.sin(a) * v, 9, 0.25 + Math.random() * 0.15, c, 0.9, 1).gravity = 200;
    }
  }

  ring(x: number, y: number, size: number, grow: number, life: number, c: Rgb, a: number): void {
    this.spawn(this.atlas.ring, x, y, 0, 0, size, life, c, a, 1).grow = grow;
  }

  blast(x: number, y: number): void {
    this.spawn(this.atlas.glow, x, y, 0, 0, 340, 0.3, [1, 0.5, 0.2], 1, 1);
    this.ring(x, y, 40, 620, 0.32, [1, 0.72, 0.4], 0.9);
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * 6.28;
      const v = 130 + Math.random() * 280;
      const p = this.spawn(this.atlas.glow, x, y, Math.cos(a) * v, Math.sin(a) * v, 12 + Math.random() * 14, 0.35 + Math.random() * 0.3, [1, 0.55 + Math.random() * 0.3, 0.2], 1, 1);
      p.gravity = 260;
    }
  }

  trail(x: number, y: number, size: number, c: Rgb, a: number, life: number): void {
    this.spawn(this.atlas.glow, x, y, 0, 0, size, life, c, a, 1).grow = -size / life;
  }

  /** Numerito de puntos. Los que salen casi juntos (una explosion) se suman en uno solo. */
  label(x: number, y: number, value: number, mult: number): void {
    for (const o of this.labels) {
      if (!o.live || o.t > LABEL_MERGE || Math.abs(o.x - x) > 130 || Math.abs(o.y - y) > 75) continue;
      o.value += value;
      o.mult = Math.max(o.mult, mult);
      o.size = labelSize(o.mult);
      return;
    }
    const l = this.labels[this.nextLabel];
    this.nextLabel = (this.nextLabel + 1) % MAX_LABELS;
    l.live = true;
    l.x = Math.min(VIEW_WIDTH - 82, Math.max(82, x));
    l.y = y;
    l.value = value;
    l.mult = mult;
    l.size = labelSize(mult);
    l.t = 0;
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.live) continue;
      p.t += dt;
      if (p.t >= p.life) {
        p.live = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      p.size = Math.max(0, p.size + p.grow * dt);
    }
    for (const l of this.labels) {
      if (!l.live) continue;
      l.t += dt;
      l.y -= 46 * dt;
      if (l.t >= LABEL_LIFE) l.live = false;
    }
  }

  draw(batch: SpriteBatch): void {
    for (const p of this.pool) {
      if (!p.live) continue;
      const k = 1 - p.t / p.life;
      batch.add(p.uv, p.x, p.y, p.size, p.size, p.rot, p.r, p.g, p.b, p.a * Math.min(1, k * 2), p.add);
    }
  }

  drawLabels(batch: SpriteBatch): void {
    for (const l of this.labels) {
      if (!l.live) continue;
      const k = l.t / LABEL_LIFE;
      const a = Math.min(1, (1 - k) * 2.5);
      const s = l.size * (k < 0.12 ? 0.6 + (k / 0.12) * 0.4 : 1);
      // "+120" y, si hay cadena, "×4" al lado en dorado.
      const d = this.digits;
      d.length = 0;
      let v = l.value;
      do {
        d.push(v % 10);
        v = Math.floor(v / 10);
      } while (v > 0);
      d.push(GLYPH_PLUS);
      const step = s * 0.52;
      const count = d.length + (l.mult > 1 ? (l.mult > 9 ? 3.6 : 2.6) : 0);
      let x = l.x - (count * step) / 2 + step / 2;
      for (let i = d.length - 1; i >= 0; i--, x += step) this.glyph(batch, d[i], x, l.y, s, 1, 1, 1, a);
      if (l.mult <= 1) continue;
      x += step * 0.6;
      this.glyph(batch, GLYPH_TIMES, x, l.y, s, 1, 0.78, 0.36, a);
      x += step;
      if (l.mult > 9) {
        this.glyph(batch, Math.floor(l.mult / 10), x, l.y, s, 1, 0.78, 0.36, a);
        x += step;
      }
      this.glyph(batch, l.mult % 10, x, l.y, s, 1, 0.78, 0.36, a);
    }
  }

  private glyph(batch: SpriteBatch, i: number, x: number, y: number, s: number, r: number, g: number, b: number, a: number): void {
    batch.add(this.atlas.glyph[i], x, y, s * 0.8, s, 0, r, g, b, a, 0);
  }
}
