import { glow, blit, type Bitmap, type Ctx } from "./paint";

const MAX = 220;
export type Kind = "fire" | "spark" | "dust" | "paper";

interface P {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  rot: number;
  color: string;
}

const PAPER = ["#f3e6c8", "#5fa3c4", "#ff8a3c", "#e9c04c"];

/** Pozo fijo de particulas: no se crea nada en vuelo. Coordenadas del mundo. */
export class Particles {
  private readonly pool: P[] = [];
  private next = 0;
  private readonly fire: Bitmap[];

  constructor(px: number) {
    for (let i = 0; i < MAX; i++)
      this.pool.push({ kind: "dust", x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 1, rot: 0, color: "#fff" });
    const q = Math.min(px, 1);
    this.fire = ["#ffd777", "#ff8a2c", "#e0361a"].map((c) => glow(c, 24, q, 0.1));
  }

  emit(kind: Kind, x: number, y: number, vx: number, vy: number, life: number, size: number): void {
    const p = this.pool[this.next];
    this.next = (this.next + 1) % MAX;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = p.max = life;
    p.size = size;
    p.rot = Math.random() * 6;
    if (kind === "paper") p.color = PAPER[Math.floor(Math.random() * PAPER.length)];
  }

  burst(kind: Kind, n: number, x: number, y: number, speed: number, up: number, life: number, size: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      this.emit(kind, x, y, Math.cos(a) * s, Math.sin(a) * s - up, life * (0.6 + Math.random() * 0.4), size * (0.6 + Math.random() * 0.8));
    }
  }

  clear(): void {
    for (const p of this.pool) p.life = 0;
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      const g = p.kind === "spark" ? 900 : p.kind === "paper" ? 240 : p.kind === "fire" ? -260 : -20;
      const drag = Math.exp(-(p.kind === "paper" ? 2.4 : p.kind === "spark" ? 1.2 : 3) * dt);
      p.vy += g * dt;
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += dt * 7;
    }
  }

  /** Fuego: va detras de la pelota, sumando luz. */
  drawFire(ctx: Ctx): void {
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.pool) {
      if (p.life <= 0 || p.kind !== "fire") continue;
      const t = p.life / p.max;
      const r = p.size * (0.5 + t * 0.7);
      ctx.globalAlpha = t * 0.75;
      const b = this.fire[t > 0.7 ? 0 : t > 0.35 ? 1 : 2];
      ctx.drawImage(b.canvas, p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  drawFront(ctx: Ctx): void {
    for (const p of this.pool) {
      if (p.life <= 0 || p.kind === "fire") continue;
      const t = p.life / p.max;
      if (p.kind === "dust") {
        ctx.globalAlpha = t * 0.4;
        ctx.fillStyle = "#e6d8ba";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.7 - t), 0, 7);
        ctx.fill();
      } else if (p.kind === "spark") {
        ctx.globalAlpha = Math.min(1, t * 1.6);
        ctx.strokeStyle = t > 0.5 ? "#fff0bd" : "#ff9a3c";
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.022, p.y - p.vy * 0.022);
        ctx.stroke();
      } else {
        ctx.globalAlpha = Math.min(1, t * 2.5);
        ctx.fillStyle = p.color;
        const w = p.size * Math.abs(Math.cos(p.rot));
        ctx.fillRect(p.x - w / 2, p.y - p.size * 0.35, w, p.size * 0.7);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Halo suelto (pelota en llamas). */
  halo(ctx: Ctx, x: number, y: number, r: number, alpha: number): void {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha;
    const b = this.fire[1];
    blit(ctx, { canvas: b.canvas, w: r * 2, h: r * 2 }, x - r, y - r);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}
