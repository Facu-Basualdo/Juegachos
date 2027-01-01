import type { View } from "./projection";
import type { RowLayout } from "./rowLayout";

const TAU = Math.PI * 2;

/** Dibujo unico del vaso: TODOS los vasos de la mesa son copias de este canvas. */
export interface CupSprite {
  canvas: HTMLCanvasElement;
  /** Medidas en unidades de mundo; el ancla es el centro de la boca. */
  width: number;
  height: number;
  anchorY: number;
}

const TOP_RATIO = 0.7;
const MARGIN = 0.14;

function surface(w: number, h: number, px: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(4, Math.ceil(w * px));
  canvas.height = Math.max(4, Math.ceil(h * px));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / w, canvas.height / h);
  return [canvas, ctx];
}

export function bakeCup(view: View, row: RowLayout): CupSprite {
  const r = row.radius;
  const rise = row.height * view.cos;
  const mouthRy = r * view.sin;
  const topR = r * TOP_RATIO;
  const topRy = topR * view.sin;
  const width = (r + MARGIN) * 2;
  const height = rise + mouthRy + topRy + MARGIN * 2;
  const anchorY = height - mouthRy - MARGIN;
  // Se hornea a la escala mas grande que va a tener (pasando por adelante).
  const [canvas, ctx] = surface(width, height, view.scale * view.dpr * 1.25);
  ctx.translate(width / 2, anchorY);

  /** Radio del cuerpo a la altura t (0 boca, 1 tapa), con la panza apenas curva. */
  const radiusAt = (t: number): number => r * (1 - (1 - TOP_RATIO) * t) + Math.sin(t * Math.PI) * r * 0.025;
  const body = (t0: number, t1: number, grow = 0): void => {
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const t = t0 + ((t1 - t0) * i) / 12;
      ctx.lineTo(-radiusAt(t) - grow, -t * rise);
    }
    ctx.ellipse(0, -t1 * rise, radiusAt(t1) + grow, (radiusAt(t1) + grow) * view.sin, 0, Math.PI, 0, true);
    for (let i = 12; i >= 0; i--) {
      const t = t0 + ((t1 - t0) * i) / 12;
      ctx.lineTo(radiusAt(t) + grow, -t * rise);
    }
    ctx.ellipse(0, -t0 * rise, radiusAt(t0) + grow, (radiusAt(t0) + grow) * view.sin, 0, 0, Math.PI);
    ctx.closePath();
  };

  const lacquer = ctx.createLinearGradient(-r, 0, r, 0);
  lacquer.addColorStop(0, "#3d0709");
  lacquer.addColorStop(0.1, "#6d0f12");
  lacquer.addColorStop(0.27, "#b9261f");
  lacquer.addColorStop(0.38, "#dd4431");
  lacquer.addColorStop(0.5, "#b8241e");
  lacquer.addColorStop(0.76, "#760f13");
  lacquer.addColorStop(0.93, "#430709");
  lacquer.addColorStop(1, "#5e1512");
  const gold = ctx.createLinearGradient(-r, 0, r, 0);
  gold.addColorStop(0, "#3c2409");
  gold.addColorStop(0.3, "#c08a36");
  gold.addColorStop(0.38, "#f0cf86");
  gold.addColorStop(0.5, "#b47f31");
  gold.addColorStop(0.85, "#553510");
  gold.addColorStop(1, "#6e4717");

  // Labio enrollado de la boca: el aro entero va detras del cuerpo y la mitad de
  // adelante se repite encima.
  const lip = (from: number, to: number): void => {
    ctx.strokeStyle = gold;
    ctx.lineWidth = 0.14;
    ctx.beginPath();
    ctx.ellipse(0, 0, r - 0.01, (r - 0.01) * view.sin, 0, from, to);
    ctx.stroke();
  };
  lip(0, TAU);
  body(0, 1);
  ctx.fillStyle = lacquer;
  ctx.fill();
  // La luz viene de arriba: el cuerpo se apaga hacia la mesa.
  const fall = ctx.createLinearGradient(0, -rise, 0, mouthRy);
  fall.addColorStop(0, "rgba(255,196,120,0.16)");
  fall.addColorStop(0.35, "rgba(0,0,0,0)");
  fall.addColorStop(1, "rgba(18,2,4,0.5)");
  ctx.fillStyle = fall;
  ctx.fill();

  // Filetes dorados.
  for (const [a, b] of [[0.2, 0.245], [0.285, 0.305], [0.83, 0.86]] as const) {
    body(a, b, 0.004);
    ctx.fillStyle = gold;
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(36,10,4,0.7)";
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.ellipse(0, -0.09, r - 0.02, (r - 0.02) * view.sin, 0, 0.12, Math.PI - 0.12);
  ctx.stroke();
  lip(0, Math.PI);

  // Tapa: el fondo del vaso dado vuelta, de frente a la lampara.
  const lid = ctx.createRadialGradient(-topR * 0.2, -rise - topRy * 0.2, topR * 0.1, 0, -rise, topR);
  lid.addColorStop(0, "#f2775a");
  lid.addColorStop(0.65, "#d8432f");
  lid.addColorStop(1, "#a8241c");
  ctx.fillStyle = lid;
  ctx.beginPath();
  ctx.ellipse(0, -rise, topR, topRy, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,214,170,0.75)";
  ctx.lineWidth = 0.035;
  ctx.stroke();
  ctx.strokeStyle = "rgba(110,16,14,0.7)";
  ctx.beginPath();
  ctx.ellipse(0, -rise + 0.02, topR * 0.76, topRy * 0.76, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = "rgba(120,20,16,0.22)";
  ctx.fill();

  // Brillo de laca: una franja vertical corta.
  const gloss = ctx.createLinearGradient(0, -rise * 0.8, 0, -rise * 0.34);
  gloss.addColorStop(0, "rgba(255,240,215,0.62)");
  gloss.addColorStop(1, "rgba(255,240,215,0.04)");
  ctx.fillStyle = gloss;
  ctx.beginPath();
  ctx.moveTo(-r * 0.36, -rise * 0.8);
  ctx.lineTo(-r * 0.25, -rise * 0.79);
  ctx.lineTo(-r * 0.27, -rise * 0.34);
  ctx.lineTo(-r * 0.42, -rise * 0.35);
  ctx.closePath();
  ctx.fill();
  return { canvas, width, height, anchorY };
}

/** Mancha de sombra suave, redonda; la escena la aplasta segun la camara. */
export function bakeShadow(): HTMLCanvasElement {
  const [canvas, ctx] = surface(2, 2, 96);
  const g = ctx.createRadialGradient(1, 1, 0, 1, 1, 1);
  g.addColorStop(0, "rgba(3,10,6,0.92)");
  g.addColorStop(0.55, "rgba(3,10,6,0.66)");
  g.addColorStop(0.8, "rgba(3,10,6,0.2)");
  g.addColorStop(1, "rgba(3,10,6,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2, 2);
  return canvas;
}

/** Moneda de oro apoyada en el pano, vista con la inclinacion de la camara. */
export function bakeCoin(view: View, row: RowLayout): CupSprite {
  const r = row.radius * 0.64;
  const ry = r * Math.max(view.sin, 0.56);
  const edge = r * 0.2;
  const width = (r + MARGIN) * 2;
  const height = ry * 2 + edge + MARGIN * 2;
  const anchorY = MARGIN + ry + edge * 0.6;
  const [canvas, ctx] = surface(width, height, view.scale * view.dpr * 1.25);
  ctx.translate(width / 2, MARGIN + ry);
  const rim = ctx.createLinearGradient(-r, 0, r, 0);
  rim.addColorStop(0, "#5f3a08");
  rim.addColorStop(0.35, "#e0a53a");
  rim.addColorStop(0.6, "#8f5d13");
  rim.addColorStop(1, "#4d2e06");
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.ellipse(0, edge, r, ry, 0, 0, Math.PI);
  ctx.ellipse(0, 0, r, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  const face = ctx.createLinearGradient(-r, -ry, r * 0.7, ry);
  face.addColorStop(0, "#fff3b8");
  face.addColorStop(0.4, "#f7c948");
  face.addColorStop(1, "#c58412");
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, ry, 0, 0, TAU);
  ctx.fill();
  ctx.lineWidth = r * 0.06;
  ctx.strokeStyle = "#fff0b0";
  ctx.stroke();
  ctx.strokeStyle = "rgba(128,78,8,0.85)";
  ctx.lineWidth = r * 0.055;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.77, ry * 0.77, 0, 0, TAU);
  ctx.stroke();
  // Sol acunado en el centro.
  ctx.fillStyle = "rgba(140,86,10,0.9)";
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const k = i % 2 ? 0.34 : 0.6;
    ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * ry * k);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f9d25c";
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.26, ry * 0.26, 0, 0, TAU);
  ctx.fill();
  return { canvas, width, height, anchorY };
}
