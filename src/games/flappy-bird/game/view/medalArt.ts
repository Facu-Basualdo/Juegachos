import { makeRng } from "../sim/rng";
import { Brush } from "./brush";
import { hex, shade, type RGB } from "./color";

const SIZE = 132;
const COLORS: Record<string, string> = {
  bronce: "#c27a42",
  plata: "#9fabb8",
  oro: "#eab22a",
  celeste: "#4fb0d4",
};

/** El sello de la medalla: lacre de color con el benteveo de perfil. Sin `id`, el lugar vacio. */
export function medalCanvas(id: string | null, res: number): HTMLCanvasElement {
  const half = SIZE / 2;
  const b = new Brush(SIZE, -half, half, res, makeRng(id ? id.length * 77 : 5));
  const { ctx } = b;
  const ink = hex("#2b1d2b");
  ctx.translate(half, 0);
  b.canvas.style.width = `${SIZE}px`;
  b.canvas.style.height = `${SIZE}px`;
  if (!id) {
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      b.dab(Math.cos(a) * 50, Math.sin(a) * 50, 6, 2.4, a + Math.PI / 2, ink, 0.35);
    }
    bird(b, shade(hex("#fbf1da"), -0.16), shade(hex("#fbf1da"), -0.16), false);
    return b.canvas;
  }
  const color = hex(COLORS[id] ?? COLORS.bronce);
  const edge: number[] = [];
  for (let k = 0; k < 44; k++) {
    const a = (k / 44) * Math.PI * 2;
    const r = k % 2 ? 54 : 61;
    edge.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  b.slab(edge, color, { angle: -0.6, w: 8, len: 34, vary: 0.2, wobble: 1.4 });
  const ring = (r: number, w: number, c: RGB, alpha: number): void => {
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      b.dab(Math.cos(a) * r, Math.sin(a) * r, r * 0.13, w, a + Math.PI / 2, c, alpha);
    }
  };
  ring(47, 3, shade(color, 0.6), 0.95);
  ring(42, 1.4, shade(color, -0.5), 0.7);
  bird(b, shade(color, 0.66), ink, true);
  b.grain();
  return b.canvas;
}

/** Silueta de perfil, simple para que se lea chica. */
function bird(b: Brush, fill: RGB, ink: RGB, inked: boolean): void {
  const { ctx } = b;
  const path = new Path2D(
    "M-31 9 L-18 2 C-16 -12 -4 -17 4 -18 C8 -27 22 -27 25 -16 L36 -12 L25 -8 C25 8 12 18 -2 17 C-10 17 -15 13 -18 9 Z",
  );
  const wing = new Path2D("M-14 2 C-6 -8 6 -6 10 2 C4 10 -6 10 -14 2 Z");
  ctx.fillStyle = `rgb(${fill.map(Math.round).join(",")})`;
  ctx.fill(path);
  if (!inked) return;
  ctx.strokeStyle = `rgb(${ink.map(Math.round).join(",")})`;
  ctx.lineWidth = 2.8;
  ctx.stroke(path);
  ctx.stroke(wing);
  ctx.fillStyle = ctx.strokeStyle;
  ctx.beginPath();
  ctx.arc(17, -17, 2.8, 0, 6.3);
  ctx.fill();
}
