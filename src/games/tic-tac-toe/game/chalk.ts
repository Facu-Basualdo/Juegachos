/**
 * La tiza: convierte trazos en dibujos asperos y los va revelando de punta a punta. Cada
 * dibujo se pinta una sola vez (`ChalkSprite`); escribirlo o borrarlo es solo tapar.
 */
export type Ctx = CanvasRenderingContext2D;

/** Puntos de un trazo: x0, y0, x1, y1... en px. */
export type Stroke = number[];

export function layer(w: number, h: number, dpr: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w * dpr));
  canvas.height = Math.max(1, Math.ceil(h * dpr));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);
  return { canvas, ctx };
}

export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Trazos ----------

const probe = document.createElementNS("http://www.w3.org/2000/svg", "path");
const sampled = new Map<string, Stroke>();

/** Puntos de un path SVG en sus propias unidades (memorizado: las letras se repiten). */
function samplePath(d: string): Stroke {
  let pts = sampled.get(d);
  if (!pts) {
    probe.setAttribute("d", d);
    const len = probe.getTotalLength();
    const n = Math.max(2, Math.ceil(len / 0.5));
    pts = [];
    for (let i = 0; i <= n; i++) {
      const p = probe.getPointAtLength((len * i) / n);
      pts.push(p.x, p.y);
    }
    sampled.set(d, pts);
  }
  return pts;
}

/** Un path escalado y corrido, con el pulso de una mano (`wobble` px). */
export function trace(d: string, scale: number, dx: number, dy: number, wobble: number, rnd: () => number): Stroke {
  const src = samplePath(d);
  const a = rnd() * 7;
  const b = rnd() * 7;
  const out: Stroke = new Array(src.length);
  for (let i = 0; i < src.length; i += 2) {
    const t = i * 0.05;
    out[i] = src[i] * scale + dx + Math.sin(t + a) * wobble;
    out[i + 1] = src[i + 1] * scale + dy + Math.sin(t * 1.3 + b) * wobble;
  }
  return out;
}

/** Linea a mano alzada entre dos puntos. */
export function line(x0: number, y0: number, x1: number, y1: number, wobble: number, rnd: () => number): Stroke {
  const n = Math.max(8, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6));
  const nx = y1 - y0;
  const ny = x0 - x1;
  const m = Math.hypot(nx, ny) || 1;
  const a = rnd() * 7;
  const f = 2 + rnd() * 2;
  const bow = (rnd() - 0.5) * 3 * wobble;
  const out: Stroke = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const k = (Math.sin(t * f + a) * wobble + Math.sin(t * Math.PI) * bow) / m;
    out.push(x0 + (x1 - x0) * t + nx * k, y0 + (y1 - y0) * t + ny * k);
  }
  return out;
}

// ---------- Grano ----------

let grainTile: HTMLCanvasElement | null = null;

/** Huecos donde la pizarra no agarra tiza (se usa para borrar). */
function grain(): HTMLCanvasElement {
  if (grainTile) return grainTile;
  const n = 192;
  const { canvas, ctx } = layer(n, n, 1);
  const img = ctx.createImageData(n, n);
  const rnd = seeded(91);
  for (let i = 0; i < n * n; i++) {
    const r = rnd();
    img.data[i * 4 + 3] = r > 0.72 ? 130 + rnd() * 125 : r > 0.4 ? rnd() * 70 : 0;
  }
  ctx.putImageData(img, 0, 0);
  grainTile = canvas;
  return canvas;
}

/** Saca granos de todo lo dibujado en `ctx` (en px de pantalla, sin escalar). */
export function roughen(ctx: Ctx, strength = 1): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "destination-out";
  ctx.globalAlpha = strength;
  ctx.fillStyle = ctx.createPattern(grain(), "repeat")!;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

/** Un trazo de tiza: cuerpo translucido mas un manojo de hilos corridos. */
export function chalkStroke(ctx: Ctx, pts: Stroke, width: number, color: string, rnd: () => number): void {
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = width * 0.86;
  path(ctx, pts, 0, 0, 0, rnd);
  ctx.stroke();
  const threads = Math.round(Math.min(13, Math.max(5, width * 1.3)));
  for (let k = 0; k < threads; k++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * width * 0.46;
    ctx.globalAlpha = 0.3 + rnd() * 0.45;
    ctx.lineWidth = Math.max(0.7, width * (0.14 + rnd() * 0.16));
    path(ctx, pts, Math.cos(a) * r, Math.sin(a) * r, width * 0.07, rnd);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function path(ctx: Ctx, pts: Stroke, ox: number, oy: number, jitter: number, rnd: () => number): void {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    ctx.lineTo(pts[i] + ox + (rnd() - 0.5) * jitter * 2, pts[i + 1] + oy + (rnd() - 0.5) * jitter * 2);
  }
}

// ---------- Dibujos que se escriben ----------

let scratch: { canvas: HTMLCanvasElement; ctx: Ctx } | null = null;

/** Lienzo de trabajo compartido, limpio y del tamano pedido (px reales). */
function scratchFor(w: number, h: number): Ctx {
  if (!scratch) scratch = layer(w, h, 1);
  const { canvas, ctx } = scratch;
  if (canvas.width < w) canvas.width = w;
  if (canvas.height < h) canvas.height = h;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, w, h);
  return ctx;
}

/** Recorrido con largo conocido: sirve para escribir, para borrar y para ubicar la mano. */
export class Route {
  readonly strokes: Stroke[];
  private readonly lengths: number[];
  readonly total: number;
  /** Ultimo punto pedido con `at` (sin asignar en cada cuadro). */
  x = 0;
  y = 0;

  constructor(strokes: Stroke[]) {
    this.strokes = strokes;
    this.lengths = strokes.map((s) => {
      let len = 0;
      for (let i = 2; i < s.length; i += 2) len += Math.hypot(s[i] - s[i - 2], s[i + 1] - s[i - 1]);
      return Math.max(len, 0.01);
    });
    this.total = this.lengths.reduce((a, b) => a + b, 0);
  }

  /** Agrega al path de `ctx` lo recorrido hasta `t` (0..1) y deja la punta en `x`, `y`. */
  draw(ctx: Ctx, t: number): void {
    let left = this.total * Math.min(1, Math.max(0, t));
    ctx.beginPath();
    for (let k = 0; k < this.strokes.length && left > 0; k++) {
      const s = this.strokes[k];
      const upTo = Math.min(1, left / this.lengths[k]) * (s.length / 2 - 1);
      ctx.moveTo(s[0], s[1]);
      const whole = Math.floor(upTo);
      for (let i = 1; i <= whole; i++) ctx.lineTo(s[i * 2], s[i * 2 + 1]);
      const f = upTo - whole;
      const a = whole * 2;
      const b = Math.min(s.length - 2, a + 2);
      this.x = s[a] + (s[b] - s[a]) * f;
      this.y = s[a + 1] + (s[b + 1] - s[a + 1]) * f;
      ctx.lineTo(this.x, this.y);
      left -= this.lengths[k];
    }
  }

  /** Ubica la punta en `t` sin dibujar. */
  at(t: number): this {
    let left = this.total * Math.min(1, Math.max(0, t));
    for (let k = 0; k < this.strokes.length; k++) {
      if (left > this.lengths[k] && k < this.strokes.length - 1) {
        left -= this.lengths[k];
        continue;
      }
      const s = this.strokes[k];
      const u = Math.min(1, left / this.lengths[k]) * (s.length / 2 - 1);
      const a = Math.min(s.length - 4, Math.floor(u) * 2);
      const f = Math.min(1, u - a / 2);
      this.x = s[a] + (s[a + 2] - s[a]) * f;
      this.y = s[a + 1] + (s[a + 3] - s[a + 1]) * f;
      break;
    }
    return this;
  }
}

/** Borrado parcial: por donde paso el borrador y cuanto se llevo. */
export interface Wipe {
  /** Primera pasada (deja la mitad en una nube) y segunda (se lleva todo). */
  halfRoute: Route;
  fullRoute: Route;
  width: number;
  half: number;
  full: number;
}

export class ChalkSprite {
  readonly route: Route;
  readonly canvas: HTMLCanvasElement;
  private readonly x: number;
  private readonly y: number;
  private readonly w: number;
  private readonly h: number;
  private readonly dpr: number;
  private readonly reach: number;

  /** `strokes` en las coordenadas donde se va a dibujar. */
  constructor(strokes: Stroke[], width: number, color: string | string[], dpr: number, rnd: () => number) {
    this.route = new Route(strokes);
    this.dpr = dpr;
    this.reach = width * 2.1;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const s of strokes) {
      for (let i = 0; i < s.length; i += 2) {
        x0 = Math.min(x0, s[i]);
        x1 = Math.max(x1, s[i]);
        y0 = Math.min(y0, s[i + 1]);
        y1 = Math.max(y1, s[i + 1]);
      }
    }
    if (!strokes.length) x0 = y0 = x1 = y1 = 0;
    const pad = width * 1.2 + 2;
    this.x = Math.floor(x0 - pad);
    this.y = Math.floor(y0 - pad);
    this.w = Math.ceil(x1 + pad) - this.x;
    this.h = Math.ceil(y1 + pad) - this.y;
    const { canvas, ctx } = layer(this.w, this.h, dpr);
    ctx.translate(-this.x, -this.y);
    strokes.forEach((s, i) => {
      const c = typeof color === "string" ? color : color[i];
      chalkStroke(ctx, s, width * (0.92 + rnd() * 0.16), c, rnd);
    });
    roughen(ctx);
    this.canvas = canvas;
  }

  /** Dibuja lo escrito hasta `t`, menos lo que se llevo el borrador. */
  draw(ctx: Ctx, t = 1, wipe: Wipe | null = null): void {
    if (t <= 0) return;
    if (t >= 1 && !wipe) {
      ctx.drawImage(this.canvas, this.x, this.y, this.w, this.h);
      return;
    }
    const pw = this.canvas.width;
    const ph = this.canvas.height;
    const s = scratchFor(pw, ph);
    s.setTransform(this.dpr, 0, 0, this.dpr, -this.x * this.dpr, -this.y * this.dpr);
    s.lineCap = "round";
    s.lineJoin = "round";
    if (t < 1) {
      s.strokeStyle = "#000";
      s.lineWidth = this.reach;
      this.route.draw(s, t);
      s.stroke();
      s.globalCompositeOperation = "source-in";
    }
    s.drawImage(this.canvas, this.x, this.y, this.w, this.h);
    if (wipe) {
      s.globalCompositeOperation = "destination-out";
      s.lineWidth = wipe.width;
      if (wipe.half > 0) {
        s.globalAlpha = 0.84;
        wipe.halfRoute.draw(s, wipe.half);
        s.stroke();
      }
      if (wipe.full > 0) {
        s.globalAlpha = 1;
        wipe.fullRoute.draw(s, wipe.full);
        s.stroke();
      }
    }
    ctx.drawImage(s.canvas, 0, 0, pw, ph, this.x, this.y, this.w, this.h);
  }
}
