import { css, type RGB } from "./color";

type Kind = "pluma" | "gota" | "soplo" | "mancha";

interface Particle {
  alive: boolean;
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  size: number;
  age: number;
  life: number;
  phase: number;
  color: string;
}

const MAX = 72;

/** Plumas, gotas de pintura y soplos. Posiciones en el mundo; la lista nunca crece. */
export class Particles {
  private readonly pool: Particle[] = [];
  private cursor = 0;

  constructor() {
    for (let i = 0; i < MAX; i++) {
      this.pool.push({
        alive: false, kind: "gota", x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, size: 1, age: 0, life: 1, phase: 0, color: "",
      });
    }
  }

  clear(): void {
    for (const p of this.pool) p.alive = false;
  }

  private add(kind: Kind, x: number, y: number, vx: number, vy: number, size: number, life: number, color: RGB): void {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX;
    p.alive = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.age = 0;
    p.life = life;
    p.color = css(color);
    p.angle = Math.random() * 6.28;
    p.spin = (Math.random() - 0.5) * 7;
    p.phase = Math.random() * 6.28;
  }

  /** El aire que empuja el ala. */
  puff(x: number, y: number, vx: number): void {
    for (let i = 0; i < 3; i++) {
      this.add("soplo", x - 10 - i * 7, y + 15 + i * 2, vx * 0.35, 70 + i * 18, 11 - i * 2.4, 0.3, [255, 248, 228]);
    }
  }

  feathers(x: number, y: number, count: number, colors: readonly RGB[], force: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const f = force * (0.35 + Math.random() * 0.65);
      this.add("pluma", x, y, Math.cos(a) * f, Math.sin(a) * f - force * 0.3, 7 + Math.random() * 6, 1.5 + Math.random() * 1.1, colors[i % colors.length]);
    }
  }

  splash(x: number, y: number, color: RGB, count = 9): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const f = 120 + Math.random() * 130;
      this.add("gota", x, y, Math.cos(a) * f, Math.sin(a) * f, 2 + Math.random() * 3, 0.42 + Math.random() * 0.2, color);
    }
  }

  /** La mancha de pintura del golpe. */
  blot(x: number, y: number, color: RGB): void {
    this.add("mancha", x, y, 0, 0, 66, 0.34, color);
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        continue;
      }
      if (p.kind === "pluma") {
        // Frena enseguida y despues baja hamacandose.
        const drag = Math.exp(-3.4 * dt);
        p.vx *= drag;
        p.vy = p.vy * drag + 190 * dt;
        p.x += (p.vx + Math.sin(p.age * 5 + p.phase) * 34) * dt;
        p.angle += Math.cos(p.age * 5 + p.phase) * 3.4 * dt;
      } else {
        if (p.kind === "gota") p.vy += 620 * dt;
        p.x += p.vx * dt;
        p.angle += p.spin * dt;
      }
      p.y += p.vy * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D, originX: number): void {
    for (const p of this.pool) {
      if (!p.alive) continue;
      const t = p.age / p.life;
      const x = p.x + originX;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      if (p.kind === "gota") {
        ctx.beginPath();
        ctx.arc(x, p.y, p.size * (1 - t * 0.7), 0, 6.283);
        ctx.fill();
      } else if (p.kind === "soplo") {
        ctx.globalAlpha = (1 - t) * 0.75;
        ctx.lineWidth = 2.6 * (1 - t * 0.6);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x - p.size, p.y);
        ctx.quadraticCurveTo(x, p.y + p.size * 0.5, x + p.size, p.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (p.kind === "mancha") {
        const r = p.size * (0.75 + 0.25 * (1 - Math.pow(1 - t, 3)));
        ctx.globalAlpha = t < 0.5 ? 1 : 2 - t * 2;
        ctx.beginPath();
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * 6.283 + p.angle;
          const rr = r * (k % 2 ? 0.52 : 0.84 + 0.3 * Math.sin(k * 5.1 + p.phase));
          if (k === 0) ctx.moveTo(x + Math.cos(a) * rr, p.y + Math.sin(a) * rr);
          else ctx.lineTo(x + Math.cos(a) * rr, p.y + Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.save();
        ctx.translate(x, p.y);
        ctx.rotate(p.angle);
        ctx.globalAlpha = Math.min(1, (1 - t) * 3);
        ctx.beginPath();
        ctx.moveTo(-p.size, 0);
        ctx.quadraticCurveTo(0, -p.size * 0.62, p.size, 0);
        ctx.quadraticCurveTo(0, p.size * 0.46, -p.size, 0);
        ctx.fill();
        ctx.strokeStyle = "rgba(43,29,43,0.75)";
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-p.size * 1.35, 0);
        ctx.lineTo(p.size * 0.7, 0);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}
