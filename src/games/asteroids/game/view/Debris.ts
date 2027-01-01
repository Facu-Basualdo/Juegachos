import type { BeamRenderer, Rgb } from "./BeamRenderer";

/**
 * Escombros: trazos sueltos que salen girando y se apagan, y chispas (puntos que
 * dejan estela sola, por la persistencia del tubo). Un solo pool fijo, sin basura.
 */
const MAX = 720;
const N = 12; // x y vx vy medio-largo angulo giro vida total r g b

export class Debris {
  private readonly d = new Float32Array(MAX * N);
  private readonly color: [number, number, number] = [0, 0, 0];
  private head = 0;

  clear(): void {
    this.d.fill(0);
  }

  private put(x: number, y: number, vx: number, vy: number, half: number, angle: number, spin: number, life: number, c: Rgb, power: number): void {
    const i = this.head * N;
    this.head = (this.head + 1) % MAX;
    const d = this.d;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = vx;
    d[i + 3] = vy;
    d[i + 4] = half;
    d[i + 5] = angle;
    d[i + 6] = spin;
    d[i + 7] = life;
    d[i + 8] = life;
    d[i + 9] = c[0] * power;
    d[i + 10] = c[1] * power;
    d[i + 11] = c[2] * power;
  }

  /** Una arista que se suelta de un cuerpo con centro en (cx, cy). */
  edge(x0: number, y0: number, x1: number, y1: number, cx: number, cy: number, vx: number, vy: number, burst: number, life: number, c: Rgb, power: number): void {
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    const dx = mx - cx;
    const dy = my - cy;
    const l = Math.hypot(dx, dy) || 1;
    const k = burst * (0.45 + Math.random() * 0.9);
    this.put(
      mx, my,
      vx + (dx / l) * k + (Math.random() - 0.5) * burst * 0.35,
      vy + (dy / l) * k + (Math.random() - 0.5) * burst * 0.35,
      Math.hypot(x1 - x0, y1 - y0) / 2,
      Math.atan2(y1 - y0, x1 - x0),
      (Math.random() - 0.5) * 7,
      life * (0.6 + Math.random() * 0.6),
      c, power,
    );
  }

  sparks(x: number, y: number, count: number, speed: number, life: number, c: Rgb, power: number, from = 0, spread = Math.PI * 2, vx = 0, vy = 0): void {
    for (let i = 0; i < count; i++) {
      const a = from + (Math.random() - 0.5) * spread;
      const v = speed * (0.25 + Math.random() * 0.95);
      this.put(x, y, vx + Math.cos(a) * v, vy + Math.sin(a) * v, 0, 0, 0, life * (0.4 + Math.random() * 0.8), c, power);
    }
  }

  update(dt: number): void {
    const d = this.d;
    const drag = Math.exp(-1.5 * dt);
    for (let i = 0; i < d.length; i += N) {
      if (d[i + 7] <= 0) continue;
      d[i + 7] -= dt;
      d[i] += d[i + 2] * dt;
      d[i + 1] += d[i + 3] * dt;
      d[i + 2] *= drag;
      d[i + 3] *= drag;
      d[i + 5] += d[i + 6] * dt;
    }
  }

  draw(beam: BeamRenderer): void {
    const d = this.d;
    const c = this.color;
    for (let i = 0; i < d.length; i += N) {
      if (d[i + 7] <= 0) continue;
      const k = d[i + 7] / d[i + 8];
      c[0] = d[i + 9];
      c[1] = d[i + 10];
      c[2] = d[i + 11];
      const half = d[i + 4];
      if (half === 0) {
        beam.dot(d[i], d[i + 1], c, k * k * 1.5);
        continue;
      }
      const ca = Math.cos(d[i + 5]) * half * (0.35 + 0.65 * k);
      const sa = Math.sin(d[i + 5]) * half * (0.35 + 0.65 * k);
      beam.stroke(d[i] - ca, d[i + 1] - sa, d[i] + ca, d[i + 1] + sa, c, k * (0.4 + 0.6 * k));
    }
  }
}
