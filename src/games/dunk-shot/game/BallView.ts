import { BALL_RADIUS } from "./constants";
import { bitmap, blit, ease, type Bitmap, type Ctx } from "./paint";

const R = BALL_RADIUS;
const SEAM = 22; // puntos por costura

/**
 * La pelota: una esfera que gira de verdad. Las costuras son curvas sobre la esfera,
 * rotadas con una matriz, y solo se dibuja la mitad que mira para aca; la luz queda
 * quieta encima. `ox/oy` es un corrimiento de dibujo (cuando se acomoda en la red o se
 * estira la gomera): la fisica no se entera.
 */
export class BallView {
  ox = 0;
  oy = 0;
  private ovx = 0;
  private ovy = 0;
  private spin = 0; // rad/s
  private squash = 0;
  private squashA = 0;
  private readonly seams: Float32Array[] = [];
  /** Matriz de rotacion por filas. */
  private readonly m = new Float32Array([0.94, 0.1, 0.33, -0.17, 0.97, 0.18, -0.3, -0.23, 0.93]);
  private readonly skin: Bitmap;
  private readonly light: Bitmap;

  constructor(px: number) {
    const ring = (fn: (a: number) => [number, number, number]): void => {
      const pts = new Float32Array((SEAM + 1) * 3);
      for (let i = 0; i <= SEAM; i++) pts.set(fn((i / SEAM) * Math.PI * 2), i * 3);
      this.seams.push(pts);
    };
    ring((a) => [Math.cos(a), Math.sin(a), 0]);
    ring((a) => [Math.cos(a), 0, Math.sin(a)]);
    for (const s of [-1, 1]) {
      // Las dos curvas del costado: un circulo menor apenas ondulado.
      ring((a) => {
        const x = s * (0.62 - 0.12 * Math.cos(a * 2));
        const r = Math.sqrt(1 - x * x);
        return [x, r * Math.cos(a), r * Math.sin(a)];
      });
    }
    const D = R * 2;
    this.skin = bitmap(D, D, px, (c) => {
      c.beginPath();
      c.arc(R, R, R, 0, 7);
      c.clip();
      const g = c.createRadialGradient(R - 6, R - 8, 2, R, R, R * 1.1);
      g.addColorStop(0, "#ffb163");
      g.addColorStop(0.55, "#f57a2c");
      g.addColorStop(1, "#b8431a");
      c.fillStyle = g;
      c.fillRect(0, 0, D, D);
      c.fillStyle = "rgba(120,40,10,0.16)";
      for (let y = 1; y < D; y += 2.6) for (let x = (Math.round(y / 2.6) % 2) * 1.3; x < D; x += 2.6) c.fillRect(x, y, 1, 1);
    });
    this.light = bitmap(D, D, px, (c) => {
      c.beginPath();
      c.arc(R, R, R, 0, 7);
      c.clip();
      const shade = c.createRadialGradient(R - 5, R - 7, R * 0.55, R, R, R * 1.06);
      shade.addColorStop(0, "rgba(40,8,30,0)");
      shade.addColorStop(1, "rgba(40,8,40,0.55)");
      c.fillStyle = shade;
      c.fillRect(0, 0, D, D);
      const spec = c.createRadialGradient(R - 7, R - 9, 0, R - 7, R - 9, 9);
      spec.addColorStop(0, "rgba(255,246,220,0.75)");
      spec.addColorStop(1, "rgba(255,246,220,0)");
      c.fillStyle = spec;
      c.fillRect(0, 0, D, D);
      // Filo frio de la luna, abajo a la derecha.
      c.strokeStyle = "rgba(150,180,255,0.45)";
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(R, R, R - 1, 0.1, 1.5);
      c.stroke();
    });
  }

  /** Cae en la red: el dibujo sigue de largo y vuelve, la fisica ya esta quieta. */
  settle(ox: number, oy: number, vx: number, vy: number): void {
    this.ox = ox;
    this.oy = oy;
    this.ovx = vx * 0.32;
    this.ovy = Math.min(420, vy * 0.42);
    this.spin = vx * 0.012;
  }

  bump(angle: number, amount: number): void {
    this.squash = Math.min(0.28, this.squash + amount);
    this.squashA = angle;
  }

  /** @param pull estiron de la gomera mientras se apunta (o null) */
  update(dt: number, flying: boolean, vx: number, px: number, py: number): void {
    if (flying) {
      this.spin = vx / 46;
      const k = ease(26, dt);
      this.ox -= this.ox * k;
      this.oy -= this.oy * k;
      this.ovx = this.ovy = 0;
    } else {
      // Resorte amortiguado hacia el punto de reposo (o hacia el dedo).
      let left = Math.min(dt, 0.05);
      while (left > 0) {
        const h = Math.min(left, 1 / 120);
        left -= h;
        this.ovx += ((px - this.ox) * 420 - this.ovx * 19) * h;
        this.ovy += ((py - this.oy) * 420 - this.ovy * 19) * h;
        this.ox += this.ovx * h;
        this.oy += this.ovy * h;
      }
      this.spin *= Math.exp(-4 * dt);
    }
    this.squash *= Math.exp(-15 * dt);
    this.rotate(this.spin * dt);
  }

  /** Gira sobre un eje casi perpendicular a la pantalla, apenas volcado. */
  private rotate(a: number): void {
    if (a === 0) return;
    const ax = 0.3;
    const ay = 0.18;
    const az = 0.9368;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const t = 1 - c;
    const r0 = t * ax * ax + c, r1 = t * ax * ay - s * az, r2 = t * ax * az + s * ay;
    const r3 = t * ax * ay + s * az, r4 = t * ay * ay + c, r5 = t * ay * az - s * ax;
    const r6 = t * ax * az - s * ay, r7 = t * ay * az + s * ax, r8 = t * az * az + c;
    const m = this.m;
    for (let i = 0; i < 3; i++) {
      const x = m[i], y = m[i + 3], z = m[i + 6];
      m[i] = r0 * x + r1 * y + r2 * z;
      m[i + 3] = r3 * x + r4 * y + r5 * z;
      m[i + 6] = r6 * x + r7 * y + r8 * z;
    }
  }

  draw(ctx: Ctx, x: number, y: number, heat: number): void {
    ctx.save();
    ctx.translate(x, y);
    if (this.squash > 0.01) {
      ctx.rotate(this.squashA);
      ctx.scale(1 - this.squash, 1 + this.squash * 0.7);
      ctx.rotate(-this.squashA);
    }
    blit(ctx, this.skin, -R, -R);
    const m = this.m;
    ctx.strokeStyle = heat > 0.5 ? "#5a1206" : "#3a1420";
    ctx.lineWidth = 1.9;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const pts of this.seams) {
      let pen = false;
      for (let i = 0; i < pts.length; i += 3) {
        const a = pts[i], b = pts[i + 1], c = pts[i + 2];
        if (m[6] * a + m[7] * b + m[8] * c < 0) {
          pen = false;
          continue;
        }
        const sx = (m[0] * a + m[1] * b + m[2] * c) * (R - 0.8);
        const sy = (m[3] * a + m[4] * b + m[5] * c) * (R - 0.8);
        if (pen) ctx.lineTo(sx, sy);
        else ctx.moveTo(sx, sy);
        pen = true;
      }
    }
    ctx.stroke();
    blit(ctx, this.light, -R, -R);
    ctx.strokeStyle = "rgba(24,8,28,0.7)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, 7);
    ctx.stroke();
    ctx.restore();
  }
}
