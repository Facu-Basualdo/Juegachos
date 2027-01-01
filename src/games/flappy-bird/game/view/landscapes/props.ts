import { between } from "../../sim/rng";
import type { Brush, Painting } from "../brush";
import { css, mix, shade, vary, type RGB } from "../color";

/** Lo que se repite entre paisajes. Todo apoya en `y` y se dibuja alrededor de x = 0. */

/** Loma que cruza toda la hoja: relleno mas pinceladas que siguen la pendiente. */
export function* hill(
  b: Brush,
  top: (x: number) => number,
  color: RGB,
  opts: { strokes?: number; w?: number; len?: number; vary?: number; crest?: number; depth?: number } = {},
): Painting {
  const { ctx } = b;
  const W = b.width;
  const trace = (): void => {
    ctx.beginPath();
    ctx.moveTo(-20, b.bottom);
    for (let x = -20; x <= W + 20; x += 8) ctx.lineTo(x, top(x));
    ctx.lineTo(W + 20, b.bottom);
    ctx.closePath();
  };
  trace();
  ctx.fillStyle = css(color);
  ctx.fill();
  ctx.save();
  trace();
  ctx.clip();
  const depth = opts.depth ?? 90;
  const count = opts.strokes ?? 420;
  for (let i = 0; i < count; i++) {
    const x = b.rng() * W;
    const down = b.rng();
    const y = top(x) + down * depth;
    const slope = Math.atan2(top(x + 12) - top(x - 12), 24) * (1 - down * 0.6);
    const tone = vary(b.rng, shade(color, 0.1 - down * 0.2), opts.vary ?? 0.14);
    b.at(x, 60, () =>
      b.dry(0, y, (opts.len ?? 46) * between(b.rng, 0.6, 1.4), (opts.w ?? 9) * between(b.rng, 0.6, 1.3), slope, tone, 0.6),
    );
    if (i % 60 === 59) yield;
  }
  // Filo de luz en la cresta: separa una loma de la que tiene atras.
  const crest = opts.crest ?? 0.2;
  for (let x = 0; x < W; x += 13) {
    if (b.rng() < 0.35) continue;
    const slope = Math.atan2(top(x + 12) - top(x - 12), 24);
    const y = top(x) + 2.5;
    b.at(x, 30, () => b.dry(0, y, 26, 4, slope, shade(color, crest), 0.7));
  }
  ctx.restore();
  yield;
}

export function tree(b: Brush, y: number, h: number, leaf: RGB, bark: RGB): void {
  const w = h * 0.06;
  b.slab([-w, y, -w * 0.6, y - h * 0.6, w * 0.6, y - h * 0.6, w, y], bark, { angle: Math.PI / 2, w: 3, len: 14 });
  b.foliage(-h * 0.17, y - h * 0.6, h * 0.24, h * 0.2, leaf, h * 0.08);
  b.foliage(h * 0.18, y - h * 0.64, h * 0.23, h * 0.2, leaf, h * 0.08);
  b.foliage(0, y - h * 0.8, h * 0.27, h * 0.22, leaf, h * 0.08);
}

/** Alamo o cipres: una llama de hojas. */
export function poplar(b: Brush, y: number, h: number, leaf: RGB, w = 0.13): void {
  for (let i = 0; i < 4; i++) {
    const k = i / 3;
    b.foliage(0, y - h * (0.22 + k * 0.56), h * w * (1 - k * 0.55), h * 0.22, leaf, h * 0.055);
  }
}

export function bush(b: Brush, y: number, r: number, leaf: RGB, flower?: RGB): void {
  b.foliage(-r * 0.6, y - r * 0.34, r * 0.62, r * 0.42, leaf, r * 0.24);
  b.foliage(r * 0.5, y - r * 0.38, r * 0.66, r * 0.46, leaf, r * 0.24);
  b.foliage(0, y - r * 0.56, r * 0.6, r * 0.44, leaf, r * 0.24);
  if (!flower) return;
  for (let i = 0; i < 9; i++) {
    b.oval(between(b.rng, -r, r), y - between(b.rng, 0.2, 0.9) * r, r * 0.07, r * 0.07, vary(b.rng, flower, 0.2));
  }
}

export function house(
  b: Brush,
  y: number,
  w: number,
  h: number,
  wall: RGB,
  roof: RGB,
  hole: RGB,
  opts: { flat?: boolean; windows?: number; floors?: number } = {},
): void {
  const half = w / 2;
  b.slab([-half, y, -half, y - h, half, y - h, half, y], wall, { angle: Math.PI / 2, w: 7, len: 26, vary: 0.13 });
  // La luz viene de la derecha: la pared izquierda queda en sombra.
  b.dry(-half + w * 0.09, y - h / 2, h * 1.1, w * 0.18, Math.PI / 2, shade(wall, -0.25), 0.5);
  if (opts.flat) {
    b.slab([-half - 3, y - h, -half - 3, y - h - 7, half + 3, y - h - 7, half + 3, y - h], roof, { w: 4, len: 20 });
  } else {
    const rise = h * 0.42;
    b.slab([-half - w * 0.08, y - h + 2, -half * 0.45, y - h - rise, half * 0.45, y - h - rise, half + w * 0.08, y - h + 2], roof, {
      angle: Math.PI / 2, w: 5, len: 14, vary: 0.24,
    });
  }
  const floors = opts.floors ?? 1;
  const cols = opts.windows ?? 2;
  const ww = Math.min(w * 0.15, 11);
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const wx = -half + (w * (c + 0.5)) / cols;
      const wy = y - h + (h / floors) * (f + 0.38);
      const door = f === floors - 1 && c === 0;
      const hh = door ? y - wy + ww * 0.3 : ww * 1.5;
      b.blob([wx - ww / 2, wy, wx + ww / 2, wy, wx + ww / 2, wy + hh, wx - ww / 2, wy + hh], hole, 0.5);
      b.dab(wx, wy - 1.5, ww * 1.1, 2, 0, shade(wall, 0.45));
    }
  }
}

export function rock(b: Brush, y: number, w: number, h: number, color: RGB): void {
  const r = b.rng;
  const pts = [
    -w / 2, y, -w * 0.46, y - h * between(r, 0.3, 0.5), -w * 0.22, y - h * between(r, 0.75, 0.95),
    w * 0.08, y - h, w * 0.34, y - h * between(r, 0.6, 0.8), w / 2, y - h * 0.2, w / 2, y,
  ];
  b.slab(pts, color, { angle: -0.5, w: w * 0.1, len: w * 0.3, vary: 0.2, wobble: w * 0.03 });
  b.dry(w * 0.16, y - h * 0.72, w * 0.4, h * 0.22, 0.5, shade(color, 0.34), 0.7);
  b.dry(-w * 0.26, y - h * 0.3, h * 0.6, w * 0.2, 1.3, shade(color, -0.34), 0.55);
}

/** Franja de suelo: el filo que toca el pajaro y todo lo que sigue hacia el lector. */
export function* groundStrip(b: Brush, floor: number, edge: RGB, body: RGB, track: RGB | null): Painting {
  const W = b.width;
  const { ctx } = b;
  ctx.fillStyle = css(body);
  ctx.fillRect(0, floor, W, b.bottom - floor);
  // Cuanto mas abajo, mas cerca del lector: pinceladas mas largas y mas gordas.
  const layers = 15;
  for (let k = 0; k < layers; k++) {
    const t = (k + 0.5) / layers;
    const y = floor + 8 + Math.pow(t, 1.5) * (b.bottom - floor - 8);
    const size = 5 + t * 26;
    const count = Math.ceil(W / (size * 4.2));
    for (let i = 0; i < count; i++) {
      const x = b.rng() * W;
      const tone = vary(b.rng, mix(body, shade(body, -0.22), t), 0.16);
      const yy = y + between(b.rng, -1, 1) * size;
      if (yy - size < floor) continue;
      b.at(x, size * 9, () => b.dry(0, yy, size * between(b.rng, 4, 8), size, between(b.rng, -0.04, 0.04), tone, 0.55));
    }
    yield;
  }
  if (track) {
    // La huella: una banda clara que corre a la par del vuelo.
    for (let i = 0; i < 150; i++) {
      const x = b.rng() * W;
      const y = floor + 50 + between(b.rng, -13, 13);
      b.at(x, 90, () => b.dry(0, y, between(b.rng, 60, 130), 9, 0, vary(b.rng, track, 0.14), 0.6));
    }
    yield;
  }
  // El filo del suelo, claro y continuo.
  b.slab([-4, floor + 13, -4, floor - 1, W + 4, floor - 1, W + 4, floor + 13], edge, { w: 5, len: 36, count: 160, vary: 0.2 });
  for (let x = 0; x < W; x += 9) {
    b.at(x, 20, () => b.dry(0, floor + 13 + between(b.rng, -2, 3), 22, 5, between(b.rng, -0.1, 0.1), edge, 0.75));
  }
  yield;
}
