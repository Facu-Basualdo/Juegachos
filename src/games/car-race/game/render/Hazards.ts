import { BOOST_RADIUS, type Barrier, type BoostPad, type Obstacles } from "../obstacles";
import { rgb, type Theme } from "../themes";
import { glowSprite, sprite, type View } from "./canvas";

/**
 * Lo que juega sobre la pista. Las flechas de turbo son luz chata en movimiento; las
 * obras, un volumen rayado con balizas: se distinguen por forma y gesto, no por color.
 */
export class Hazards {
  private readonly obstacles: Obstacles;
  private readonly plate: HTMLCanvasElement;
  private readonly arrow: HTMLCanvasElement;
  private readonly hatch: CanvasPattern;
  private readonly amber = glowSprite("255,176,46", 64);
  private t = 0;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(obstacles: Obstacles, theme: Theme) {
    this.obstacles = obstacles;
    this.plate = plateSprite(theme);
    this.arrow = arrowSprite(theme);
    const stripes = sprite(28, 28, (ctx) => {
      ctx.fillStyle = "#12141a";
      ctx.fillRect(0, 0, 28, 28);
      ctx.fillStyle = "#ffc21f";
      for (const o of [-28, 0, 28]) {
        ctx.beginPath();
        ctx.moveTo(o, 28);
        ctx.lineTo(o + 14, 28);
        ctx.lineTo(o + 42, 0);
        ctx.lineTo(o + 28, 0);
        ctx.fill();
      }
    });
    this.hatch = document.createElement("canvas").getContext("2d")!.createPattern(stripes, "repeat")!;
  }

  drawBoosts(ctx: CanvasRenderingContext2D, v: View, dt: number): void {
    this.t += dt;
    for (const b of this.obstacles.boosts) if (near(b, v, BOOST_RADIUS * 2)) this.boost(ctx, b);
  }

  private boost(ctx: CanvasRenderingContext2D, b: BoostPad): void {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.drawImage(this.plate, -62, -46, 124, 92);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 3; i++) {
      // Una onda de luz que recorre las tres flechas hacia adelante.
      const wave = Math.max(0, Math.cos((this.t * 2.1 - i * 0.24) * Math.PI * 2));
      ctx.globalAlpha = 0.35 + 0.65 * wave;
      ctx.drawImage(this.arrow, -54 + i * 30, -34, 48, 68);
    }
    ctx.restore();
  }

  drawBarriers(ctx: CanvasRenderingContext2D, v: View): void {
    for (const b of this.obstacles.barriers) if (near(b, v, b.half + b.depth + 40)) this.barrier(ctx, v, b);
  }

  private barrier(ctx: CanvasRenderingContext2D, v: View, b: Barrier): void {
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    // (u, w) a mundo: u a lo largo, w hacia el centro con 0 en la cara.
    const x = (u: number, w: number, k: number): number => {
      const px = b.x + cos * u + sin * (w + 12) * b.side;
      return v.x + (px - v.x) * k;
    };
    const y = (u: number, w: number, k: number): number => {
      const py = b.y + sin * u - cos * (w + 12) * b.side;
      return v.y + (py - v.y) * k;
    };
    const h = b.half;
    const d = b.depth;
    const top = 1.035;
    const outline = (k: number): void => {
      ctx.beginPath();
      ctx.moveTo(x(-h - d, -d, k), y(-h - d, -d, k));
      ctx.lineTo(x(-h, 0, k), y(-h, 0, k));
      ctx.lineTo(x(h, 0, k), y(h, 0, k));
      ctx.lineTo(x(h + d, -d, k), y(h + d, -d, k));
    };
    ctx.lineJoin = "round";
    ctx.lineCap = "butt";
    // Sombra sobre el asfalto y volumen.
    outline(1);
    ctx.closePath();
    ctx.fillStyle = "#1a1d25";
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.lineWidth = 12;
    ctx.stroke();
    outline(1.018);
    ctx.strokeStyle = "#3a3f4b";
    ctx.lineWidth = 9;
    ctx.stroke();
    outline(top);
    ctx.closePath();
    ctx.fillStyle = "#2b303b";
    ctx.fill();
    outline(top);
    ctx.strokeStyle = this.hatch;
    ctx.lineWidth = 11;
    ctx.stroke();
    outline(top);
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Balizas en las dos esquinas, alternadas.
    ctx.globalCompositeOperation = "lighter";
    for (const s of [-1, 1]) {
      ctx.globalAlpha = this.calm ? 0.8 : 0.35 + 0.65 * Math.max(0, Math.sin(this.t * 7 + (s > 0 ? Math.PI : 0)));
      ctx.drawImage(this.amber, x(h * s, -4, top + 0.01) - 26, y(h * s, -4, top + 0.01) - 26, 52, 52);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}

const near = (p: { x: number; y: number }, v: View, r: number): boolean =>
  (p.x - v.x) ** 2 + (p.y - v.y) ** 2 < (v.radius + r) ** 2;

function plateSprite(th: Theme): HTMLCanvasElement {
  return sprite(248, 184, (ctx) => {
    ctx.scale(2, 2);
    const g = ctx.createRadialGradient(62, 46, 10, 62, 46, 62);
    g.addColorStop(0, `rgba(${rgb(th.accent)},0.42)`);
    g.addColorStop(1, `rgba(${rgb(th.accent)},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 124, 92);
    ctx.fillStyle = "rgba(5,8,14,0.72)";
    ctx.beginPath();
    ctx.roundRect(8, 12, 108, 68, 8);
    ctx.fill();
    ctx.strokeStyle = th.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

function arrowSprite(th: Theme): HTMLCanvasElement {
  return sprite(96, 136, (ctx) => {
    ctx.scale(2, 2);
    ctx.shadowColor = th.accent;
    ctx.shadowBlur = 18;
    ctx.fillStyle = th.accent;
    const path = (): void => {
      ctx.beginPath();
      ctx.moveTo(8, 8);
      ctx.lineTo(20, 8);
      ctx.lineTo(40, 34);
      ctx.lineTo(20, 60);
      ctx.lineTo(8, 60);
      ctx.lineTo(28, 34);
      ctx.closePath();
    };
    path();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = "#ffffff";
    path();
    ctx.fill();
  });
}
