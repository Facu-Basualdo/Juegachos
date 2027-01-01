import { between, makeRng, type Rng } from "../sim/rng";
import { css, shade, vary, type RGB } from "./color";

const TAU = Math.PI * 2;

/** Pintar es lento: los pintores ceden el paso cada tanto (ver `Scenery`). */
export type Painting = Generator<void, void, void>;

/**
 * Un pincel sobre un lienzo propio, en unidades del mundo. `wrap` > 0 hace que el lienzo
 * se repita: lo que se sale por un costado vuelve a entrar por el otro.
 */
export class Brush {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;

  readonly width: number;
  readonly top: number;
  readonly bottom: number;
  readonly res: number;
  rng: Rng;
  readonly wrap: number;

  constructor(
    width: number,
    top: number,
    bottom: number,
    res: number,
    rng: Rng,
    wrap = 0,
  ) {
    this.width = width;
    this.top = top;
    this.bottom = bottom;
    this.res = res;
    this.rng = rng;
    this.wrap = wrap;
    this.canvas = document.createElement("canvas");
    this.canvas.width = Math.ceil(width * res);
    this.canvas.height = Math.ceil((bottom - top) * res);
    this.ctx = this.canvas.getContext("2d")!;
    this.ctx.scale(this.canvas.width / width, this.canvas.height / (bottom - top));
    this.ctx.translate(0, -top);
    this.ctx.lineCap = "round";
    this.ctx.lineJoin = "round";
  }

  /**
   * Dibuja algo en `x`. Si asoma por un costado del lienzo lo repite en el otro con el
   * mismo azar, asi las dos mitades casan.
   */
  at(x: number, reach: number, draw: () => void): void {
    const outer = this.rng;
    const seed = outer() * 4294967296;
    this.stamp(x, seed, draw);
    if (this.wrap && x - reach < 0) this.stamp(x + this.wrap, seed, draw);
    else if (this.wrap && x + reach > this.wrap) this.stamp(x - this.wrap, seed, draw);
    this.rng = outer;
  }

  private stamp(x: number, seed: number, draw: () => void): void {
    this.rng = makeRng(seed);
    this.ctx.save();
    this.ctx.translate(x, 0);
    draw();
    this.ctx.restore();
  }

  /** Mancha plana con el borde apenas tembloroso. */
  blob(points: readonly number[], color: RGB, wobble = 1): void {
    this.path(points, wobble);
    this.ctx.fillStyle = css(color);
    this.ctx.fill();
  }

  /** Arma el camino cerrado de un poligono con lados temblorosos. */
  path(points: readonly number[], wobble = 1): void {
    const { ctx, rng } = this;
    ctx.beginPath();
    const n = points.length;
    ctx.moveTo(points[0], points[1]);
    for (let i = 0; i < n; i += 2) {
      const x0 = points[i];
      const y0 = points[i + 1];
      const x1 = points[(i + 2) % n];
      const y1 = points[(i + 3) % n];
      ctx.quadraticCurveTo(
        (x0 + x1) / 2 + between(rng, -wobble, wobble),
        (y0 + y1) / 2 + between(rng, -wobble, wobble),
        x1,
        y1,
      );
    }
    ctx.closePath();
  }

  /** Una pincelada seca: un manojo de pelos finos en la misma direccion. */
  dry(x: number, y: number, len: number, w: number, angle: number, color: RGB, alpha: number): void {
    const { ctx, rng } = this;
    const hairs = Math.max(2, Math.round(w / 2.4));
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const bend = between(rng, -0.08, 0.08) * len;
    ctx.beginPath();
    for (let i = 0; i < hairs; i++) {
      const off = (i / (hairs - 1) - 0.5) * w;
      const a = -len / 2 + rng() * len * 0.22;
      const b = len / 2 - rng() * len * 0.3;
      const ox = x - s * off;
      const oy = y + c * off;
      ctx.moveTo(ox + c * a, oy + s * a);
      ctx.quadraticCurveTo(ox - s * bend, oy + c * bend, ox + c * b, oy + s * b);
    }
    ctx.lineWidth = (w / hairs) * between(rng, 0.55, 1.1);
    ctx.strokeStyle = css(color, alpha);
    ctx.stroke();
  }

  /** Golpe de pincel cargado: una sola marca gorda. */
  dab(x: number, y: number, len: number, w: number, angle: number, color: RGB, alpha = 1): void {
    const { ctx } = this;
    const dx = (Math.cos(angle) * len) / 2;
    const dy = (Math.sin(angle) * len) / 2;
    ctx.beginPath();
    ctx.moveTo(x - dx, y - dy);
    ctx.lineTo(x + dx, y + dy);
    ctx.lineWidth = w;
    ctx.strokeStyle = css(color, alpha);
    ctx.stroke();
  }

  oval(x: number, y: number, rx: number, ry: number, color: RGB, alpha = 1, angle = 0): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
    ctx.fillStyle = css(color, alpha);
    ctx.fill();
  }

  /** Poligono relleno y trabajado con pinceladas secas que no se salen de el. */
  slab(
    points: readonly number[],
    color: RGB,
    opts: { angle?: number; count?: number; len?: number; w?: number; vary?: number; wobble?: number } = {},
  ): void {
    const { ctx, rng } = this;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < points.length; i += 2) {
      x0 = Math.min(x0, points[i]);
      x1 = Math.max(x1, points[i]);
      y0 = Math.min(y0, points[i + 1]);
      y1 = Math.max(y1, points[i + 1]);
    }
    ctx.save();
    this.path(points, opts.wobble ?? 1);
    ctx.fillStyle = css(color);
    ctx.fill();
    ctx.clip();
    const w = opts.w ?? 8;
    const len = opts.len ?? 30;
    const count = opts.count ?? Math.ceil(((x1 - x0) * (y1 - y0)) / (w * len * 0.9));
    for (let i = 0; i < count; i++) {
      this.dry(
        between(rng, x0, x1),
        between(rng, y0, y1),
        len * between(rng, 0.6, 1.3),
        w * between(rng, 0.6, 1.3),
        (opts.angle ?? 0) + between(rng, -0.12, 0.12),
        vary(rng, color, opts.vary ?? 0.2),
        between(rng, 0.35, 0.8),
      );
    }
    ctx.restore();
  }

  /** Linea de tinta a mano: dos pasadas que no coinciden del todo. */
  ink(points: readonly number[], w: number, color: RGB, wobble = 0.7): void {
    const { ctx, rng } = this;
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let i = 0; i < points.length; i += 2) {
        const x = points[i] + between(rng, -wobble, wobble);
        const y = points[i + 1] + between(rng, -wobble, wobble);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineWidth = w * (pass === 0 ? 1 : 0.55);
      ctx.strokeStyle = css(color, pass === 0 ? 0.95 : 0.7);
      ctx.stroke();
    }
  }

  /** Follaje: golpes de pincel en una elipse, mas claros del lado de la luz (derecha). */
  foliage(x: number, y: number, rx: number, ry: number, color: RGB, size = 7): void {
    const { rng } = this;
    this.oval(x, y, rx * 0.86, ry * 0.86, shade(color, -0.16));
    const count = Math.ceil((rx * ry) / (size * size * 0.42));
    for (let i = 0; i < count; i++) {
      const a = rng() * TAU;
      const r = Math.sqrt(rng());
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      const glow = (px * 0.55 - py) * 0.3;
      this.dab(
        x + px * rx,
        y + py * ry,
        size * between(rng, 0.4, 1),
        size * between(rng, 0.55, 1),
        between(rng, -0.9, 0.5),
        shade(color, Math.max(-0.3, Math.min(0.34, glow + between(rng, -0.1, 0.1)))),
      );
    }
  }

  /** Mata de pasto: hojas que salen de un punto. */
  tuft(x: number, y: number, h: number, blades: number, color: RGB, spread = 0.5): void {
    const { ctx, rng } = this;
    for (let i = 0; i < blades; i++) {
      const lean = between(rng, -spread, spread);
      const len = h * between(rng, 0.55, 1);
      const bx = x + between(rng, -h * 0.22, h * 0.22);
      ctx.beginPath();
      ctx.moveTo(bx, y);
      ctx.quadraticCurveTo(bx + lean * len * 0.3, y - len * 0.6, bx + lean * len, y - len);
      ctx.lineWidth = Math.max(1, h * 0.075 * between(rng, 0.7, 1.3));
      ctx.strokeStyle = css(vary(rng, color, 0.22));
      ctx.stroke();
    }
  }

  /** Grano del papel sobre lo ya pintado (no ensucia lo transparente). */
  grain(strength = 1): void {
    const { ctx, canvas } = this;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = strength;
    ctx.fillStyle = ctx.createPattern(paperGrain(), "repeat")!;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }
}

/** Suma de senos que se repite exacto en `width`: crestas y orillas sin costura. */
export function rolling(rng: Rng, width: number, waves: readonly (readonly [number, number])[]): (x: number) => number {
  const parts = waves.map(([cycles, amp]) => [(TAU * cycles) / width, amp, rng() * TAU] as const);
  return (x) => {
    let y = 0;
    for (const [k, amp, phase] of parts) y += Math.sin(x * k + phase) * amp;
    return y;
  };
}

let grainTile: HTMLCanvasElement | null = null;

/** Textura de papel: motas claras y oscuras muy suaves. */
export function paperGrain(): HTMLCanvasElement {
  if (grainTile) return grainTile;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const noise = new Float32Array(size * size);
  for (let i = 0; i < noise.length; i++) noise[i] = Math.random() - 0.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const g = (dx: number, dy: number): number => noise[((y + dy) & 255) * size + ((x + dx) & 255)];
      // Un filtro corto: el grano tiene cuerpo, no es nieve de televisor.
      const v = (g(0, 0) * 2 + g(1, 0) + g(0, 1) + g(1, 1) + g(-1, 0) + g(0, -1)) / 3.2;
      const i = (y * size + x) * 4;
      const tone = v > 0 ? 255 : 40;
      img.data[i] = tone;
      img.data[i + 1] = tone;
      img.data[i + 2] = v > 0 ? 235 : 60;
      img.data[i + 3] = Math.min(34, Math.abs(v) * 40);
    }
  }
  ctx.putImageData(img, 0, 0);
  grainTile = canvas;
  return canvas;
}
