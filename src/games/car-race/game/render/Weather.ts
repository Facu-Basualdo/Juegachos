import { rgb, type Theme } from "../themes";
import { sprite, type View } from "./canvas";

interface Recipe {
  /** Gotas (o copos) en una pantalla de escritorio; en el celular van menos. */
  count: number;
  /** Alturas por segundo que cae. */
  fall: number;
  /** Viento, px de mundo por unidad de altura. */
  wind: number;
  color: string;
  width: number;
  /** Largo del trazo en altura; 0 = punto (nieve, brasas). */
  streak: number;
  splash: boolean;
  /** Opacidad de la bruma de los bordes. */
  haze: number;
}

const RECIPES: Record<Theme["weather"], Recipe> = {
  drizzle: { count: 70, fall: 2.4, wind: 40, color: "rgba(180,215,240,0.34)", width: 1.1, streak: 0.13, splash: true, haze: 0.62 },
  storm: { count: 170, fall: 3.2, wind: 90, color: "rgba(205,195,255,0.36)", width: 1.3, streak: 0.19, splash: true, haze: 0.7 },
  mist: { count: 46, fall: 2, wind: 25, color: "rgba(200,240,220,0.28)", width: 1, streak: 0.1, splash: true, haze: 0.84 },
  dust: { count: 34, fall: 0.25, wind: 380, color: "rgba(255,200,130,0.30)", width: 1.8, streak: 0, splash: false, haze: 0.74 },
  snow: { count: 120, fall: 0.42, wind: 70, color: "rgba(240,250,255,0.75)", width: 2.8, streak: 0, splash: false, haze: 0.62 },
  embers: { count: 60, fall: 2.3, wind: 50, color: "rgba(255,190,160,0.26)", width: 1.1, streak: 0.13, splash: true, haze: 0.72 },
};

const SPLASHES = 40;

/**
 * Lo que cae del cielo, en perspectiva: cada gota tiene un punto del piso y una
 * altura, asi las del costado se ven venir inclinadas y todas acompanian a la camara.
 * Se traza todo en un solo path. Encima va la bruma del barrio, que oscurece los
 * bordes y concentra la mirada.
 */
export class Weather {
  private readonly r: Recipe;
  private readonly n: number;
  private readonly gx: Float32Array;
  private readonly gy: Float32Array;
  private readonly height: Float32Array;
  private readonly sx = new Float32Array(SPLASHES);
  private readonly sy = new Float32Array(SPLASHES);
  private readonly sl = new Float32Array(SPLASHES);
  private nextSplash = 0;
  private readonly veil: HTMLCanvasElement;
  private readonly embers: boolean;
  private readonly stormy: boolean;
  private bolt = 9;
  private t = 0;

  constructor(theme: Theme, mobile: boolean) {
    this.r = RECIPES[theme.weather];
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.n = Math.round(this.r.count * (mobile ? 0.5 : 1) * (calm ? 0.35 : 1));
    this.gx = new Float32Array(this.n);
    this.gy = new Float32Array(this.n);
    this.height = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) {
      this.gx[i] = Math.random();
      this.gy[i] = Math.random();
      this.height[i] = Math.random();
    }
    this.embers = theme.weather === "embers";
    this.stormy = theme.weather === "storm" && !calm;
    this.veil = veilSprite(theme, this.r.haze);
  }

  /** En coordenadas de mundo, encima de todo lo construido. */
  draw(ctx: CanvasRenderingContext2D, v: View, dt: number): void {
    this.t += dt;
    const box = v.radius * 2;
    const { r } = this;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.width;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < this.n; i++) {
      this.height[i] -= r.fall * dt;
      // Punto del piso envuelto alrededor de la camara.
      const px = v.x + wrap(this.gx[i] * box - v.x, box);
      const py = v.y + wrap(this.gy[i] * box - v.y, box);
      if (this.height[i] <= 0) {
        if (r.splash) this.splash(px, py);
        this.height[i] += 1;
        this.gx[i] = Math.random();
        this.gy[i] = Math.random();
        continue;
      }
      const h = this.height[i];
      const sway = r.streak === 0 ? Math.sin(this.t * 1.6 + i) * 14 : 0;
      const k = 1 + h * 0.5;
      const ax = v.x + (px + r.wind * h + sway - v.x) * k;
      const ay = v.y + (py - v.y) * k;
      const h2 = h + r.streak;
      const k2 = 1 + h2 * 0.5;
      ctx.moveTo(ax, ay);
      ctx.lineTo(r.streak === 0 ? ax + 0.1 : v.x + (px + r.wind * h2 - v.x) * k2, r.streak === 0 ? ay : v.y + (py - v.y) * k2);
    }
    ctx.stroke();
    if (this.embers) this.drawEmbers(ctx, v, box);
  }

  /** Brasas: suben desde la aceria, al reves que la lluvia. */
  private drawEmbers(ctx: CanvasRenderingContext2D, v: View, box: number): void {
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = "#ff9a45";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 26; i++) {
      const h = (this.t * 0.16 + i * 0.381) % 1;
      const gx = v.x + wrap(((i * 0.618) % 1) * box - v.x, box);
      const gy = v.y + wrap(((i * 0.414) % 1) * box - v.y, box);
      const k = 1 + h * 0.4;
      const x = v.x + (gx + Math.sin(this.t * 2 + i) * 16 - v.x) * k;
      const y = v.y + (gy - v.y) * k;
      if (Math.sin(this.t * 9 + i * 3) < -0.4) continue;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.1, y);
    }
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
  }

  private splash(x: number, y: number): void {
    const i = this.nextSplash;
    this.nextSplash = (i + 1) % SPLASHES;
    this.sx[i] = x;
    this.sy[i] = y;
    this.sl[i] = 1;
  }

  /** Anillos en el agua del piso (debajo de los autos). */
  drawSplashes(ctx: CanvasRenderingContext2D, dt: number): void {
    if (!this.r.splash) return;
    ctx.strokeStyle = this.r.color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < SPLASHES; i++) {
      if (this.sl[i] <= 0) continue;
      this.sl[i] -= dt * 3.4;
      const r = (1 - this.sl[i]) * 8 + 0.5;
      ctx.moveTo(this.sx[i] + r, this.sy[i]);
      ctx.arc(this.sx[i], this.sy[i], r, 0, 6.283);
    }
    ctx.stroke();
  }

  /** En coordenadas de pantalla: bruma y, con tormenta, algun refucilo. */
  drawVeil(ctx: CanvasRenderingContext2D, v: View, dt: number): void {
    ctx.drawImage(this.veil, 0, 0, v.w, v.h);
    if (!this.stormy) return;
    this.bolt -= dt;
    if (this.bolt < 0.35) {
      const a = Math.max(0, Math.sin((this.bolt / 0.35) * Math.PI)) * 0.1;
      ctx.fillStyle = `rgba(205,195,255,${a.toFixed(3)})`;
      ctx.fillRect(0, 0, v.w, v.h);
      if (this.bolt <= 0) this.bolt = 9 + Math.random() * 12;
    }
  }
}

/** Lleva d a [-box/2, box/2). */
const wrap = (d: number, box: number): number => ((((d + box / 2) % box) + box) % box) - box / 2;

function veilSprite(theme: Theme, haze: number): HTMLCanvasElement {
  return sprite(320, 200, (ctx) => {
    ctx.save();
    ctx.scale(1.6, 1);
    const g = ctx.createRadialGradient(100, 100, 52, 100, 100, 132);
    g.addColorStop(0, `rgba(${theme.haze},0)`);
    g.addColorStop(0.55, `rgba(${theme.haze},${haze * 0.45})`);
    g.addColorStop(1, `rgba(${theme.haze},${haze})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 200, 200);
    ctx.restore();
    // Un resto del color del barrio en el cielo, arriba.
    const top = ctx.createLinearGradient(0, 0, 0, 90);
    top.addColorStop(0, `rgba(${rgb(theme.accent)},0.07)`);
    top.addColorStop(1, `rgba(${rgb(theme.accent)},0)`);
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, 320, 90);
  });
}
