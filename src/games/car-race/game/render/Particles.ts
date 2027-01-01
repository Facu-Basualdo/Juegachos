import { sprite } from "./canvas";

/** Colores de los tres niveles de carga (ver DESIGN.md). */
export const LEVEL_COLORS = ["#6fe9ff", "#ffb52e", "#ff3fb4"] as const;

/** Tipos de particula. Los blandos (humo, agua) van primero: se dibujan aparte. */
const Kind = { Smoke: 0, Spray: 1, Dot: 2, Line: 3, Star: 4, Hot: 5 } as const;

const MAX = 420;
const SPARK_GROUPS = [
  { kind: Kind.Dot, color: LEVEL_COLORS[0] },
  { kind: Kind.Line, color: LEVEL_COLORS[1] },
  { kind: Kind.Star, color: LEVEL_COLORS[2] },
  { kind: Kind.Hot, color: "#ffd89a" },
] as const;

/**
 * Humo, agua y chispas, en arreglos planos de tamanio fijo: nada de objetos por
 * particula ni memoria nueva durante la carrera. Cuando se llena, pisa la mas vieja.
 */
export class Particles {
  private readonly kind = new Uint8Array(MAX);
  private readonly x = new Float32Array(MAX);
  private readonly y = new Float32Array(MAX);
  private readonly vx = new Float32Array(MAX);
  private readonly vy = new Float32Array(MAX);
  private readonly life = new Float32Array(MAX);
  private readonly span = new Float32Array(MAX);
  private readonly size = new Float32Array(MAX);
  private next = 0;
  private readonly puff = puffSprite("205,214,228");
  private readonly mist = puffSprite("170,205,235");

  clear(): void {
    this.life.fill(0);
  }

  private add(kind: number, x: number, y: number, vx: number, vy: number, span: number, size: number): void {
    const i = this.next;
    this.next = (i + 1) % MAX;
    this.kind[i] = kind;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.life[i] = this.span[i] = span;
    this.size[i] = size;
  }

  smoke(x: number, y: number, vx: number, vy: number): void {
    this.add(Kind.Smoke, x, y, vx + jitter(26), vy + jitter(26), 0.55 + Math.random() * 0.5, 9 + Math.random() * 7);
  }

  /** Agua que levantan las ruedas. */
  spray(x: number, y: number, vx: number, vy: number): void {
    this.add(Kind.Spray, x, y, vx + jitter(40), vy + jitter(40), 0.22 + Math.random() * 0.2, 5 + Math.random() * 5);
  }

  /** Chispas de la carga: forma, color y tamanio dependen del nivel (1 a 3). */
  charge(level: number, x: number, y: number, vx: number, vy: number): void {
    const kind = level === 1 ? Kind.Dot : level === 2 ? Kind.Line : Kind.Star;
    const spread = 34 + level * 24;
    this.add(kind, x, y, vx + jitter(spread), vy + jitter(spread), 0.2 + level * 0.08 + Math.random() * 0.12, 1.6 + level * 1.5 + Math.random() * level);
  }

  /** Abanico al soltar el turbo o subir de nivel. */
  burst(level: number, x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      const v = 90 + Math.random() * 150;
      this.charge(level, x, y, Math.cos(a) * v, Math.sin(a) * v);
    }
  }

  /** Chispas de metal contra la pared. */
  scrape(x: number, y: number, nx: number, ny: number, vx: number, vy: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const k = 0.25 + Math.random() * 0.5;
      const out = 15 + Math.random() * 75;
      this.add(Kind.Hot, x + jitter(8), y + jitter(8), vx * k + nx * out, vy * k + ny * out, 0.16 + Math.random() * 0.24, 1 + Math.random() * 1.4);
    }
  }

  update(dt: number): void {
    const dragSoft = Math.exp(-3.2 * dt);
    const dragHard = Math.exp(-2 * dt);
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const d = this.kind[i] <= Kind.Spray ? dragSoft : dragHard;
      this.vx[i] *= d;
      this.vy[i] *= d;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      if (this.kind[i] === Kind.Smoke) this.size[i] += 34 * dt;
    }
  }

  /** Humo y agua (van debajo de los autos). */
  drawSoft(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0 || this.kind[i] > Kind.Spray) continue;
      const t = this.life[i] / this.span[i];
      const r = this.size[i];
      const smoke = this.kind[i] === Kind.Smoke;
      ctx.globalAlpha = t * (smoke ? 0.34 : 0.4);
      ctx.drawImage(smoke ? this.puff : this.mist, this.x[i] - r, this.y[i] - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }

  /** Chispas (van encima), agrupadas por color para trazar una vez por grupo. */
  drawSparks(ctx: CanvasRenderingContext2D): void {
    // Las de la carga van con su color pleno: sumadas a la luz del piso se lavan y los
    // tres niveles dejan de distinguirse. Solo el metal caliente suma luz.
    ctx.lineCap = "round";
    for (const g of SPARK_GROUPS) {
      ctx.globalCompositeOperation = g.kind === Kind.Hot ? "lighter" : "source-over";
      let any = false;
      ctx.beginPath();
      for (let i = 0; i < MAX; i++) {
        if (this.life[i] <= 0 || this.kind[i] !== g.kind) continue;
        any = true;
        const t = this.life[i] / this.span[i];
        const x = this.x[i];
        const y = this.y[i];
        const s = this.size[i] * (0.4 + 0.6 * t);
        if (g.kind === Kind.Dot) {
          ctx.moveTo(x + s, y);
          ctx.arc(x, y, s, 0, 6.283);
        } else if (g.kind === Kind.Star) {
          // Estrella de cuatro puntas.
          const q = s * 0.3;
          ctx.moveTo(x, y - s * 1.9);
          ctx.lineTo(x + q, y - q);
          ctx.lineTo(x + s * 1.9, y);
          ctx.lineTo(x + q, y + q);
          ctx.lineTo(x, y + s * 1.9);
          ctx.lineTo(x - q, y + q);
          ctx.lineTo(x - s * 1.9, y);
          ctx.lineTo(x - q, y - q);
          ctx.closePath();
        } else {
          const k = g.kind === Kind.Line ? 0.055 : 0.035;
          ctx.moveTo(x, y);
          ctx.lineTo(x - this.vx[i] * k, y - this.vy[i] * k);
        }
      }
      if (!any) continue;
      if (g.kind === Kind.Line || g.kind === Kind.Hot) {
        ctx.strokeStyle = g.color;
        ctx.lineWidth = g.kind === Kind.Line ? 3.2 : 1.7;
        ctx.stroke();
      } else {
        ctx.fillStyle = g.color;
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = "source-over";
  }
}

const jitter = (r: number): number => (Math.random() - 0.5) * 2 * r;

function puffSprite(color: string): HTMLCanvasElement {
  return sprite(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${color},0.9)`);
    g.addColorStop(0.5, `rgba(${color},0.4)`);
    g.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
}
