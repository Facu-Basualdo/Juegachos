import type { Obstacles } from "../obstacles";
import type { Track } from "../tracks";
import { sprite } from "./canvas";

/** Mapa de arriba a la derecha: el trazado va cocinado, los autos se marcan encima. */
export class Minimap {
  private readonly base: HTMLCanvasElement;
  private readonly w: number;
  private readonly h: number;
  private readonly scale: number;
  private readonly ox: number;
  private readonly oy: number;

  constructor(track: Track, obstacles: Obstacles, w: number, h: number) {
    this.w = w;
    this.h = h;
    const b = track.bounds;
    const pad = 11;
    this.scale = Math.min((w - pad * 2) / (b.maxX - b.minX), (h - pad * 2) / (b.maxY - b.minY));
    this.ox = w / 2 - ((b.minX + b.maxX) / 2) * this.scale;
    this.oy = h / 2 - ((b.minY + b.maxY) / 2) * this.scale;
    this.base = sprite(w * 2, h * 2, (ctx) => {
      ctx.scale(2, 2);
      const path = new Path2D();
      track.pts.forEach((p, i) => path[i === 0 ? "moveTo" : "lineTo"](this.px(p.x), this.py(p.y)));
      path.closePath();
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(4,7,12,0.72)";
      ctx.lineWidth = 11;
      ctx.stroke(path);
      ctx.strokeStyle = track.theme.accent;
      ctx.lineWidth = 6;
      ctx.stroke(path);
      ctx.strokeStyle = "#10151f";
      ctx.lineWidth = 3.4;
      ctx.stroke(path);
      for (const o of obstacles.boosts) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(this.px(o.x) - 1.3, this.py(o.y) - 1.3, 2.6, 2.6);
      }
      // Meta: una raya cruzada.
      const s = track.pointAt(0);
      ctx.translate(this.px(s.x), this.py(s.y));
      ctx.rotate(s.angle);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-1, -6, 2, 12);
    });
  }

  private px(x: number): number {
    return x * this.scale + this.ox;
  }

  private py(y: number): number {
    return y * this.scale + this.oy;
  }

  draw(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.drawImage(this.base, x, y, this.w, this.h);
  }

  dot(ctx: CanvasRenderingContext2D, x0: number, y0: number, x: number, y: number, color: string, own: boolean): void {
    ctx.beginPath();
    ctx.arc(x0 + this.px(x), y0 + this.py(y), own ? 4.6 : 3.4, 0, 6.283);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = own ? "#ffffff" : "#05070c";
    ctx.lineWidth = own ? 2 : 1;
    ctx.stroke();
  }
}
