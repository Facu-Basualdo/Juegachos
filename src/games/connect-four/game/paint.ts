/** Ayudas de canvas: lienzos a escala, desenfoque y azar repetible. */

export type Ctx = CanvasRenderingContext2D;

export interface Layer {
  canvas: HTMLCanvasElement;
  ctx: Ctx;
}

/** Lienzo de w x h px CSS, con el contexto ya escalado a `dpr`. */
export function layer(w: number, h: number, dpr: number): Layer {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w * dpr));
  canvas.height = Math.max(1, Math.ceil(h * dpr));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);
  return { canvas, ctx };
}

/**
 * Dibuja fuera de foco: pinta en chico y agranda de a dobles con suavizado (queda
 * parejo y anda en todos los navegadores, a diferencia de `ctx.filter`).
 */
export function blurred(target: Ctx, w: number, h: number, factor: number, draw: (ctx: Ctx) => void): void {
  let src = layer(w, h, 1 / factor).canvas;
  const first = src.getContext("2d")!;
  draw(first);
  // Corrido contra si mismo: sin esto las diagonales quedan escalonadas al agrandar.
  first.setTransform(1, 0, 0, 1, 0, 0);
  const copy = layer(src.width, src.height, 1);
  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
    copy.ctx.drawImage(src, 0, 0);
    first.globalAlpha = 0.4;
    first.drawImage(copy.canvas, dx, dy);
  }
  for (let f = factor; f > 2; f /= 2) {
    const next = layer(src.width * 2, src.height * 2, 1);
    next.ctx.imageSmoothingQuality = "high";
    next.ctx.drawImage(src, 0, 0, src.width * 2, src.height * 2);
    src = next.canvas;
  }
  target.imageSmoothingQuality = "high";
  target.drawImage(src, 0, 0, w, h);
}

/** Azar con semilla: la veta de la mesa es siempre la misma. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const k = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}
