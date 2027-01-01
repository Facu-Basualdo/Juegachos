import type { Layout } from "./layout";

type Ctx = CanvasRenderingContext2D;

/** Azar propio y sembrado: la escena no le toca el `Math.random` al sorteo de la espera. */
function rng(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** Medio ancho de la pista a la altura `y` de la pantalla. */
function halfTrack(l: Layout, y: number): number {
  return ((y - l.horizon) / (l.h - l.horizon)) * l.w * (l.narrow ? 1.05 : 0.66) + l.w * 0.012;
}

/** Todo lo que esta detras del portico: niebla, sol, tribuna, asfalto y grilla. */
export function drawTrack(ctx: Ctx, l: Layout): void {
  sky(ctx, l);
  distance(ctx, l);
  ground(ctx, l);
  grid(ctx, l);
  mist(ctx, l);
}

function sky(ctx: Ctx, l: Layout): void {
  const g = ctx.createLinearGradient(0, 0, 0, l.horizon);
  g.addColorStop(0, "#93a09f");
  g.addColorStop(0.55, "#b6bfba");
  g.addColorStop(1, "#dcdccd");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, l.w, l.horizon + 2);
  // El sol detras de la niebla: de ahi viene la luz de toda la escena.
  const sx = l.w * 0.8, sy = l.horizon * 0.5, r = Math.max(l.w, l.h) * 0.42;
  const sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
  sun.addColorStop(0, "rgba(255,250,228,0.95)");
  sun.addColorStop(0.09, "rgba(255,246,218,0.75)");
  sun.addColorStop(0.35, "rgba(255,240,206,0.28)");
  sun.addColorStop(1, "rgba(255,240,206,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, l.w, l.horizon + 2);
}

function distance(ctx: Ctx, l: Layout): void {
  const H = l.horizon, r = rng(77), u = Math.max(l.h, 560) * 0.01;
  // Arboleda: lo mas lejano, casi del color del aire.
  ctx.fillStyle = "rgba(126,140,136,0.55)";
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= l.w + 20; x += 9) ctx.lineTo(x, H - u * (3.4 + r() * 2.2 + Math.sin(x * 0.012) * 1.6));
  ctx.lineTo(l.w, H);
  ctx.fill();

  // Tribuna a la izquierda: gradas en fuga, techo volado y columnas.
  const gx = l.w * (l.narrow ? 0.34 : 0.36);
  ctx.fillStyle = "#98a3a0";
  poly(ctx, [[-10, H - u * 22], [gx, H - u * 5.4], [gx, H], [-10, H]]);
  ctx.strokeStyle = "rgba(84,96,95,0.5)";
  ctx.lineWidth = 1.4;
  for (let i = 1; i < 9; i++) {
    const k = i / 9;
    line(ctx, -10, H - u * 20 * (1 - k), gx, H - u * 5 * (1 - k));
  }
  for (let i = 0; i < 260; i++) {
    const t = Math.pow(r(), 0.7), x = gx * (1 - t), top = u * (5.4 + 15 * t);
    ctx.fillStyle = ["#6f7c7c", "#b9745f", "#cfcdbd", "#5e6c70"][Math.floor(r() * 4)];
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x, H - top * (0.18 + r() * 0.72), 1.4 + t * 2, 1.8 + t * 2.4);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#6c7a7a";
  poly(ctx, [[-10, H - u * 31], [gx * 1.04, H - u * 8.6], [gx * 1.04, H - u * 7.6], [-10, H - u * 27]]);
  ctx.fillStyle = "#7d8a89";
  for (const t of [0.15, 0.42, 0.7, 0.96]) ctx.fillRect(gx * (1 - t), H - u * (7 + 20 * t), 1.5 + t * 3, u * (7 + 20 * t));

  // Boxes a la derecha: un bloque bajo con ventanales.
  const bx = l.w * 0.68;
  ctx.fillStyle = "#a9b1ab";
  poly(ctx, [[bx, H - u * 4.4], [l.w + 10, H - u * 15], [l.w + 10, H], [bx, H]]);
  ctx.fillStyle = "#70807f";
  for (let i = 0; i < 9; i++) {
    const a = Math.pow(i / 9, 1.5), b = Math.pow((i + 0.72) / 9, 1.5), X = (t: number): number => bx + (l.w + 10 - bx) * t;
    const T = (t: number, k: number): number => H - u * (4.4 + 10.6 * t) * k;
    poly(ctx, [[X(a), T(a, 0.86)], [X(b), T(b, 0.86)], [X(b), T(b, 0.58)], [X(a), T(a, 0.58)]]);
    poly(ctx, [[X(a), T(a, 0.44)], [X(b), T(b, 0.44)], [X(b), 0.02 * u + H], [X(a), H]]);
  }
}

function ground(ctx: Ctx, l: Layout): void {
  const H = l.horizon, cx = l.w / 2, D = l.h - H, r = rng(311);
  // Pasto: banda lateral en escritorio; en el celu la pista ocupa todo.
  const grass = ctx.createLinearGradient(0, H, 0, l.h);
  grass.addColorStop(0, "#aab3a2");
  grass.addColorStop(1, "#5f6f56");
  ctx.fillStyle = grass;
  ctx.fillRect(0, H, l.w, D);

  const hw = halfTrack(l, l.h);
  const h0 = halfTrack(l, H);
  const asphalt = ctx.createLinearGradient(0, H, 0, l.h);
  asphalt.addColorStop(0, "#a3aaa6");
  asphalt.addColorStop(0.22, "#777f7e");
  asphalt.addColorStop(1, "#3f4547");
  ctx.fillStyle = asphalt;
  poly(ctx, [[cx - h0, H], [cx + h0, H], [cx + hw, l.h], [cx - hw, l.h]]);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - h0, H); ctx.lineTo(cx + h0, H); ctx.lineTo(cx + hw, l.h); ctx.lineTo(cx - hw, l.h);
  ctx.clip();
  // Grano del asfalto, mas grueso cerca.
  for (let i = 0; i < 5200; i++) {
    const t = Math.sqrt(r()), y = H + D * t;
    ctx.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.12)";
    ctx.fillRect(r() * l.w, y, 0.8 + t * 1.8, 0.6 + t * 1.1);
  }
  // Goma de las largadas: pares de huellas que van al punto de fuga.
  for (const lane of [-0.52, -0.3, 0.3, 0.52]) {
    const a = ctx.createLinearGradient(0, H, 0, l.h);
    a.addColorStop(0, "rgba(24,27,28,0)");
    a.addColorStop(1, "rgba(24,27,28,0.34)");
    ctx.fillStyle = a;
    const s = 0.045;
    poly(ctx, [[cx + h0 * (lane - s), H], [cx + h0 * (lane + s), H], [cx + hw * (lane + s), l.h], [cx + hw * (lane - s), l.h]]);
  }
  // Brillo bajo del sol sobre el piso.
  const shine = ctx.createRadialGradient(l.w * 0.72, H, 0, l.w * 0.72, H, D * 1.1);
  shine.addColorStop(0, "rgba(255,246,218,0.42)");
  shine.addColorStop(1, "rgba(255,246,218,0)");
  ctx.fillStyle = shine;
  ctx.fillRect(0, H, l.w, D);
  ctx.restore();

  // Pianos rojos y blancos, con canto.
  for (const side of [-1, 1]) {
    let y = H + 3, i = 0;
    while (y < l.h + 40) {
      const ny = y + Math.max(2.5, (y - H) * 0.16);
      const a = halfTrack(l, y), b = halfTrack(l, ny);
      ctx.fillStyle = i++ % 2 ? "#dfe0d7" : "#b5412f";
      poly(ctx, [[cx + side * a, y], [cx + side * a * 1.075, y], [cx + side * b * 1.075, ny], [cx + side * b, ny]]);
      y = ny;
    }
  }
}

/** Linea de largada a cuadros y cajones de la grilla, en perspectiva. */
function grid(ctx: Ctx, l: Layout): void {
  const H = l.horizon, cx = l.w / 2, D = l.h - H;
  const y0 = H + D * 0.16, rows = 3;
  let y = y0;
  for (let row = 0; row < rows; row++) {
    const ny = y + D * (0.016 + row * 0.004), n = 28;
    for (let i = 0; i < n; i++) {
      const a = halfTrack(l, y), b = halfTrack(l, ny), p = (i / n) * 2 - 1, q = ((i + 1) / n) * 2 - 1;
      ctx.fillStyle = (i + row) % 2 ? "rgba(236,237,228,0.9)" : "rgba(36,40,41,0.85)";
      poly(ctx, [[cx + a * p, y], [cx + a * q, y], [cx + b * q, ny], [cx + b * p, ny]]);
    }
    y = ny;
  }
  ctx.fillStyle = "rgba(236,237,228,0.86)";
  for (const [lane, t] of [[-0.42, 0.34], [0.42, 0.46], [-0.42, 0.68], [0.42, 0.9]]) {
    const top = H + D * t, th = D * 0.018 * (0.4 + t), len = D * 0.24 * t, w = 0.2;
    const a = halfTrack(l, top), b = halfTrack(l, top + th), c = halfTrack(l, top + len);
    poly(ctx, [[cx + a * (lane - w), top], [cx + a * (lane + w), top], [cx + b * (lane + w), top + th], [cx + b * (lane - w), top + th]]);
    for (const e of [lane - w, lane + w]) {
      const s = 0.014 * Math.sign(lane - e);
      poly(ctx, [[cx + a * e, top], [cx + a * (e + s), top], [cx + c * (e + s), top + len], [cx + c * e, top + len]]);
    }
  }
}

function mist(ctx: Ctx, l: Layout): void {
  const H = l.horizon, D = l.h - H;
  const g = ctx.createLinearGradient(0, H - D * 0.5, 0, H + D * 0.42);
  g.addColorStop(0, "rgba(220,221,208,0)");
  g.addColorStop(0.55, "rgba(220,221,208,0.72)");
  g.addColorStop(1, "rgba(220,221,208,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, H - D * 0.5, l.w, D);
}

export function poly(ctx: Ctx, pts: readonly (readonly [number, number])[]): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

export function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
