import { COBALT, GLAZE, INK, MID, OCHRE, WASH } from "./constants";

/**
 * El dibujo del panel completo: guarda perimetral, medallón con rosa de los vientos y
 * enjutas con flores. Se pinta entero en coordenadas [-1, 1] y después cada ficha se
 * queda con su recorte, así solo cierra cuando están todas en su lugar.
 */

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Hoja pintada en dos aguadas: una mitad llena y la otra lavada. */
function leaf(ctx: Ctx, x: number, y: number, len: number, ang: number, wide: number, dark = COBALT, light = MID): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  for (const side of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.25, side * wide, len * 0.7, side * wide * 0.8, len, 0);
    ctx.quadraticCurveTo(len * 0.5, side * wide * 0.08, 0, 0);
    ctx.fillStyle = side > 0 ? dark : light;
    ctx.fill();
  }
  ctx.restore();
}

function flower(ctx: Ctx, x: number, y: number, r: number, petals: number, turn = 0): void {
  for (let i = 0; i < petals; i++) {
    const a = turn + (i / petals) * TAU;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.46, r * 0.27, a, 0, TAU);
    ctx.fillStyle = i % 2 ? MID : COBALT;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x, y, r * 0.27, 0, TAU);
  ctx.fillStyle = OCHRE;
  ctx.fill();
  ctx.lineWidth = r * 0.09;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function ring(ctx: Ctx, r: number, width: number, color: string): void {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

/** Punta de la rosa: dos mitades, una en sombra, como una pirámide vista de arriba. */
function point(ctx: Ctx, ang: number, r0: number, r1: number, half: number, dark: string, light: string): void {
  ctx.save();
  ctx.rotate(ang);
  for (const side of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r0, side * half);
    ctx.lineTo(r1, 0);
    ctx.closePath();
    ctx.fillStyle = side > 0 ? dark : light;
    ctx.fill();
    ctx.lineWidth = 0.008;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.restore();
}

/** Guarda perimetral: onda con hojas entre dos filetes, y una flor en cada esquina. */
function border(ctx: Ctx, band: number, n: number): void {
  const inner = 1 - band;
  ctx.fillStyle = WASH;
  ctx.beginPath();
  ctx.rect(-1, -1, 2, 2);
  ctx.rect(-inner, -inner, inner * 2, inner * 2);
  ctx.fill("evenodd");

  ctx.lineJoin = "miter";
  ctx.strokeStyle = COBALT;
  ctx.lineWidth = band * 0.2;
  const o = 1 - band * 0.1;
  ctx.strokeRect(-o, -o, o * 2, o * 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = band * 0.1;
  ctx.strokeRect(-inner, -inner, inner * 2, inner * 2);

  const mid = 1 - band * 0.56;
  const from = -1 + band;
  const count = n * 3;
  const step = (2 - band * 2) / count;
  const amp = band * 0.16;
  for (let side = 0; side < 4; side++) {
    ctx.save();
    ctx.rotate((side * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(from, -mid);
    for (let i = 0; i < count; i++) {
      const x = from + i * step;
      const s = i % 2 ? 1 : -1;
      ctx.quadraticCurveTo(x + step / 2, -mid + s * amp * 2, x + step, -mid);
    }
    ctx.lineWidth = band * 0.09;
    ctx.strokeStyle = INK;
    ctx.stroke();
    for (let i = 0; i < count; i++) {
      const s = i % 2 ? 1 : -1;
      const x = from + (i + 0.5) * step;
      leaf(ctx, x - step * 0.3, -mid - s * amp * 0.5, step * 0.62, -s * 0.18, band * 0.17);
    }
    // Esquina: cuadrado blanco con flor (corta la onda de los dos lados).
    ctx.fillStyle = GLAZE;
    ctx.fillRect(-1 + band * 0.2, -1 + band * 0.2, band * 0.76, band * 0.76);
    flower(ctx, -mid, -mid, band * 0.36, 8);
    ctx.restore();
  }
}

/** Enjuta (esquina entre la guarda y el medallón): flor, zarcillos y hojas. */
function spandrel(ctx: Ctx, h: number): void {
  for (let q = 0; q < 4; q++) {
    ctx.save();
    ctx.rotate((q * Math.PI) / 2);
    for (const flip of [1, -1]) {
      ctx.save();
      // Espejo sobre la diagonal: los dos zarcillos salen de la misma flor.
      if (flip < 0) ctx.transform(0, 1, 1, 0, 0, 0);
      ctx.beginPath();
      ctx.moveTo(h * 0.8, h * 0.8);
      ctx.bezierCurveTo(h * 0.7, h * 1.0, h * 0.52, h * 0.88, h * 0.34, h * 0.945);
      ctx.lineWidth = 0.014;
      ctx.lineCap = "round";
      ctx.strokeStyle = INK;
      ctx.stroke();
      leaf(ctx, h * 0.64, h * 0.92, h * 0.15, -2.75, h * 0.045);
      leaf(ctx, h * 0.52, h * 0.895, h * 0.13, 2.75, h * 0.035);
      leaf(ctx, h * 0.72, h * 0.93, h * 0.14, 0.35, h * 0.04);
      ctx.beginPath();
      ctx.arc(h * 0.31, h * 0.945, h * 0.016, 0, TAU);
      ctx.fillStyle = COBALT;
      ctx.fill();
      ctx.restore();
    }
    flower(ctx, h * 0.82, h * 0.82, h * 0.13, 10, 0.3);
    ctx.restore();
  }
}

function medallion(ctx: Ctx, R: number): void {
  // Corona: lavado con perlas y hojas alternadas.
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fillStyle = WASH;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.845, 0, TAU);
  const g = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 0.845);
  g.addColorStop(0, GLAZE);
  g.addColorStop(0.75, GLAZE);
  g.addColorStop(1, "#dbe6f8");
  ctx.fillStyle = g;
  ctx.fill();
  ring(ctx, R, 0.022, COBALT);
  ring(ctx, R * 0.965, 0.007, INK);
  ring(ctx, R * 0.845, 0.012, INK);
  const beads = 40;
  for (let i = 0; i < beads; i++) {
    const a = (i / beads) * TAU;
    const x = Math.cos(a) * R * 0.905;
    const y = Math.sin(a) * R * 0.905;
    if (i % 2) leaf(ctx, x - Math.cos(a + 1.2) * 0.035, y - Math.sin(a + 1.2) * 0.035, 0.075, a + 1.2, 0.022);
    else {
      ctx.beginPath();
      ctx.arc(x, y, 0.014, 0, TAU);
      ctx.fillStyle = COBALT;
      ctx.fill();
    }
  }

  // Ramitas entre las puntas.
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * TAU;
    const x = Math.cos(a) * R * 0.66;
    const y = Math.sin(a) * R * 0.66;
    leaf(ctx, x, y, R * 0.13, a, R * 0.03, MID, WASH);
    leaf(ctx, x, y, R * 0.1, a + 0.75, R * 0.022, COBALT, MID);
    leaf(ctx, x, y, R * 0.1, a - 0.75, R * 0.022, COBALT, MID);
  }

  // Rosa de los vientos.
  for (let i = 0; i < 8; i++) point(ctx, ((i + 0.5) / 8) * TAU, R * 0.24, R * 0.6, R * 0.07, MID, GLAZE);
  for (let i = 0; i < 4; i++) point(ctx, ((i + 0.5) / 4) * TAU, R * 0.25, R * 0.76, R * 0.095, COBALT, WASH);
  for (let i = 0; i < 4; i++) point(ctx, (i / 4) * TAU, R * 0.26, R * 0.835, R * 0.11, INK, MID);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.21, 0, TAU);
  ctx.fillStyle = GLAZE;
  ctx.fill();
  ring(ctx, R * 0.21, 0.014, INK);
  flower(ctx, 0, 0, R * 0.19, 12);
}

/** Pinta el panel de `n` x `n` en un canvas cuadrado de `px` píxeles. */
export function paintPanel(n: number, px: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = GLAZE;
  ctx.fillRect(0, 0, px, px);
  ctx.translate(px / 2, px / 2);
  ctx.scale(px / 2, px / 2);
  // La guarda ocupa siempre la misma fracción de ficha: nunca llega al número.
  const band = (2 / n) * 0.2;
  const h = 1 - band * 1.15;
  border(ctx, band, n);
  spandrel(ctx, h);
  medallion(ctx, h * 0.97);
  return canvas;
}
