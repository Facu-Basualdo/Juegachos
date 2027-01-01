import { project, type Point, type View } from "./projection";

const TAU = Math.PI * 2;
/** Grosor del canto de la mesa, en unidades. */
const EDGE = 0.42;

/** Azar repetible: la mesa no cambia de manchas al redimensionar. */
export function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function feltTile(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(128, 128);
  const rnd = seeded(7);
  for (let i = 0; i < img.data.length; i += 4) {
    const light = rnd() > 0.5;
    img.data[i] = light ? 225 : 0;
    img.data[i + 1] = light ? 255 : 14;
    img.data[i + 2] = light ? 190 : 8;
    img.data[i + 3] = rnd() * 22;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Mesa completa: canto, pano, costura y faldon hasta el borde de abajo. */
export function paintTable(ctx: CanvasRenderingContext2D, v: View): void {
  const a: Point = { x: 0, y: 0, k: 0 };
  const at = (x: number, z: number, y = 0): Point => ({ ...project(v, x, y, z, a) });
  const { halfWidth: W, halfDepth: D } = v;
  const quad = (w: number, d: number): void => {
    const pts = [at(-w, -d), at(w, -d), at(w, d), at(-w, d)];
    ctx.beginPath();
    // Esquinas apenas redondeadas.
    const mid = at(0, -d);
    ctx.moveTo(mid.x, mid.y);
    for (const i of [1, 2, 3, 0]) ctx.arcTo(pts[i].x, pts[i].y, pts[(i + 1) % 4].x, pts[(i + 1) % 4].y, v.scale * 0.14);
    ctx.closePath();
  };
  const fl = at(-W, D);
  const fr = at(W, D);
  const edgeH = EDGE * fl.k;
  const row = at(0, 0);

  // Sombra de la mesa sobre la noche.
  const under = ctx.createLinearGradient(0, at(0, -D).y - v.scale, 0, at(0, -D).y);
  under.addColorStop(0, "rgba(4,3,10,0)");
  under.addColorStop(1, "rgba(4,3,10,0.6)");
  ctx.fillStyle = under;
  ctx.fillRect(0, at(0, -D).y - v.scale, v.width, v.height);

  paintSkirt(ctx, v, fl, fr, edgeH);

  // Canto de madera.
  const wood = ctx.createLinearGradient(fl.x, 0, fr.x, 0);
  wood.addColorStop(0, "#2a150b");
  wood.addColorStop(0.3, "#8a4f27");
  wood.addColorStop(0.5, "#b97439");
  wood.addColorStop(0.7, "#8a4f27");
  wood.addColorStop(1, "#2a150b");
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.roundRect(fl.x, fl.y - edgeH * 0.5, fr.x - fl.x, edgeH * 1.5, edgeH * 0.3);
  ctx.fill();
  ctx.strokeStyle = "rgba(20,8,2,0.5)";
  ctx.lineWidth = 1;
  const rnd = seeded(31);
  for (let i = 0; i < 9; i++) {
    const y = fl.y + edgeH * (0.1 + rnd() * 0.8);
    ctx.beginPath();
    ctx.moveTo(fl.x + rnd() * 80, y);
    ctx.bezierCurveTo(v.cx - 200, y + 2, v.cx + 200, y - 2, fr.x - rnd() * 80, y);
    ctx.stroke();
  }

  // Pano.
  quad(W, D);
  ctx.fillStyle = "#3b2314";
  ctx.fill();
  quad(W - 0.16, D - 0.13);
  ctx.fillStyle = "#17493a";
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = ctx.createPattern(feltTile(), "repeat")!;
  ctx.fillRect(0, 0, v.width, v.height);

  // Zonas peladas: dos franjas parejas donde se deslizan los vasos.
  for (const [z, alpha] of [[0.2, 0.17], [2.1, 0.1], [-1.9, 0.08]] as const) {
    const p = at(0, z);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(W * 0.86 * p.k, 1.25 * p.k * v.sin);
    const g = ctx.createRadialGradient(0, 0, 0.1, 0, 0, 1);
    g.addColorStop(0, `rgba(196,206,150,${alpha})`);
    g.addColorStop(0.7, `rgba(196,206,150,${alpha * 0.7})`);
    g.addColorStop(1, "rgba(196,206,150,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  // Rayones largos de arrastre, a todo lo ancho.
  ctx.lineWidth = 1;
  for (let i = 0; i < 46; i++) {
    const z = -2.6 + rnd() * 5.6;
    const x0 = -W + rnd() * W * 1.7;
    const len = 1.2 + rnd() * 3.4;
    const p = at(x0, z);
    const q = at(x0 + len, z + (rnd() - 0.5) * 0.5);
    ctx.strokeStyle = rnd() > 0.45 ? "rgba(210,222,170,0.1)" : "rgba(4,22,16,0.16)";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo((p.x + q.x) / 2, (p.y + q.y) / 2 - 3, q.x, q.y);
    ctx.stroke();
  }
  // Manchas de vaso de vino, lejos de la fila.
  ctx.lineWidth = v.scale * 0.07;
  for (const [x, z, r] of [[-W * 0.78, D * 0.72, 0.62], [W * 0.66, D * 0.8, 0.5], [W * 0.84, -D * 0.72, 0.55]] as const) {
    const p = at(x, z);
    ctx.strokeStyle = "rgba(60,14,20,0.3)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * p.k, r * p.k * v.sin, 0, 0.5, TAU * 0.93);
    ctx.stroke();
  }

  // Charco de luz de la lampara y caida hacia los bordes.
  ctx.save();
  ctx.translate(row.x, row.y);
  ctx.scale(1, v.portrait ? 0.62 : 0.42);
  const reach = v.portrait ? v.width * 0.72 : W * v.scale * 1.12;
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
  pool.addColorStop(0, "rgba(255,206,122,0.46)");
  pool.addColorStop(0.5, "rgba(255,186,100,0.24)");
  pool.addColorStop(1, "rgba(255,170,80,0)");
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = pool;
  ctx.fillRect(-v.width, -v.height * 2, v.width * 2, v.height * 4);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 0.34;
  ctx.fillRect(-v.width, -v.height * 2, v.width * 2, v.height * 4);
  ctx.globalAlpha = 1;
  const dark = ctx.createRadialGradient(0, 0, reach * 0.5, 0, 0, reach * 1.25);
  dark.addColorStop(0, "rgba(5,8,20,0)");
  dark.addColorStop(1, "rgba(5,8,20,0.78)");
  ctx.fillStyle = dark;
  ctx.fillRect(-v.width, -v.height * 2, v.width * 2, v.height * 4);
  ctx.restore();
  ctx.restore();

  // Costura dorada, gastada.
  quad(W - 0.52, D - 0.42);
  ctx.strokeStyle = "rgba(196,152,74,0.5)";
  ctx.lineWidth = Math.max(1.4, v.scale * 0.05);
  ctx.stroke();
  quad(W - 0.68, D - 0.56);
  ctx.strokeStyle = "rgba(196,152,74,0.34)";
  ctx.lineWidth = Math.max(1, v.scale * 0.025);
  ctx.setLineDash([v.scale * 0.16, v.scale * 0.1]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Filo de luz en el canto de adelante.
  ctx.strokeStyle = "rgba(255,214,150,0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(v.cx - (fr.x - fl.x) * 0.36, fl.y);
  ctx.lineTo(v.cx + (fr.x - fl.x) * 0.36, fl.y);
  ctx.stroke();
}

/** Faldon bordo con pliegues, del canto al borde de la pantalla, con el cartel del trilero. */
function paintSkirt(ctx: CanvasRenderingContext2D, v: View, fl: Point, fr: Point, edgeH: number): void {
  const top = fl.y + edgeH * 0.6;
  const inset = v.scale * 0.35;
  const x0 = fl.x + inset;
  const x1 = fr.x - inset;
  const h = v.height - top + 4;
  if (h <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, top, x1 - x0, h);
  ctx.clip();
  ctx.fillStyle = "#571620";
  ctx.fillRect(x0, top, x1 - x0, h);
  const fold = v.scale * 1.05;
  const count = Math.ceil((x1 - x0) / fold);
  for (let i = 0; i < count; i++) {
    const x = x0 + i * fold;
    const g = ctx.createLinearGradient(x, 0, x + fold, 0);
    g.addColorStop(0, "rgba(10,0,6,0.55)");
    g.addColorStop(0.35, "rgba(255,150,120,0.13)");
    g.addColorStop(0.6, "rgba(255,150,120,0.05)");
    g.addColorStop(1, "rgba(10,0,6,0.55)");
    ctx.fillStyle = g;
    ctx.fillRect(x, top, fold + 1, h);
  }
  const shade = ctx.createLinearGradient(0, top, 0, v.height);
  shade.addColorStop(0, "rgba(6,2,10,0.72)");
  shade.addColorStop(0.16, "rgba(6,2,10,0.28)");
  shade.addColorStop(1, "rgba(6,2,10,0.78)");
  ctx.fillStyle = shade;
  ctx.fillRect(x0, top, x1 - x0, h);
  const sides = ctx.createLinearGradient(x0, 0, x1, 0);
  sides.addColorStop(0, "rgba(6,2,10,0.75)");
  sides.addColorStop(0.3, "rgba(6,2,10,0)");
  sides.addColorStop(0.7, "rgba(6,2,10,0)");
  sides.addColorStop(1, "rgba(6,2,10,0.75)");
  ctx.fillStyle = sides;
  ctx.fillRect(x0, top, x1 - x0, h);
  ctx.restore();
  paintSwags(ctx, v, x0, x1, top, h);
}

/** Cenefa de ondas con ribete dorado y borlas, colgada sobre el faldon. */
function paintSwags(ctx: CanvasRenderingContext2D, v: View, x0: number, x1: number, top: number, h: number): void {
  const n = Math.max(3, Math.round((x1 - x0) / (v.scale * (v.portrait ? 3.1 : 2.6))));
  const w = (x1 - x0) / n;
  const depth = Math.min(w * 0.36, h * 0.5);
  const mid = (x0 + x1) / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * w;
    // La lampara alumbra el centro: las puntas se apagan.
    const lit = 1 - Math.min(1, Math.abs(x + w / 2 - mid) / (mid - x0)) * 0.75;
    const g = ctx.createLinearGradient(0, top, 0, top + depth);
    g.addColorStop(0, `rgba(${30 + 24 * lit},${6 + 8 * lit},${14 + 6 * lit},1)`);
    g.addColorStop(1, `rgba(${54 + 76 * lit},${10 + 20 * lit},${20 + 16 * lit},1)`);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x + w / 2, top + depth * 2, x + w, top);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    for (const [dy, width, alpha] of [[0, 0.075, 0.8], [0.16, 0.025, 0.5]] as const) {
      ctx.strokeStyle = `rgba(206,158,76,${alpha * (0.35 + 0.65 * lit)})`;
      ctx.lineWidth = Math.max(1, v.scale * width);
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.quadraticCurveTo(x + w / 2, top + (depth - dy * v.scale) * 2, x + w, top);
      ctx.stroke();
    }
    if (i === 0) continue;
    const t = v.scale * 0.13;
    ctx.fillStyle = `rgba(206,158,76,${0.35 + 0.6 * lit})`;
    ctx.beginPath();
    ctx.arc(x, top + t, t, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - t * 0.6, top + t * 1.7);
    ctx.lineTo(x + t * 0.6, top + t * 1.7);
    ctx.lineTo(x + t * 1.1, top + t * 5);
    ctx.lineTo(x - t * 1.1, top + t * 5);
    ctx.closePath();
    ctx.fill();
  }
}
