import type { Layout } from "./layout";

type Ctx = CanvasRenderingContext2D;

/** Azar propio y sembrado: el fondo no le toca el `Math.random` al sorteo del objetivo. */
function rng(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** El escritorio: nogal, carpeta de cuero, cadena y sombra del reloj. Se dibuja una vez. */
export function drawDesk(ctx: Ctx, l: Layout): void {
  wood(ctx, l);
  leather(ctx, l);
  lamp(ctx, l);
  chain(ctx, l);
  watchShadow(ctx, l);
}

function wood(ctx: Ctx, { w, h }: Layout): void {
  const r = rng(91);
  ctx.fillStyle = "#4b2e1c";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const y = r() * h, amp = 3 + r() * 9, ph = r() * 6, k = 0.002 + r() * 0.004;
    ctx.strokeStyle = r() > 0.45 ? `rgba(24,12,5,${0.08 + r() * 0.2})` : `rgba(190,126,74,${0.05 + r() * 0.12})`;
    ctx.lineWidth = 0.6 + r() * 2.2;
    ctx.beginPath();
    for (let x = -10; x <= w + 20; x += 24) ctx.lineTo(x, y + Math.sin(x * k + ph) * amp + Math.sin(x * k * 3.1) * amp * 0.25);
    ctx.stroke();
  }
}

function leather(ctx: Ctx, l: Layout): void {
  const r = rng(2026), { w, h } = l;
  const x = l.narrow ? 14 : 54, y = l.narrow ? 30 : 38, W = w - x * 2, H = h + 60;
  ctx.save();
  ctx.shadowColor = "rgba(12,5,3,0.7)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 9;
  ctx.fillStyle = "#4a1d20";
  ctx.beginPath();
  ctx.roundRect(x, y, W, H, 20);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, W, H, 20);
  ctx.clip();
  // Poros del cuero: celdas chicas con su lado de luz y su lado de sombra.
  const n = Math.min(15000, (w * h) / 70);
  for (let i = 0; i < n; i++) {
    const px = x + r() * W, py = y + r() * H, s = 1.3 + r() * 2.6;
    ctx.strokeStyle = `rgba(18,4,6,${0.12 + r() * 0.16})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(px, py, s, r() * 6, r() * 6 + 2.4);
    ctx.stroke();
    ctx.fillStyle = "rgba(232,150,130,0.05)";
    ctx.fillRect(px - s * 0.5, py - s * 0.5, s, s * 0.7);
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(240,170,150,0.22)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, W - 2, H, 19);
  ctx.stroke();
  // Pespunte.
  ctx.strokeStyle = "rgba(226,190,140,0.5)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.roundRect(x + 11, y + 11, W - 22, H, 12);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** La unica luz de la escena: una lampara arriba a la izquierda. */
function lamp(ctx: Ctx, { w, h }: Layout): void {
  const d = Math.hypot(w, h);
  const warm = ctx.createRadialGradient(w * 0.2, h * 0.08, 0, w * 0.2, h * 0.08, d * 0.75);
  warm.addColorStop(0, "rgba(255,208,140,0.4)");
  warm.addColorStop(0.45, "rgba(255,186,120,0.12)");
  warm.addColorStop(1, "rgba(255,186,120,0)");
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, w, h);
  const dark = ctx.createRadialGradient(w * 0.36, h * 0.38, d * 0.25, w * 0.36, h * 0.38, d * 0.85);
  dark.addColorStop(0, "rgba(14,4,4,0)");
  dark.addColorStop(1, "rgba(14,4,4,0.72)");
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, w, h);
}

function chain(ctx: Ctx, l: Layout): void {
  const { cx, cy, r } = l;
  const p0 = [cx, cy - r * 1.4], p1 = [cx + r * 0.35, cy - r * 1.9], p2 = [cx + r * 1.5, cy - r * 0.9], p3 = [l.w + 40, cy - r * 1.75];
  const at = (t: number, i: 0 | 1): number => {
    const u = 1 - t;
    return u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i];
  };
  const size = Math.max(5, r * 0.045);
  let px = at(0, 0), py = at(0, 1), flat = true;
  for (let t = 0; t <= 1; t += 0.0015) {
    const x = at(t, 0), y = at(t, 1);
    if (Math.hypot(x - px, y - py) < size * 1.35) continue;
    const a = Math.atan2(y - py, x - px);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.shadowColor = "rgba(10,3,3,0.65)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetX = size * 0.5;
    ctx.shadowOffsetY = size * 0.6;
    const g = ctx.createLinearGradient(0, -size, 0, size);
    g.addColorStop(0, "#f4f2ea");
    g.addColorStop(0.5, "#a3a19a");
    g.addColorStop(1, "#54524e");
    ctx.strokeStyle = g;
    ctx.lineWidth = size * 0.36;
    ctx.beginPath();
    ctx.ellipse(0, 0, size, flat ? size * 0.62 : size * 0.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    flat = !flat;
    px = x;
    py = y;
  }
}

function watchShadow(ctx: Ctx, { cx, cy, r }: Layout): void {
  for (const [dx, dy, blur, a] of [[0.1, 0.13, 0.13, 0.55], [0.035, 0.045, 0.04, 0.6]]) {
    ctx.save();
    ctx.filter = `blur(${Math.round(r * blur)}px)`;
    ctx.fillStyle = `rgba(10,2,3,${a})`;
    ctx.beginPath();
    ctx.arc(cx + r * dx, cy + r * dy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
