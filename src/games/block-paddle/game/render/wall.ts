import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants";
import type { Layout } from "./layout";

/**
 * La nave de piedra: un solo dibujo del tamano de la pantalla, hecho al arrancar y en
 * cada resize. Es oscuro a proposito: el shader le suma la luz de la pelota encima.
 */
export function paintWall(canvas: HTMLCanvasElement, l: Layout, scale: number): void {
  canvas.width = Math.max(2, Math.round(l.w * scale));
  canvas.height = Math.max(2, Math.round(l.h * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const aw = VIEW_WIDTH * l.s;
  const ah = VIEW_HEIGHT * l.s;
  const x0 = l.ox;
  const x1 = l.ox + aw;
  const y0 = l.oy;
  const y1 = l.oy + ah;

  masonry(ctx, 0, 0, l.w, l.h, 46 * Math.max(0.8, l.s), "#35323f", "#201e29");

  if (l.wide) {
    const bay = Math.min(330 * l.s, Math.max(170 * l.s, x0 - 40 * l.s));
    const col = 46 * l.s;
    for (const side of [-1, 1]) {
      let edge = side < 0 ? x0 : x1;
      for (let i = 0; i < 6 && edge > -bay && edge < l.w + bay; i++) {
        const a = edge + side * col;
        const b = a + side * bay;
        paintBay(ctx, Math.min(a, b), Math.max(a, b), l.h, i);
        column(ctx, edge + (side * col) / 2, col, 0, l.h, l.h * 0.17);
        edge = b;
      }
    }
  } else {
    tympanum(ctx, l, y0);
    floor(ctx, l.w, l.h, y1);
  }

  // Vano central: muro liso y mas hondo, con sombra en los cantos.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, aw, ah);
  ctx.clip();
  masonry(ctx, x0, y0, aw, ah, 66 * l.s, "#353240", "#17151e", 0.42);
  shade(ctx, x0, y0, x0 + 34 * l.s, y0, "rgba(6,5,10,0.75)", x0, y0, aw, ah);
  shade(ctx, x1, y0, x1 - 34 * l.s, y0, "rgba(6,5,10,0.75)", x0, y0, aw, ah);
  shade(ctx, x0, y0, x0, y0 + 30 * l.s, "rgba(6,5,10,0.8)", x0, y0, aw, ah);
  // Abajo de la barra: oscuridad.
  shade(ctx, x0, y1, x0, y1 - 150 * l.s, "rgba(4,3,8,0.96)", x0, y0, aw, ah);
  ctx.restore();

  frame(ctx, l, x0, y0, aw, ah);
}

function shade(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, c: string, x: number, y: number, w: number, h: number): void {
  const g = ctx.createLinearGradient(ax, ay, bx, by);
  g.addColorStop(0, c);
  g.addColorStop(1, c.replace(/[\d.]+\)$/, "0)"));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

/** Numero fijo por lugar: la piedra no cambia entre un resize y otro. */
const rnd = (a: number, b: number): number => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function masonry(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, size: number, top: string, bottom: string, relief = 1): void {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.globalAlpha = relief;
  const bh = size * 0.56;
  for (let r = 0; r * bh < h; r++) {
    let cx = x - rnd(r, 3) * size;
    for (let c = 0; cx < x + w; c++) {
      const bw = size * (0.85 + rnd(r, c + 9) * 0.7);
      const v = rnd(r * 3 + 1, c * 7 + 2);
      ctx.fillStyle = v > 0.5 ? `rgba(255,245,235,${(v - 0.5) * 0.075})` : `rgba(0,0,0,${(0.5 - v) * 0.2})`;
      ctx.fillRect(cx, y + r * bh, bw, bh);
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(cx, y + r * bh, 1.2, bh);
      ctx.fillStyle = "rgba(255,245,235,0.05)";
      ctx.fillRect(cx + 1.2, y + r * bh + 1.2, bw - 1.2, 1);
      cx += bw;
    }
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.fillRect(x, y + r * bh, w, 1.2);
  }
  ctx.restore();
}

/** Columna en haz: un fuste ancho entre dos finos, con capitel y basa. */
function column(ctx: CanvasRenderingContext2D, cx: number, w: number, y0: number, y1: number, capital: number): void {
  const shaft = (x: number, sw: number, k: number): void => {
    const g = ctx.createLinearGradient(x - sw / 2, 0, x + sw / 2, 0);
    const tone = (v: number): string => `rgb(${Math.round(v * k)},${Math.round(v * k * 0.95)},${Math.round(v * k * 1.12)})`;
    g.addColorStop(0, tone(20));
    g.addColorStop(0.32, tone(84));
    g.addColorStop(0.5, tone(66));
    g.addColorStop(1, tone(15));
    ctx.fillStyle = g;
    ctx.fillRect(x - sw / 2, y0, sw, y1 - y0);
  };
  ctx.fillStyle = "#121018";
  ctx.fillRect(cx - w / 2, y0, w, y1 - y0);
  shaft(cx - w * 0.34, w * 0.26, 0.8);
  shaft(cx + w * 0.34, w * 0.26, 0.8);
  shaft(cx, w * 0.46, 1);
  for (let y = capital + w * 3; y < y1; y += w * 3.4) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(cx - w * 0.23, y, w * 0.46, 1.4);
  }
  // Capitel: molduras que se abren y una hilera de hojas.
  const bands: [number, number, number][] = [[0, 0.16, 1.3], [0.16, 0.1, 1.16], [0.26, 0.5, 1.08], [0.76, 0.1, 1.14]];
  for (const [dy, bh, bw] of bands) {
    const g = ctx.createLinearGradient(cx - (w * bw) / 2, 0, cx + (w * bw) / 2, 0);
    g.addColorStop(0, "#25222d");
    g.addColorStop(0.35, "#6b6574");
    g.addColorStop(1, "#1b1922");
    ctx.fillStyle = g;
    ctx.fillRect(cx - (w * bw) / 2, capital + dy * w, w * bw, bh * w);
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(cx - (w * bw) / 2, capital + (dy + bh) * w - 1.2, w * bw, 1.2);
  }
  ctx.fillStyle = "rgba(10,8,14,0.5)";
  for (let i = 0; i < 5; i++) {
    const x = cx - w * 0.54 + ((i + 0.5) * w * 1.08) / 5;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.09, capital + w * 0.76);
    ctx.quadraticCurveTo(x - w * 0.1, capital + w * 0.4, x, capital + w * 0.3);
    ctx.quadraticCurveTo(x + w * 0.1, capital + w * 0.4, x + w * 0.09, capital + w * 0.76);
    ctx.fill();
  }
}

/** Arco apuntado: dos curvas que se cierran arriba. */
function ogive(ctx: CanvasRenderingContext2D, xa: number, xb: number, top: number, spring: number, bottom: number): void {
  const m = (xa + xb) / 2;
  const h = spring - top;
  ctx.beginPath();
  ctx.moveTo(xa, bottom);
  ctx.lineTo(xa, spring);
  ctx.bezierCurveTo(xa, spring - h * 0.55, m - (xb - xa) * 0.2, top + h * 0.16, m, top);
  ctx.bezierCurveTo(m + (xb - xa) * 0.2, top + h * 0.16, xb, spring - h * 0.55, xb, spring);
  ctx.lineTo(xb, bottom);
  ctx.closePath();
}

const DIM_GLASS = ["#2347ad", "#a31f35", "#b47a1c", "#27418f", "#157055", "#5b3aa0", "#8796b4"];

/** Pano de vidrio lejano y apagado, recortado al camino actual. */
function dimGlass(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, size: number, seed: number, glow: number): void {
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#0b0a10";
  ctx.fillRect(x, y, w, h);
  const cols = Math.max(2, Math.round(w / size));
  const cw = w / cols;
  const rows = Math.ceil(h / (size * 1.15));
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = Math.min(c, cols - 1 - c);
      const v = rnd(r * 2 + seed, a * 5 + seed * 3);
      const px = x + c * cw;
      const py = y + r * size * 1.15;
      ctx.globalAlpha = glow * (0.45 + rnd(r + 7, a + seed) * 0.55);
      ctx.fillStyle = DIM_GLASS[Math.floor(v * DIM_GLASS.length)];
      ctx.fillRect(px + 0.8, py + 0.8, cw - 1.6, size * 1.15 - 1.6);
      ctx.fillStyle = DIM_GLASS[Math.floor(rnd(r + 3, a + 11 + seed) * DIM_GLASS.length)];
      // Rombo al medio de cada pano.
      ctx.beginPath();
      ctx.moveTo(px + cw / 2, py + 2);
      ctx.lineTo(px + cw - 2, py + size * 0.57);
      ctx.lineTo(px + cw / 2, py + size * 1.12);
      ctx.lineTo(px + 2, py + size * 0.57);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#0b0a10";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(255,240,210,0.13)");
  g.addColorStop(1, "rgba(5,4,10,0.55)");
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function moulding(ctx: CanvasRenderingContext2D, width: number): void {
  ctx.strokeStyle = "#0e0c13";
  ctx.lineWidth = width * 1.9;
  ctx.stroke();
  ctx.strokeStyle = "#4f4a59";
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.strokeStyle = "#75707f";
  ctx.lineWidth = width * 0.22;
  ctx.stroke();
}

/** Un tramo del muro lateral: arco ciego con dos lancetas y un oculo; abajo queda liso para el HUD. */
function paintBay(ctx: CanvasRenderingContext2D, xa: number, xb: number, h: number, i: number): void {
  const w = xb - xa;
  const pad = w * 0.05;
  const top = h * 0.045;
  const spring = h * 0.2;
  const sill = h * 0.555;
  ogive(ctx, xa + pad, xb - pad, top, spring, h * 1.1);
  ctx.save();
  ctx.clip();
  masonry(ctx, xa, 0, w, h, w * 0.17, "#26242f", "#1b1923");
  shade(ctx, xa + pad, 0, xa + pad + w * 0.12, 0, "rgba(0,0,0,0.6)", xa, 0, w, h);
  shade(ctx, xb - pad, 0, xb - pad - w * 0.12, 0, "rgba(0,0,0,0.6)", xa, 0, w, h);
  ctx.restore();
  ogive(ctx, xa + pad, xb - pad, top, spring, h * 1.1);
  moulding(ctx, w * 0.026);

  const m = (xa + xb) / 2;
  const lw = w * 0.31;
  const size = w * 0.078;
  // Resplandor de las ventanas sobre la piedra.
  const g = ctx.createRadialGradient(m, h * 0.36, 0, m, h * 0.36, w * 0.62);
  g.addColorStop(0, "rgba(120,110,170,0.2)");
  g.addColorStop(1, "rgba(120,110,170,0)");
  ctx.fillStyle = g;
  ctx.fillRect(xa + pad, top, w - pad * 2, h * 0.7);
  for (const s of [-1, 1]) {
    const cx = m + s * w * 0.19;
    ogive(ctx, cx - lw / 2, cx + lw / 2, h * 0.235, h * 0.31, sill);
    dimGlass(ctx, cx - lw / 2, h * 0.235, lw, sill - h * 0.235, size, 3 + i * 5, 0.75);
    ogive(ctx, cx - lw / 2, cx + lw / 2, h * 0.235, h * 0.31, sill);
    moulding(ctx, w * 0.017);
  }
  rose(ctx, m, h * 0.178, w * 0.115, 10, 5 + i, 0.6);
  // Alfeizar y cornisa.
  for (const [y, t, c] of [[sill, 0.012, "#5d5867"], [sill + h * 0.012, 0.008, "#2c2933"], [sill + h * 0.02, 0.006, "#454150"]] as const) {
    ctx.fillStyle = c;
    ctx.fillRect(xa + pad * 1.3, y, w - pad * 2.6, h * t);
  }
  shade(ctx, 0, sill + h * 0.026, 0, sill + h * 0.06, "rgba(0,0,0,0.5)", xa + pad * 1.3, sill + h * 0.026, w - pad * 2.6, h * 0.035);
}

/** Roseton de petalos. */
function rose(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, petals: number, seed: number, glow: number): void {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#0b0a10";
  ctx.fill();
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    for (const [d, pr, off] of [[0.63, 0.26, 0], [0.33, 0.12, 0.5]] as const) {
      const t = a + (off * Math.PI * 2) / petals;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(t) * r * d, cy + Math.sin(t) * r * d, r * pr * 1.15, (r * pr * 8) / petals, t, 0, Math.PI * 2);
      ctx.globalAlpha = glow;
      ctx.fillStyle = DIM_GLASS[off ? 2 : ((i + seed) % 2) * 3 + ((i + seed) % 2 ? 0 : 1)];
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.17, 0, Math.PI * 2);
  ctx.globalAlpha = glow;
  ctx.fillStyle = "#b98a3a";
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  moulding(ctx, r * 0.13);
}

/** Celular: el timpano arriba de la cancha, con arcos que nacen de las columnas. */
function tympanum(ctx: CanvasRenderingContext2D, l: Layout, y0: number): void {
  const m = l.w / 2;
  const half = (VIEW_WIDTH * l.s) / 2 + 6;
  ogive(ctx, m - half, m + half, -y0 * 0.25, y0 * 0.95, y0 + 20);
  ctx.save();
  ctx.clip();
  masonry(ctx, 0, 0, l.w, y0 + 20, 34, "#201e29", "#292631");
  ctx.restore();
  rose(ctx, m, y0 * 0.42, y0 * 0.36, 12, 4, 0.34);
  ogive(ctx, m - half, m + half, -y0 * 0.25, y0 * 0.95, y0 + 20);
  moulding(ctx, 5);
  // Pantallas casi cuadradas: el muro sigue a los costados.
  for (let x = m - half - 30; x > -40; x -= 120) column(ctx, x, 30, 0, l.h, y0 * 0.8);
  for (let x = m + half + 30; x < l.w + 40; x += 120) column(ctx, x, 30, 0, l.h, y0 * 0.8);
}

/** Celular: piso de baldosas en perspectiva debajo de la cancha. Ahi va el dedo. */
function floor(ctx: CanvasRenderingContext2D, w: number, h: number, y: number): void {
  const d = h - y;
  if (d < 14) return;
  ctx.fillStyle = "#131119";
  ctx.fillRect(0, y, w, d);
  const m = w / 2;
  const rows = 7;
  const yAt = (r: number): number => y + 9 + (d - 9) * (r / rows) ** 1.7;
  for (let r = 0; r < rows; r++) {
    const ya = yAt(r);
    const yb = yAt(r + 1);
    const ka = 0.42 + (ya - y) / d;
    const kb = 0.42 + (yb - y) / d;
    for (let c = -9; c < 9; c++) {
      if ((c + r) % 2 === 0) continue;
      const t = 62;
      ctx.beginPath();
      ctx.moveTo(m + c * t * ka, ya);
      ctx.lineTo(m + (c + 1) * t * ka, ya);
      ctx.lineTo(m + (c + 1) * t * kb, yb);
      ctx.lineTo(m + c * t * kb, yb);
      ctx.closePath();
      ctx.fillStyle = `rgba(150,140,165,${0.2 - r * 0.012})`;
      ctx.fill();
    }
  }
  const g = ctx.createLinearGradient(0, y + 9, 0, y + d * 0.45);
  g.addColorStop(0, "rgba(4,3,8,0.9)");
  g.addColorStop(1, "rgba(4,3,8,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, y, w, d);
  // Escalon.
  ctx.fillStyle = "#4b4654";
  ctx.fillRect(0, y, w, 3);
  ctx.fillStyle = "#26232d";
  ctx.fillRect(0, y + 3, w, 6);
}

/** Marco de la cancha: las paredes donde rebota la pelota tienen que leerse. */
function frame(ctx: CanvasRenderingContext2D, l: Layout, x: number, y: number, w: number, h: number): void {
  const t = Math.max(3, 7 * l.s);
  for (const side of [0, 1]) {
    const px = side ? x + w : x - t;
    const g = ctx.createLinearGradient(px, 0, px + t, 0);
    g.addColorStop(0, side ? "#8a8292" : "#2a2731");
    g.addColorStop(1, side ? "#2a2731" : "#8a8292");
    ctx.fillStyle = g;
    ctx.fillRect(px, y - t, t, h + t);
  }
  if (l.wide) {
    // Dintel con una guarda de arquitos.
    const th = y;
    const g = ctx.createLinearGradient(0, 0, 0, th);
    g.addColorStop(0, "#2c2934");
    g.addColorStop(0.7, "#57515f");
    g.addColorStop(1, "#2a2731");
    ctx.fillStyle = g;
    ctx.fillRect(x - t, 0, w + t * 2, th);
    ctx.fillStyle = "rgba(8,6,12,0.55)";
    const n = 27;
    const a = w / n;
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * a + a * 0.14, th * 0.8);
      ctx.quadraticCurveTo(x + i * a + a * 0.16, th * 0.3, x + (i + 0.5) * a, th * 0.16);
      ctx.quadraticCurveTo(x + (i + 1) * a - a * 0.16, th * 0.3, x + (i + 1) * a - a * 0.14, th * 0.8);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#8a8292";
  ctx.fillRect(x - t, y - t * 0.45, w + t * 2, t * 0.45);
}
