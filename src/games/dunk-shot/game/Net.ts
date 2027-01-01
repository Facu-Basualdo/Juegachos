import { BALL_RADIUS, NET_DEPTH, RIM_RADIUS } from "./constants";
import type { Ctx } from "./paint";

const COLS = 9;
const ROWS = 7;
const TOP = RIM_RADIUS - 4;
const BOTTOM = 25;
const STEP = 1 / 120;
const N = COLS * ROWS;

/**
 * Red de piolin: una malla de puntos con Verlet, atada al aro arriba. Cada punto tira
 * suave hacia su forma de reposo, los vecinos no se estiran mas que su largo y la pelota
 * la infla. Coordenadas relativas al aro. Solo es dibujo: no toca la pelota.
 */
export class Net {
  private readonly x = new Float32Array(N);
  private readonly y = new Float32Array(N);
  private readonly px = new Float32Array(N);
  private readonly py = new Float32Array(N);
  private readonly rx = new Float32Array(N);
  private readonly ry = new Float32Array(N);
  private acc = 0;
  private lastHoopX = 0;
  /** 0 = piolin; 1 = encendida por la racha. */
  heat = 0;

  constructor() {
    for (let r = 0; r < ROWS; r++) {
      const t = r / (ROWS - 1);
      const half = BOTTOM + (TOP - BOTTOM) * Math.pow(1 - t, 1.5);
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        const u = (c / (COLS - 1)) * 2 - 1;
        // Mirada de frente: las columnas se aprietan hacia los bordes, como un cilindro.
        this.rx[i] = this.x[i] = this.px[i] = Math.sin((u * Math.PI) / 2) * half;
        this.ry[i] = this.y[i] = this.py[i] = t * NET_DEPTH + Math.cos((u * Math.PI) / 2) * 6 * (1 - t * 0.5);
      }
    }
  }

  /** Sacudon: el latigazo de la red cuando la pelota entra o sale. */
  kick(vx: number, vy: number): void {
    for (let r = 1; r < ROWS; r++) {
      const w = (r / (ROWS - 1)) ** 2;
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        this.px[i] -= vx * STEP * w * (0.8 + (c % 3) * 0.2);
        this.py[i] -= vy * STEP * w * (0.8 + (c % 2) * 0.3);
      }
    }
  }

  /**
   * @param hoopX para que la red quede atras cuando el aro se mueve
   * @param bx,by pelota relativa al aro; `inside` si esta adentro
   * @param sx,sy estiron de la gomera (la red acompana al dedo)
   */
  update(dt: number, hoopX: number, inside: boolean, bx: number, by: number, sx: number, sy: number): void {
    const drag = Math.max(-6, Math.min(6, hoopX - this.lastHoopX));
    this.lastHoopX = hoopX;
    for (let i = COLS; i < N; i++) {
      const w = Math.floor(i / COLS) / (ROWS - 1);
      this.x[i] -= drag * w * 0.6;
      this.px[i] -= drag * w * 0.6;
    }
    this.acc = Math.min(this.acc + dt, STEP * 6);
    while (this.acc >= STEP) {
      this.acc -= STEP;
      this.step(inside, bx, by, sx, sy);
    }
  }

  private step(inside: boolean, bx: number, by: number, sx: number, sy: number): void {
    const { x, y, px, py, rx, ry } = this;
    for (let i = COLS; i < N; i++) {
      const w = Math.floor(i / COLS) / (ROWS - 1);
      let tx = rx[i] + sx * w;
      let ty = ry[i] + sy * w;
      if (inside) {
        // La pelota ensancha la red a su altura y la tensa hacia abajo.
        const dy = ty - by;
        const r2 = (BALL_RADIUS + 3) ** 2 - dy * dy;
        if (r2 > 0) {
          const half = Math.sqrt(r2);
          const u = ((i % COLS) / (COLS - 1)) * 2 - 1;
          const wide = bx + Math.sin((u * Math.PI) / 2) * half;
          if (Math.abs(wide - bx) > Math.abs(tx - bx)) tx = wide;
        }
        ty += Math.max(0, by - 4) * 0.35 * w;
      }
      const vx = (x[i] - px[i]) * 0.965;
      const vy = (y[i] - py[i]) * 0.965;
      px[i] = x[i];
      py[i] = y[i];
      x[i] += vx + (tx - x[i]) * 0.035;
      y[i] += vy + (ty - y[i]) * 0.035 + 0.006;
    }
    // Los piolines no se estiran: cada punto cuelga a lo sumo un largo del de arriba.
    for (let i = COLS; i < N; i++) {
      const up = i - COLS;
      const dx = x[i] - x[up];
      const dy = y[i] - y[up];
      const d = Math.hypot(dx, dy);
      const max = 15;
      if (d > max) {
        x[i] = x[up] + (dx / d) * max;
        y[i] = y[up] + (dy / d) * max;
      }
    }
  }

  /** Mitad de atras (mas angosta y apagada): se dibuja debajo de la pelota. */
  drawBack(ctx: Ctx, hx: number, hy: number): void {
    this.trace(ctx, hx, hy - 5, 0.88);
    ctx.strokeStyle = this.heat > 0.02 ? `rgba(255,${150 - 50 * this.heat},60,${0.3 + this.heat * 0.3})` : "rgba(190,205,240,0.3)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  drawFront(ctx: Ctx, hx: number, hy: number): void {
    this.trace(ctx, hx, hy, 1);
    if (this.heat > 0.02) {
      ctx.strokeStyle = `rgba(255,90,20,${this.heat * 0.35})`;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,${Math.round(245 - 40 * this.heat)},${Math.round(225 - 90 * this.heat)},0.95)`;
    } else ctx.strokeStyle = "rgba(240,244,255,0.85)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  private trace(ctx: Ctx, hx: number, hy: number, k: number): void {
    const { x, y } = this;
    ctx.beginPath();
    // Rombos: dos familias de piolines que se cruzan en los nudos.
    for (let c = 0; c < COLS; c += 2) {
      for (let dir = -1; dir <= 1; dir += 2) {
        let col = c;
        let d = dir;
        ctx.moveTo(hx + x[col] * k, hy + y[col]);
        for (let r = 1; r < ROWS; r++) {
          if (col + d < 0 || col + d >= COLS) d = -d;
          col += d;
          const i = r * COLS + col;
          ctx.lineTo(hx + x[i] * k, hy + y[i]);
        }
      }
    }
  }
}
