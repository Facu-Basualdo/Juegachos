import type { View } from "./canvas";

const MAX = 1800;
/** Segundos que tarda en lavarse una marca. */
const LIFE = 42;
/** La marca se corta en tramos de este largo: no hace falta uno por cuadro. */
const MIN_STEP = 9;
const BANDS = 4;

/** Rastro de una rueda: recuerda el punto anterior para unirlo con el que sigue. */
export interface Trail {
  x: number;
  y: number;
  on: boolean;
}

/** Marcas de goma. Quedan de una vuelta a la otra y se van lavando con la lluvia. */
export class Skids {
  private readonly x1 = new Float32Array(MAX);
  private readonly y1 = new Float32Array(MAX);
  private readonly x2 = new Float32Array(MAX);
  private readonly y2 = new Float32Array(MAX);
  private readonly born = new Float32Array(MAX).fill(-1e9);
  private next = 0;
  private t = 0;

  clear(): void {
    this.born.fill(-1e9);
  }

  tick(dt: number): void {
    this.t += dt;
  }

  /** Rueda apoyada en (x, y): si viene patinando, une con el punto anterior. */
  press(trail: Trail, x: number, y: number, skidding: boolean): void {
    if (!skidding) {
      trail.on = false;
      return;
    }
    if (trail.on) {
      const d = Math.hypot(x - trail.x, y - trail.y);
      if (d < MIN_STEP) return;
      if (d < 90) {
        const i = this.next;
        this.next = (i + 1) % MAX;
        this.x1[i] = trail.x;
        this.y1[i] = trail.y;
        this.x2[i] = x;
        this.y2[i] = y;
        this.born[i] = this.t;
      }
    }
    trail.x = x;
    trail.y = y;
    trail.on = true;
  }

  draw(ctx: CanvasRenderingContext2D, v: View): void {
    ctx.lineCap = "round";
    ctx.lineWidth = 4.6;
    ctx.strokeStyle = "#04060a";
    for (let b = 0; b < BANDS; b++) {
      const from = (LIFE * b) / BANDS;
      const to = (LIFE * (b + 1)) / BANDS;
      let any = false;
      ctx.beginPath();
      for (let i = 0; i < MAX; i++) {
        const age = this.t - this.born[i];
        if (age < from || age >= to) continue;
        if (Math.abs(this.x1[i] - v.x) > v.radius || Math.abs(this.y1[i] - v.y) > v.radius) continue;
        ctx.moveTo(this.x1[i], this.y1[i]);
        ctx.lineTo(this.x2[i], this.y2[i]);
        any = true;
      }
      if (!any) continue;
      ctx.globalAlpha = 0.5 * (1 - b / BANDS);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}
