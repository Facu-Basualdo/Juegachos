/** Utilidades de dibujo compartidas por las capas de la escena. */

export type Ctx = CanvasRenderingContext2D;

/** Bitmap en unidades del mundo: se dibuja una vez y despues solo se copia. */
export interface Bitmap {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

export function bitmap(w: number, h: number, px: number, draw: (ctx: Ctx) => void): Bitmap {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w * px));
  canvas.height = Math.max(1, Math.ceil(h * px));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(px, px);
  draw(ctx);
  return { canvas, w: canvas.width / px, h: canvas.height / px };
}

export function blit(ctx: Ctx, b: Bitmap, x: number, y: number): void {
  ctx.drawImage(b.canvas, x, y, b.w, b.h);
}

/** Generador con semilla: el barrio es siempre el mismo aunque cambie el tamano. */
export function seeded(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Suavizado exponencial independiente de los fps. */
export const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

type RGB = readonly [number, number, number];
export const rgb = (hex: string): RGB => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
export function mixRgb(a: RGB, b: RGB, t: number): string {
  return `rgb(${Math.round(mix(a[0], b[0], t))},${Math.round(mix(a[1], b[1], t))},${Math.round(mix(a[2], b[2], t))})`;
}

/** Mancha de luz redonda, para sumar con "lighter". */
export function glow(color: string, r: number, px: number, core = 0): Bitmap {
  const [cr, cg, cb] = rgb(color);
  return bitmap(r * 2, r * 2, px, (c) => {
    const g = c.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, `rgba(${cr},${cg},${cb},1)`);
    if (core) g.addColorStop(core, `rgba(${cr},${cg},${cb},0.8)`);
    g.addColorStop(0.45, `rgba(${cr},${cg},${cb},0.24)`);
    g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, r * 2, r * 2);
  });
}

/** Hiladas de ladrillo a la vista, con tonos desparejos. */
export function bricks(c: Ctx, x: number, y: number, w: number, h: number, base: string, rnd: () => number): void {
  c.fillStyle = base;
  c.fillRect(x, y, w, h);
  const bw = 19;
  const bh = 8;
  for (let row = 0; row * bh < h; row++) {
    for (let bx = (row % 2) * (-bw / 2); bx < w; bx += bw) {
      const k = rnd();
      c.fillStyle = k < 0.5 ? `rgba(0,0,12,${0.05 + k * 0.3})` : `rgba(255,190,150,${(k - 0.5) * 0.17})`;
      const left = Math.max(0, bx);
      const width = Math.min(w, bx + bw - 1.3) - left;
      if (width > 0) c.fillRect(x + left, y + row * bh, width, Math.min(bh - 1.3, h - row * bh));
    }
  }
}

/** Chorreaduras y manchas de humedad. */
export function stains(c: Ctx, x: number, y: number, w: number, h: number, n: number, rnd: () => number): void {
  for (let i = 0; i < n; i++) {
    const sx = x + rnd() * w;
    const sw = 2 + rnd() * 12;
    const sh = Math.min(h, 30 + rnd() * h * 0.8);
    const g = c.createLinearGradient(0, y, 0, y + sh);
    g.addColorStop(0, `rgba(6,8,24,${0.14 + rnd() * 0.2})`);
    g.addColorStop(1, "rgba(6,8,24,0)");
    c.fillStyle = g;
    c.fillRect(sx, y, Math.min(sw, x + w - sx), sh);
  }
}

/** Chapa acanalada. */
export function corrugated(c: Ctx, x: number, y: number, w: number, h: number, base: string, rnd: () => number): void {
  c.fillStyle = base;
  c.fillRect(x, y, w, h);
  for (let u = 0; u < w; u += 7) {
    c.fillStyle = "rgba(255,235,210,0.10)";
    c.fillRect(x + u, y, 2, h);
    c.fillStyle = "rgba(0,0,20,0.28)";
    c.fillRect(x + u + 4, y, 2.4, h);
  }
  for (let i = 0; i < (w * h) / 2600; i++) {
    c.fillStyle = `rgba(150,70,35,${0.1 + rnd() * 0.25})`;
    c.beginPath();
    c.ellipse(x + rnd() * w, y + rnd() * h, 3 + rnd() * 9, 4 + rnd() * 18, 0, 0, 7);
    c.fill();
  }
}

/** Tejido de alambre romboidal. */
export function mesh(c: Ctx, x: number, y: number, w: number, h: number, step: number, color: string): void {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.strokeStyle = color;
  c.lineWidth = 0.9;
  c.beginPath();
  for (let u = -h; u < w; u += step) {
    c.moveTo(x + u, y);
    c.lineTo(x + u + h, y + h);
    c.moveTo(x + u + h, y);
    c.lineTo(x + u, y + h);
  }
  c.stroke();
  c.restore();
}
