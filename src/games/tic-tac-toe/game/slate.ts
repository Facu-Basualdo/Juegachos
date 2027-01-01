import { CHALKS, WHITE } from "./constants";
import { chalkStroke, layer, roughen, seeded, trace, type Ctx } from "./chalk";
import { letter } from "./glyphs";

/** Medidas del pizarron en pantalla (px CSS). */
export interface Layout {
  w: number;
  h: number;
  /** Grosor del marco. */
  f: number;
  /** Donde empieza la repisa. */
  tray: number;
  /** Cuadricula: esquina y lado de una casilla. */
  gx: number;
  gy: number;
  cell: number;
  /** Lugar del borrador en la repisa. */
  homeX: number;
  homeY: number;
  /** Hay columnas libres a los costados de la cuadricula. */
  wide: boolean;
}

export function computeLayout(w: number, h: number, wide: boolean, room: boolean): Layout {
  const f = Math.max(9, Math.min(24, Math.min(w, h) * 0.028));
  const trayH = Math.max(30, Math.min(50, h * 0.055));
  const tray = h - trayH;
  const top = wide ? f + (room ? 92 : 74) * textScale(w, h) : 128;
  const bottom = trayH + (room ? 52 * textScale(w, h) : 14);
  const free = h - top - bottom;
  const side = Math.min(w * (wide ? 0.5 : 0.88), free, 1000);
  return {
    w,
    h,
    f,
    tray,
    gx: (w - side) / 2,
    gy: top + (free - side) * 0.42,
    cell: side / 3,
    homeX: w - f - Math.min(96, w * 0.17),
    homeY: tray + trayH * 0.2,
    wide,
  };
}

/** Los carteles crecen en monitores grandes. */
export function textScale(w: number, h: number): number {
  return w >= 1600 && h >= 950 ? 1.3 : 1;
}

/** El pizarron vacio: pizarra, marco, repisa y los restos de la clase anterior. */
export function paintSlate(ctx: Ctx, L: Layout, dpr: number): void {
  const { w, h } = L;
  const rnd = seeded(23);
  const base = ctx.createLinearGradient(0, 0, w * 0.5, h);
  base.addColorStop(0, "#3b6a57");
  base.addColorStop(0.5, "#2d5545");
  base.addColorStop(1, "#234538");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Nubes de tiza vieja: pasadas anchas de borrador.
  const haze = layer(w, h, 0.25);
  haze.ctx.lineCap = "round";
  haze.ctx.strokeStyle = WHITE;
  for (let i = 0; i < 46; i++) {
    const y = rnd() * h;
    const x = rnd() * w;
    const len = (rnd() - 0.5) * Math.max(w, h) * 0.5;
    haze.ctx.globalAlpha = 0.012 + rnd() * 0.022;
    haze.ctx.lineWidth = 30 + rnd() * 60;
    haze.ctx.beginPath();
    haze.ctx.moveTo(x, y);
    haze.ctx.quadraticCurveTo(x + len * 0.5, y - 60 * rnd(), x + len, y + (rnd() - 0.5) * 120);
    haze.ctx.stroke();
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(haze.canvas, 0, 0, w, h);

  paintLeftovers(ctx, L, dpr);
  paintGrit(ctx, w, h, dpr);

  const dim = ctx.createRadialGradient(w * 0.42, h * 0.36, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.58);
  dim.addColorStop(0, "rgba(10,24,18,0)");
  dim.addColorStop(1, "rgba(10,24,18,0.5)");
  ctx.fillStyle = dim;
  ctx.fillRect(0, 0, w, h);

  paintFrame(ctx, L);
}

/** Poros de la pizarra: puntos claros y oscuros de un pixel. */
function paintGrit(ctx: Ctx, w: number, h: number, dpr: number): void {
  const n = 160;
  const tile = layer(n, n, 1);
  const img = tile.ctx.createImageData(n, n);
  const rnd = seeded(5);
  for (let i = 0; i < n * n; i++) {
    const v = rnd() > 0.5 ? 255 : 0;
    img.data.fill(v, i * 4, i * 4 + 3);
    img.data[i * 4 + 3] = rnd() * 17;
  }
  tile.ctx.putImageData(img, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = ctx.createPattern(tile.canvas, "repeat")!;
  ctx.fillRect(0, 0, w * dpr, h * dpr);
  ctx.restore();
}

/** Lo que quedo mal borrado de la clase: cuentas a los costados, casi invisibles. */
function paintLeftovers(ctx: Ctx, L: Layout, dpr: number): void {
  if (!L.wide) return;
  const rnd = seeded(77);
  const { canvas, ctx: c } = layer(L.w, L.h, dpr);
  const write = (text: string, x: number, y: number, size: number, tilt: number): void => {
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    for (const s of letter(text).strokes) {
      chalkStroke(c, trace(s.d, size / 14, (s.x * size) / 14, 0, size * 0.02, rnd), size * 0.11, WHITE, rnd);
    }
    c.restore();
  };
  const left = L.f + L.gx * 0.16;
  const right = L.gx + L.cell * 3 + L.gx * 0.2;
  const u = Math.min(30, L.gx * 0.1);
  write("7 X 8 = 56", left, L.h * 0.68, u, -0.03);
  write("7 X 9 = 63", left + u * 0.4, L.h * 0.68 + u * 1.9, u, -0.02);
  write("TAREA:", right, L.h * 0.63, u, 0.02);
  write("PÁG. 42 Y 43", right, L.h * 0.63 + u * 1.9, u * 0.85, 0.02);
  roughen(c);
  // Pasadas de borrador encima: por eso se leen a medias.
  c.globalCompositeOperation = "destination-out";
  c.lineCap = "round";
  c.lineWidth = u * 1.5;
  c.globalAlpha = 0.6;
  for (const [x, y] of [[left, L.h * 0.7], [right, L.h * 0.66]]) {
    c.beginPath();
    c.moveTo(x + u * 2, y - u);
    c.lineTo(x + u * 8, y + u * 0.4);
    c.lineTo(x + u * 3, y + u * 2);
    c.stroke();
  }
  ctx.globalAlpha = 0.15;
  ctx.drawImage(canvas, 0, 0, L.w, L.h);
  ctx.globalAlpha = 1;
}

// ---------- Madera ----------

function paintFrame(ctx: Ctx, L: Layout): void {
  const { w, h, f, tray } = L;
  // Sombra del marco sobre la pizarra (la luz viene de arriba a la izquierda).
  const shade = (x0: number, y0: number, x1: number, y1: number, a: number, rx: number, ry: number, rw: number, rh: number): void => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(8,18,13,${a})`);
    g.addColorStop(1, "rgba(8,18,13,0)");
    ctx.fillStyle = g;
    ctx.fillRect(rx, ry, rw, rh);
  };
  shade(0, f, 0, f + 16, 0.6, 0, f, w, 16);
  shade(f, 0, f + 16, 0, 0.6, f, 0, 16, h);
  shade(w - f, 0, w - f - 7, 0, 0.35, w - f - 7, 0, 7, h);

  plank(ctx, [[0, 0], [w, 0], [w - f, f], [f, f]], false, "#a9713c", 3);
  plank(ctx, [[0, 0], [f, f], [f, h], [0, h]], true, "#98622f", 4);
  plank(ctx, [[w, 0], [w, h], [w - f, h], [w - f, f]], true, "#7f4f25", 6);

  // Repisa: una tabla que sale hacia adelante, con su canto.
  const th = h - tray;
  shade(0, tray, 0, tray - 12, 0.45, f, tray - 12, w - f * 2, 12);
  plank(ctx, [[0, tray], [w, tray], [w, tray + th * 0.58], [0, tray + th * 0.58]], false, "#b67c44", 8);
  plank(ctx, [[0, tray + th * 0.58], [w, tray + th * 0.58], [w, h], [0, h]], false, "#8a5628", 9);
  ctx.fillStyle = "rgba(255,226,178,0.6)";
  ctx.fillRect(0, tray + th * 0.58 - 1, w, 2);
  ctx.fillStyle = "rgba(255,226,178,0.28)";
  ctx.fillRect(0, tray, w, 1);
  // Polvo juntado en la repisa.
  const rnd = seeded(61);
  ctx.fillStyle = WHITE;
  for (let i = 0; i < w / 3; i++) {
    ctx.globalAlpha = rnd() * 0.3;
    ctx.fillRect(rnd() * w, tray + 2 + rnd() * th * 0.5, 1 + rnd() * 2, 1);
  }
  ctx.globalAlpha = 1;
  // Las tres tizas, gastadas.
  const s = Math.min(1, w / 900) * 0.4 + 0.6;
  const y = tray + th * 0.36;
  const x0 = f + Math.min(w * 0.06, 90);
  drawChalkStick(ctx, x0, y, 58 * s, 11 * s, 0.03, WHITE, true);
  drawChalkStick(ctx, x0 + 72 * s, y + 2, 40 * s, 11 * s, -0.06, CHALKS[0], true);
  drawChalkStick(ctx, x0 + 126 * s, y, 48 * s, 11 * s, 0.05, CHALKS[1], true);
}

function plank(ctx: Ctx, quad: [number, number][], vertical: boolean, color: string, seed: number): void {
  const rnd = seeded(seed);
  const xs = quad.map((p) => p[0]);
  const ys = quad.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  ctx.save();
  ctx.beginPath();
  quad.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  const long = vertical ? y1 - y0 : x1 - x0;
  const thick = vertical ? x1 - x0 : y1 - y0;
  for (let i = 0; i < thick * 1.6 + long / 26; i++) {
    const a = rnd() * long - 60;
    const len = 60 + rnd() * 320;
    const b = rnd() * thick;
    ctx.strokeStyle = rnd() > 0.4 ? "#4a270c" : "#e0a868";
    ctx.globalAlpha = 0.08 + rnd() * 0.16;
    ctx.lineWidth = 0.5 + rnd() * 1.1;
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(x0 + b, y0 + a);
      ctx.quadraticCurveTo(x0 + b + (rnd() - 0.5) * 4, y0 + a + len / 2, x0 + b, y0 + a + len);
    } else {
      ctx.moveTo(x0 + a, y0 + b);
      ctx.quadraticCurveTo(x0 + a + len / 2, y0 + b + (rnd() - 0.5) * 4, x0 + a + len, y0 + b);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Bisel: claro arriba / a la izquierda, oscuro del otro lado.
  const g = vertical ? ctx.createLinearGradient(x0, 0, x1, 0) : ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, "rgba(255,222,170,0.38)");
  g.addColorStop(0.25, "rgba(255,222,170,0)");
  g.addColorStop(0.75, "rgba(40,18,4,0)");
  g.addColorStop(1, "rgba(40,18,4,0.6)");
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.restore();
}

/** Una tiza acostada; (x, y) es la punta que escribe. */
export function drawChalkStick(
  ctx: Ctx, x: number, y: number, len: number, thick: number, angle: number, color: string, shadow: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (shadow) {
    ctx.fillStyle = "rgba(30,14,4,0.45)";
    ctx.fillRect(2, -thick / 2 + 4, len, thick);
  }
  const g = ctx.createLinearGradient(0, -thick / 2, 0, thick / 2);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.3, color);
  g.addColorStop(1, "#8f8873");
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -thick * 0.16);
  ctx.lineTo(thick * 0.3, -thick / 2);
  ctx.lineTo(len, -thick / 2);
  ctx.lineTo(len, thick / 2);
  ctx.lineTo(thick * 0.4, thick / 2);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = g;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** El borrador de fieltro con lomo de madera, centrado en (0,0) y de `w` de largo. */
export function buildEraser(w: number, dpr: number): HTMLCanvasElement {
  const h = w * 0.46;
  const pad = w * 0.16;
  const { canvas, ctx } = layer(w + pad * 2, h + pad * 2, dpr);
  ctx.translate(pad, pad);
  ctx.save();
  ctx.shadowColor = "rgba(4,12,8,0.6)";
  ctx.shadowBlur = w * 0.09 * dpr;
  ctx.shadowOffsetX = w * 0.03 * dpr;
  ctx.shadowOffsetY = w * 0.06 * dpr;
  ctx.fillStyle = "#3a3f46";
  ctx.beginPath();
  ctx.roundRect(0, h * 0.34, w, h * 0.66, w * 0.04);
  ctx.fill();
  ctx.restore();
  // Fieltro en tiras, con tiza pegada.
  const rnd = seeded(40);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? "#4b525b" : "#2f343b";
    ctx.fillRect((w / 7) * i + 1, h * 0.62, w / 7 - 1, h * 0.36);
  }
  ctx.fillStyle = WHITE;
  for (let i = 0; i < 90; i++) {
    ctx.globalAlpha = 0.15 + rnd() * 0.5;
    ctx.fillRect(rnd() * w, h * (0.76 + rnd() * 0.22), 1 + rnd() * w * 0.03, 1);
  }
  ctx.globalAlpha = 1;
  // Lomo de madera con una cinta roja.
  const wood = ctx.createLinearGradient(0, 0, 0, h * 0.66);
  wood.addColorStop(0, "#f0c285");
  wood.addColorStop(0.25, "#d79b57");
  wood.addColorStop(1, "#9a6229");
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h * 0.66, w * 0.07);
  ctx.fill();
  ctx.strokeStyle = "#6f4215";
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = Math.max(0.6, w * 0.008);
  for (let i = 0; i < 6; i++) {
    const y = h * (0.1 + i * 0.09);
    ctx.beginPath();
    ctx.moveTo(w * 0.04, y);
    ctx.quadraticCurveTo(w * 0.5, y + (rnd() - 0.5) * 6, w * 0.96, y + 1);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#c23a2e";
  ctx.fillRect(w * 0.4, 0, w * 0.2, h * 0.66);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(w * 0.05, h * 0.05, w * 0.9, Math.max(1, h * 0.04));
  return canvas;
}
