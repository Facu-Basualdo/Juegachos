import { layer, type Ctx } from "./paint";
import type { Player } from "./logic";

/** La ficha de plastico: color, canto estriado y su marca moldeada (estrella / aro). */
interface Plastic {
  light: string;
  base: string;
  dark: string;
  edge: string;
  mark: string;
}

const PLASTIC: Record<Player, Plastic> = {
  0: { light: "#ff6a55", base: "#e0301f", dark: "#a9170f", edge: "#7d0f0a", mark: "#ffb3a3" },
  1: { light: "#ffe27a", base: "#f8be1c", dark: "#d08c05", edge: "#8f5d02", mark: "#a86a00" },
};

/** Traza la marca de un jugador centrada en (0,0): estrella llena o aro. */
export function markPath(ctx: Ctx, player: Player, r: number): void {
  ctx.beginPath();
  if (player === 0) {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const k = i % 2 === 0 ? r : r * 0.46;
      ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    }
    ctx.closePath();
  } else {
    ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
    ctx.moveTo(r * 0.48, 0);
    ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2, true);
  }
}

/** Dibuja una ficha de radio `r` centrada en (0,0). `blank` la deja sin marca. */
export function drawDisc(ctx: Ctx, player: Player, r: number, blank = false): void {
  const c = PLASTIC[player];
  const g = ctx.createRadialGradient(-r * 0.4, -r * 0.5, r * 0.1, 0, 0, r * 1.05);
  g.addColorStop(0, c.light);
  g.addColorStop(0.5, c.base);
  g.addColorStop(1, c.dark);

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();

  // Canto estriado, como las fichas de verdad.
  ctx.strokeStyle = c.edge;
  ctx.globalAlpha = 0.38;
  ctx.lineWidth = r * 0.045;
  ctx.beginPath();
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    ctx.moveTo(Math.cos(a) * r * 0.91, Math.sin(a) * r * 0.91);
    ctx.lineTo(Math.cos(a) * r * 0.985, Math.sin(a) * r * 0.985);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Borde levantado: claro hacia la luz, oscuro del otro lado, y al reves adentro.
  const rim = ctx.createLinearGradient(-r, -r, r, r);
  rim.addColorStop(0.1, "rgba(255,255,255,0.75)");
  rim.addColorStop(0.5, "rgba(255,255,255,0)");
  rim.addColorStop(0.9, "rgba(60,10,0,0.5)");
  ctx.strokeStyle = rim;
  ctx.lineWidth = r * 0.05;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  const dip = ctx.createLinearGradient(-r, -r, r, r);
  dip.addColorStop(0.12, "rgba(60,10,0,0.5)");
  dip.addColorStop(0.5, "rgba(60,10,0,0)");
  dip.addColorStop(0.88, "rgba(255,255,255,0.65)");
  ctx.strokeStyle = dip;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
  ctx.stroke();

  if (blank) return;

  // Marca en relieve: luz arriba a la izquierda, sombra abajo a la derecha.
  const m = r * 0.5;
  const o = r * 0.045;
  ctx.save();
  ctx.translate(o, o);
  ctx.fillStyle = "rgba(70,20,0,0.5)";
  markPath(ctx, player, m);
  ctx.fill();
  ctx.translate(-2 * o, -2 * o);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  markPath(ctx, player, m);
  ctx.fill();
  ctx.translate(o, o);
  ctx.fillStyle = c.mark;
  markPath(ctx, player, m);
  ctx.fill();
  ctx.restore();
}

/** Canto de la ficha acostada en la mesa (el color mas oscuro). */
export function edgeColor(player: Player): string {
  return PLASTIC[player].dark;
}

/** Ficha suelta en su propio lienzo, para los carteles del DOM y los sprites. */
export function discCanvas(player: Player, r: number, dpr: number, blank = false): HTMLCanvasElement {
  const pad = 1;
  const { canvas, ctx } = layer((r + pad) * 2, (r + pad) * 2, dpr);
  ctx.translate(r + pad, r + pad);
  drawDisc(ctx, player, r, blank);
  return canvas;
}

/** El titulo: CONECTA en siete fichas (una por columna del tablero) y el 4 de la caja. */
export function titleCanvas(font: string): HTMLCanvasElement {
  const r = 30;
  const step = 64;
  const w = step * 7 + 92;
  const { canvas, ctx } = layer(w, 92, 2);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const wobble = [3, -2, 2, -3, 1, -2, 3];
  [..."CONECTA"].forEach((ch, i) => {
    ctx.save();
    ctx.translate(34 + i * step, 46 + wobble[i]);
    ctx.fillStyle = "rgba(4,20,60,0.35)";
    ctx.beginPath();
    ctx.arc(3, 5, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(wobble[i] * 0.03);
    drawDisc(ctx, (i % 2) as Player, r, true);
    ctx.font = `900 34px ${font}`;
    ctx.fillStyle = i % 2 === 0 ? "rgba(90,0,0,0.6)" : "rgba(120,70,0,0.45)";
    ctx.fillText(ch, 1.5, 4);
    ctx.fillStyle = i % 2 === 0 ? "#fff6e0" : "#12306b";
    ctx.fillText(ch, 0, 2);
    ctx.restore();
  });
  ctx.font = `900 104px ${font}`;
  ctx.lineJoin = "round";
  ctx.lineWidth = 12;
  ctx.strokeStyle = "#0c2a66";
  ctx.strokeText("4", w - 42, 52);
  ctx.fillStyle = "#fff6e0";
  ctx.fillText("4", w - 42, 52);
  return canvas;
}
