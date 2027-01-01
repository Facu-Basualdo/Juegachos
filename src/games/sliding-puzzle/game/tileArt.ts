import { paintText } from "./brush";
import { COBALT, GLAZE, INK, OCHRE } from "./constants";

/** Capas de una ficha: el recorte del panel, la reserva con el número y la ramita. */

const TAU = Math.PI * 2;

function layer(px: number, className: string): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = c.height = px;
  c.className = className;
  return [c, c.getContext("2d")!];
}

/** Recorte del dibujo con el desgaste del esmalte: cada placa salió distinta del horno. */
export function artLayer(panel: HTMLCanvasElement, n: number, row: number, col: number, px: number): HTMLCanvasElement {
  const [c, ctx] = layer(px, "tile-art");
  const s = panel.width / n;
  ctx.drawImage(panel, col * s, row * s, s, s, 0, 0, px, px);

  const seed = Math.sin((row * 5 + col + 1) * 91.7) * 43758.5;
  const k = seed - Math.floor(seed);
  const tone = ctx.createRadialGradient(px * (0.25 + k * 0.5), px * 0.3, 0, px * 0.5, px * 0.5, px * 0.85);
  tone.addColorStop(0, "rgba(255,255,255,0.10)");
  tone.addColorStop(1, `rgba(${k > 0.5 ? "120,140,190" : "190,165,120"},0.13)`);
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, px, px);

  // Craquelado apenas visible.
  ctx.strokeStyle = "rgba(60,70,110,0.10)";
  ctx.lineWidth = Math.max(0.5, px / 420);
  for (let i = 0; i < 4; i++) {
    let x = px * ((k * 7.3 + i * 0.37) % 1);
    let y = px * ((k * 3.1 + i * 0.61) % 1);
    let a = (k * 11 + i * 1.9) % TAU;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 6; j++) {
      a += Math.sin(k * 40 + i * 5 + j * 2.3) * 0.9;
      x += Math.cos(a) * px * 0.1;
      y += Math.sin(a) * px * 0.1;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return c;
}

/** Reserva de esmalte blanco con el número pintado. */
export function numberLayer(value: number, px: number): HTMLCanvasElement {
  const [c, ctx] = layer(px, "tile-number");
  const m = px / 2;
  const r = px * 0.3;
  const fade = ctx.createRadialGradient(m, m, r * 0.92, m, m, r * 1.16);
  fade.addColorStop(0, GLAZE);
  fade.addColorStop(1, "rgba(249,247,240,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, px, px);
  ctx.beginPath();
  ctx.arc(m, m, r, 0, TAU);
  ctx.fillStyle = GLAZE;
  ctx.fill();
  // Filete a pulso: el ancho respira, no es un compás.
  for (let i = 0; i < 48; i++) {
    const a0 = (i / 48) * TAU;
    ctx.beginPath();
    ctx.arc(m, m, r * (1 + Math.sin(a0 * 3 + value) * 0.008), a0, a0 + TAU / 46);
    ctx.lineWidth = px * (0.011 + 0.006 * Math.sin(a0 * 2 + value));
    ctx.strokeStyle = COBALT;
    ctx.stroke();
  }
  const text = String(value);
  paintText(ctx, text, m, m - px * 0.012, px * (text.length > 1 ? 0.33 : 0.38), { weight: text.length > 1 ? 0.1 : 0.098 });
  return c;
}

/** Ramita que aparece bajo el número cuando la ficha quedó en su lugar. */
export function sprigLayer(px: number): HTMLCanvasElement {
  const [c, ctx] = layer(px, "tile-sprig");
  const m = px / 2;
  const r = px * 0.3;
  // Base blanca para que se despegue del ornamento.
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(m, m, r, 0.1, Math.PI - 0.1);
  ctx.lineWidth = px * 0.1;
  ctx.strokeStyle = GLAZE;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(m, m, r, 0.06, Math.PI - 0.06);
  ctx.lineWidth = px * 0.016;
  ctx.strokeStyle = INK;
  ctx.stroke();
  for (const side of [1, -1]) {
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 - side * (0.28 + i * 0.27);
      for (const out of [1, -1]) {
        ctx.save();
        ctx.translate(m + Math.cos(a) * r, m + Math.sin(a) * r);
        ctx.rotate(a - side * (Math.PI / 2 - out * 0.62));
        ctx.beginPath();
        ctx.ellipse(px * 0.034, 0, px * 0.036, px * 0.0145, 0, 0, TAU);
        ctx.fillStyle = out > 0 ? INK : COBALT;
        ctx.fill();
        ctx.restore();
      }
    }
  }
  ctx.beginPath();
  ctx.arc(m, m + r, px * 0.03, 0, TAU);
  ctx.fillStyle = OCHRE;
  ctx.fill();
  ctx.lineWidth = px * 0.01;
  ctx.strokeStyle = INK;
  ctx.stroke();
  return c;
}

/** Placa suelta con una letra, para el título de la pantalla de inicio. */
export function letterTile(letter: string, px: number, index: number): HTMLCanvasElement {
  const [c, ctx] = layer(px, "title-tile");
  ctx.fillStyle = GLAZE;
  ctx.fillRect(0, 0, px, px);
  ctx.strokeStyle = COBALT;
  ctx.lineWidth = px * 0.035;
  ctx.strokeRect(px * 0.07, px * 0.07, px * 0.86, px * 0.86);
  ctx.strokeStyle = INK;
  ctx.lineWidth = px * 0.012;
  ctx.strokeRect(px * 0.115, px * 0.115, px * 0.77, px * 0.77);
  for (let q = 0; q < 4; q++) {
    ctx.save();
    ctx.translate(px / 2, px / 2);
    ctx.rotate((q * Math.PI) / 2);
    ctx.translate(-px / 2, -px / 2);
    ctx.beginPath();
    ctx.moveTo(px * 0.05, px * 0.05);
    ctx.lineTo(px * 0.27, px * 0.05);
    ctx.quadraticCurveTo(px * 0.22, px * 0.22, px * 0.05, px * 0.27);
    ctx.closePath();
    ctx.fillStyle = (index + q) % 2 ? COBALT : INK;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px * 0.115, px * 0.115, px * 0.03, 0, TAU);
    ctx.fillStyle = OCHRE;
    ctx.fill();
    ctx.restore();
  }
  paintText(ctx, letter, px / 2, px / 2, px * 0.52, { weight: 0.11 });
  return c;
}
