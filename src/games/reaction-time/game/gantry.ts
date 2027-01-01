import { LENS_PITCH, type Layout } from "./layout";
import { line, poly } from "./track";

type Ctx = CanvasRenderingContext2D;

/** Dibujos de la matriz de leds de abajo, en 9 x 9. La forma dice el estado sin el color. */
const ARROW = ["....#....", "...###...", "..#####..", ".#######.", "###.#.###", "....#....", "....#....", "....#....", "....#...."];
const CROSS = ["#.......#", "##.....##", ".##...##.", "..##.##..", "...###...", "..##.##..", ".##...##.", "##.....##", "#.......#"];

interface Lamp { x: number; y: number; r: number }

function lenses(l: Layout, lane: number): Lamp[] {
  const r = l.podW * 0.35;
  return Array.from({ length: l.rounds }, (_, i) => ({ x: lane, y: l.podY + l.podW * (0.5 + i * LENS_PITCH), r }));
}

function matrix(l: Layout, lane: number): { x: number; y: number; s: number } {
  const s = l.podW * 0.78;
  return { x: lane - s / 2, y: l.podY + l.podH - l.podW * 0.13 - s, s };
}

/** El portico con todo apagado. */
export function drawGantry(ctx: Ctx, l: Layout): void {
  truss(ctx, l);
  for (const lane of l.lanes) pod(ctx, l, lane);
  signStand(ctx, l);
}

function truss(ctx: Ctx, l: Layout): void {
  const { beam } = l;
  const top = beam.y + beam.h * 0.06, bottom = beam.y + beam.h * 0.94;
  const legX = [beam.x - 46, beam.x + beam.w + 46];
  const from = l.narrow || legX[0] < 20 ? -20 : legX[0] - 30;
  const to = l.narrow || legX[0] < 20 ? l.w + 20 : legX[1] + 30;
  const foot = l.horizon + (l.h - l.horizon) * 0.3;

  if (from > 0) for (const x of legX) leg(ctx, x, top, foot);

  ctx.lineCap = "round";
  const step = (bottom - top) * 1.05;
  for (const [w, color, dx] of [[7, "#7f8885", 0], [4, "#d5d8d1", 1]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w * 0.75;
    let up = true;
    for (let x = from; x < to; x += step) {
      line(ctx, x + dx, up ? bottom : top, Math.min(x + step, to) + dx, up ? top : bottom);
      up = !up;
    }
  }
  for (const y of [top, bottom]) tube(ctx, from, y, to, y, 9);
}

/** Cano horizontal o vertical con luz de arriba a la derecha. */
function tube(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, d: number): void {
  const vertical = x1 === x2;
  const g = vertical ? ctx.createLinearGradient(x1 - d / 2, 0, x1 + d / 2, 0) : ctx.createLinearGradient(0, y1 + d / 2, 0, y1 - d / 2);
  g.addColorStop(0, "#6f7977");
  g.addColorStop(0.55, "#c3c8c1");
  g.addColorStop(0.8, "#f0f0e7");
  g.addColorStop(1, "#b5bbb5");
  ctx.fillStyle = g;
  if (vertical) ctx.fillRect(x1 - d / 2, y1, d, y2 - y1);
  else ctx.fillRect(x1, y1 - d / 2, x2 - x1, d);
}

function leg(ctx: Ctx, x: number, top: number, foot: number): void {
  const half = 17;
  ctx.save();
  ctx.filter = "blur(7px)";
  ctx.fillStyle = "rgba(20,24,25,0.5)";
  ctx.beginPath();
  ctx.ellipse(x - 14, foot + 7, 62, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#aab1ac";
  ctx.lineWidth = 3.5;
  let up = true;
  for (let y = top; y < foot - 8; y += 34) {
    line(ctx, x + (up ? -half : half), y, x + (up ? half : -half), Math.min(y + 34, foot));
    up = !up;
  }
  for (const s of [-half, half]) tube(ctx, x + s, top - 8, x + s, foot, 8);
  // Zapata de hormigon.
  ctx.fillStyle = "#8d9694";
  ctx.fillRect(x - 40, foot - 4, 80, 20);
  ctx.fillStyle = "#c4c8c0";
  ctx.fillRect(x - 40, foot - 8, 80, 5);
}

function pod(ctx: Ctx, l: Layout, lane: number): void {
  const { podW: W, podY: Y, podH: PH, beam } = l, x = lane - W / 2, rad = W * 0.13;
  // Colgantes.
  for (const s of [-0.24, 0.24]) tube(ctx, lane + W * s, beam.y + beam.h * 0.9, lane + W * s, Y + 4, Math.max(4, W * 0.07));

  ctx.save();
  ctx.shadowColor = "rgba(30,38,38,0.42)";
  ctx.shadowBlur = W * 0.16;
  ctx.shadowOffsetX = -W * 0.05;
  ctx.shadowOffsetY = W * 0.09;
  ctx.fillStyle = "#1b1f21";
  ctx.beginPath();
  ctx.roundRect(x, Y, W, PH, rad);
  ctx.fill();
  ctx.restore();

  const body = ctx.createLinearGradient(x, 0, x + W, 0);
  body.addColorStop(0, "#15181a");
  body.addColorStop(0.7, "#262b2d");
  body.addColorStop(0.95, "#4c5457");
  body.addColorStop(1, "#33393b");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(x, Y, W, PH, rad);
  ctx.fill();
  ctx.strokeStyle = "rgba(232,236,228,0.35)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + rad, Y + 0.8);
  ctx.lineTo(x + W - rad, Y + 0.8);
  ctx.arcTo(x + W - 0.8, Y + 0.8, x + W - 0.8, Y + rad, rad);
  ctx.lineTo(x + W - 0.8, Y + PH - rad);
  ctx.stroke();

  for (const lamp of lenses(l, lane)) {
    disc(ctx, lamp.x, lamp.y, lamp.r * 1.1, "#0c0e0f");
    const g = ctx.createRadialGradient(lamp.x + lamp.r * 0.35, lamp.y - lamp.r * 0.4, 0, lamp.x, lamp.y, lamp.r);
    g.addColorStop(0, "#5b2a25");
    g.addColorStop(0.5, "#35191a");
    g.addColorStop(1, "#1a0f10");
    disc(ctx, lamp.x, lamp.y, lamp.r, g);
    lensGrid(ctx, lamp, "rgba(0,0,0,0.3)");
    hood(ctx, lamp);
  }
  const m = matrix(l, lane);
  ctx.fillStyle = "#0b0d0e";
  ctx.beginPath();
  ctx.roundRect(m.x, m.y, m.s, m.s, m.s * 0.07);
  ctx.fill();
  leds(ctx, m, null, "#2a3133", "#2a3133");
}

function disc(ctx: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Visera: media canaleta sobre la lente, con canto iluminado. */
function hood(ctx: Ctx, { x, y, r }: Lamp): void {
  ctx.lineCap = "round";
  ctx.strokeStyle = "#0e1112";
  ctx.lineWidth = r * 0.26;
  ctx.beginPath();
  ctx.arc(x, y + r * 0.03, r * 1.08, Math.PI * 1.06, Math.PI * 1.94);
  ctx.stroke();
  ctx.strokeStyle = "rgba(226,231,223,0.5)";
  ctx.lineWidth = Math.max(1, r * 0.045);
  ctx.beginPath();
  ctx.arc(x, y + r * 0.02, r * 1.2, Math.PI * 1.25, Math.PI * 1.9);
  ctx.stroke();
}

/** Trama de la lente (celdas del vidrio). */
function lensGrid(ctx: Ctx, { x, y, r }: Lamp, color: string): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.6, r * 0.035);
  for (let i = -5; i <= 5; i++) {
    const d = (i / 5) * r * 1.5;
    line(ctx, x + d - r, y - r, x + d + r, y + r);
    line(ctx, x + d + r, y - r, x + d - r, y + r);
  }
  ctx.restore();
}

function leds(ctx: Ctx, m: { x: number; y: number; s: number }, art: string[] | null, on: string, off: string): void {
  const n = 9, step = m.s / (n + 0.8), r = step * 0.4;
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const lit = art !== null && art[row][col] === "#";
      if (art !== null && !lit) continue;
      disc(ctx, m.x + step * (col + 0.9), m.y + step * (row + 0.9), lit ? r * 1.2 : r, lit ? on : off);
    }
  }
}

/** Caballete del cartel: patas, pie y sombra de contacto sobre la pista. */
function signStand(ctx: Ctx, l: Layout): void {
  const { sign } = l, foot = Math.min(l.h - 10, sign.y + sign.h + Math.max(18, l.h * 0.045));
  ctx.save();
  ctx.filter = "blur(9px)";
  ctx.fillStyle = "rgba(14,17,18,0.62)";
  ctx.beginPath();
  ctx.ellipse(l.w / 2 - 10, foot, sign.w * 0.52, Math.max(7, sign.h * 0.09), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  for (const s of [0.16, 0.84]) {
    const x = sign.x + sign.w * s;
    tube(ctx, x, sign.y + sign.h - 6, x, foot, 11);
    ctx.fillStyle = "#33393b";
    poly(ctx, [[x - 26, foot + 5], [x + 26, foot + 5], [x + 18, foot - 4], [x - 18, foot - 4]]);
  }
}

// ── Capas de luz ─────────────────────────────────────────────────────────────

/** Resplandor en el aire alrededor de una lampara. */
function glow(ctx: Ctx, x: number, y: number, r: number, rgb: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.3, `rgba(${rgb},${a * 0.42})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** La luz derramada en la pista debajo de cada semaforo. */
function spill(ctx: Ctx, l: Layout, rgb: string, a: number): void {
  const H = l.horizon, D = l.h - H;
  for (const lane of l.lanes) {
    const x = l.w / 2 + (lane - l.w / 2) * 1.12;
    const g = ctx.createLinearGradient(0, H, 0, H + D * 0.85);
    g.addColorStop(0, `rgba(${rgb},0)`);
    g.addColorStop(0.25, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.save();
    ctx.filter = `blur(${Math.round(l.podW * 0.14)}px)`;
    ctx.fillStyle = g;
    poly(ctx, [[lane - l.podW * 0.24, H], [lane + l.podW * 0.24, H], [x + l.podW * 0.4, l.h], [x - l.podW * 0.4, l.h]]);
    ctx.restore();
  }
}

function litLens(ctx: Ctx, lamp: Lamp, stops: readonly [string, string, string]): void {
  const { x, y, r } = lamp;
  const g = ctx.createRadialGradient(x, y - r * 0.1, 0, x, y, r);
  g.addColorStop(0, stops[0]);
  g.addColorStop(0.45, stops[1]);
  g.addColorStop(1, stops[2]);
  disc(ctx, x, y, r, g);
  lensGrid(ctx, lamp, "rgba(70,0,0,0.16)");
  hood(ctx, lamp);
}

/** Esperar: todas las lentes redondas prendidas. */
export function drawWait(ctx: Ctx, l: Layout): void {
  const mid = l.podY + l.podH * 0.4;
  glow(ctx, l.w / 2, mid, Math.max(l.w, l.h) * 0.62, "196,52,34", 0.34);
  spill(ctx, l, "226,58,36", 0.3);
  for (const lane of l.lanes) for (const lamp of lenses(l, lane)) glow(ctx, lamp.x, lamp.y, lamp.r * 2.1, "255,66,38", 0.55);
  for (const lane of l.lanes) for (const lamp of lenses(l, lane)) litLens(ctx, lamp, ["#fff1dc", "#ff5a3c", "#d61f0e"]);
}

/** Largar: la niebla entera se vuelve verde y las matrices muestran flechas. */
export function drawGo(ctx: Ctx, l: Layout): void {
  const air = ctx.createLinearGradient(0, 0, 0, l.h);
  air.addColorStop(0, "rgba(10,190,84,0.82)");
  air.addColorStop(0.5, "rgba(40,232,120,0.74)");
  air.addColorStop(1, "rgba(6,150,66,0.84)");
  ctx.fillStyle = air;
  ctx.fillRect(0, 0, l.w, l.h);
  glow(ctx, l.w / 2, l.podY + l.podH * 0.8, Math.max(l.w, l.h) * 0.6, "206,255,214", 0.75);
  spill(ctx, l, "214,255,220", 0.6);
  for (const lane of l.lanes) pod(ctx, l, lane);
  for (const lane of l.lanes) {
    const m = matrix(l, lane);
    glow(ctx, lane, m.y + m.s / 2, l.podW * 0.95, "90,255,150", 0.9);
    ctx.fillStyle = "#06351b";
    ctx.beginPath();
    ctx.roundRect(m.x, m.y, m.s, m.s, m.s * 0.07);
    ctx.fill();
    leds(ctx, m, ARROW, "#e9ffe9", "");
  }
}

/** Salida en falso: cruces abajo y lentes alternadas arriba. */
export function drawFoul(ctx: Ctx, l: Layout): void {
  ctx.fillStyle = "rgba(228,170,24,0.34)";
  ctx.fillRect(0, 0, l.w, l.h);
  spill(ctx, l, "255,196,40", 0.34);
  for (const lane of l.lanes) pod(ctx, l, lane);
  l.lanes.forEach((lane, i) => {
    lenses(l, lane).forEach((lamp, k) => {
      if ((i + k) % 2) return;
      glow(ctx, lamp.x, lamp.y, lamp.r * 2.1, "255,200,40", 0.6);
      litLens(ctx, lamp, ["#fffbe0", "#ffd028", "#d88d06"]);
    });
    const m = matrix(l, lane);
    glow(ctx, lane, m.y + m.s / 2, l.podW * 0.8, "255,70,40", 0.5);
    leds(ctx, m, CROSS, "#ff5a3c", "");
  });
}
