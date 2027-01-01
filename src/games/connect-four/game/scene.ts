import { DISC_R, HOLE_R } from "./constants";
import { drawDisc, edgeColor } from "./disc";
import { POST, type Layout } from "./layout";
import { COLS, ROWS, type Player } from "./logic";
import { blurred, layer, roundRect, seeded, type Ctx, type Layer } from "./paint";

/**
 * Lo que no se mueve: el living, la mesa y las dos caras del armazon. Se pinta una vez
 * por tamano de pantalla y despues solo se copia.
 */

/** Hacia donde cae la sombra por cada px de altura sobre la mesa. */
export const SHADOW_DX = 0.34;
export const SHADOW_DY = 0.3;

const TAU = Math.PI * 2;

// ---------- El living ----------

export function paintRoom(ctx: Ctx, L: Layout): void {
  const { w, h, horizon } = L;
  blurred(ctx, w, h, 16, (b) => paintFarRoom(b, L));
  paintTable(ctx, w, h, horizon);
  paintRackShadow(ctx, L);
  paintSpares(ctx, L);

  // La luz entra de la izquierda: el rincon opuesto queda un punto mas oscuro.
  const fall = ctx.createLinearGradient(0, 0, w, h);
  fall.addColorStop(0, "rgba(255,244,214,0.16)");
  fall.addColorStop(0.45, "rgba(255,244,214,0)");
  fall.addColorStop(1, "rgba(62,32,14,0.3)");
  ctx.fillStyle = fall;
  ctx.fillRect(0, 0, w, h);
}

/** Pared, ventana y sillon, fuera de foco. */
function paintFarRoom(ctx: Ctx, L: Layout): void {
  const { w, h, horizon, c } = L;
  const wall = ctx.createLinearGradient(0, 0, w, 0);
  wall.addColorStop(0, "#d8c7a6");
  wall.addColorStop(0.55, "#bda985");
  wall.addColorStop(1, "#9c8868");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);

  // Ventana con sol, a la izquierda.
  const ww = Math.max(w * 0.27, 190);
  const wx = w > 760 ? w * 0.035 : -ww * 0.34;
  const wh = Math.max(horizon * 0.66, 190);
  const wy = horizon * 0.05;
  ctx.fillStyle = "#f3ead6";
  ctx.fillRect(wx - 16, wy - 16, ww + 32, wh + 32);
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, "#d9eef8");
  sky.addColorStop(0.55, "#fffdf0");
  sky.addColorStop(1, "#e6f0c8");
  ctx.fillStyle = sky;
  ctx.fillRect(wx, wy, ww, wh);
  const rnd = seeded(11);
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = ["#a9c77c", "#86b06a", "#cfdf9b", "#f7f6c9"][Math.floor(rnd() * 4)];
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(wx + rnd() * ww, wy + wh * (0.55 + rnd() * 0.42), ww * (0.04 + rnd() * 0.08), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#efe4cc";
  ctx.fillRect(wx + ww / 2 - 6, wy, 12, wh);
  ctx.fillRect(wx, wy + wh * 0.46 - 6, ww, 12);
  // Cortina corrida a un costado.
  ctx.fillStyle = "#e9d7b2";
  ctx.fillRect(wx + ww * 0.9, 0, ww * 0.3, wy + wh + c * 0.8);
  ctx.fillStyle = "rgba(150,112,64,0.35)";
  for (let i = 0; i < 4; i++) ctx.fillRect(wx + ww * (0.93 + i * 0.075), 0, ww * 0.025, wy + wh + c * 0.8);

  // Cuadro en la pared, del otro lado.
  if (w > 760) {
    ctx.fillStyle = "#6d4b2c";
    ctx.fillRect(w * 0.82, horizon * 0.14, w * 0.12, horizon * 0.34);
    ctx.fillStyle = "#e7d3a8";
    ctx.fillRect(w * 0.83, horizon * 0.14 + w * 0.01, w * 0.1, horizon * 0.34 - w * 0.02);
    ctx.fillStyle = "#c8693e";
    ctx.beginPath();
    ctx.arc(w * 0.88, horizon * 0.29, w * 0.024, 0, TAU);
    ctx.fill();
  }

  // Sillon: el tono medio sobre el que se recortan las fichas.
  const top = horizon - Math.max(c * 3.5, h * 0.24);
  const sofa = ctx.createLinearGradient(0, top, 0, horizon);
  sofa.addColorStop(0, "#74937f");
  sofa.addColorStop(1, "#44604f");
  ctx.fillStyle = sofa;
  ctx.beginPath();
  roundRect(ctx, -w * 0.06, top, w * 1.12, h, c * 0.9);
  ctx.fill();
  ctx.strokeStyle = "rgba(28,48,38,0.55)";
  ctx.lineWidth = c * 0.14;
  ctx.beginPath();
  for (const k of [0.34, 0.68]) {
    ctx.moveTo(w * k, top + c * 0.3);
    ctx.lineTo(w * k, horizon);
  }
  ctx.stroke();
  // Almohadon.
  ctx.save();
  ctx.translate(w * 0.9, horizon - c * 1.3);
  ctx.rotate(0.22);
  ctx.fillStyle = "#d9a25c";
  ctx.beginPath();
  roundRect(ctx, -c * 1.3, -c * 1.2, c * 2.6, c * 2.6, c * 0.5);
  ctx.fill();
  ctx.restore();
}

/** Mesa de roble claro: tablones a lo ancho que se abren hacia el que mira. */
function paintTable(ctx: Ctx, w: number, h: number, y0: number): void {
  const depth = h - y0;
  const wood = ctx.createLinearGradient(0, y0, 0, h);
  wood.addColorStop(0, "#c9985c");
  wood.addColorStop(0.3, "#dcb07a");
  wood.addColorStop(1, "#c8935a");
  ctx.fillStyle = wood;
  ctx.fillRect(0, y0, w, depth);

  const rnd = seeded(7);
  // Veta: trazos largos, mas separados cuanto mas cerca.
  const lines = Math.round(70 + depth * 0.25);
  for (let i = 0; i < lines; i++) {
    const t = Math.pow(rnd(), 1.5);
    const y = y0 + 3 + t * depth;
    const x = -w * 0.1 + rnd() * w * 0.9;
    const len = w * (0.12 + rnd() * 0.5);
    const sway = (1 + t * 5) * (rnd() - 0.5) * 2;
    ctx.strokeStyle = rnd() > 0.35 ? "#8c5526" : "#f6d9a8";
    ctx.globalAlpha = 0.07 + rnd() * 0.13;
    ctx.lineWidth = 0.6 + t * 1.8 * rnd();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + len * 0.3, y + sway, x + len * 0.7, y - sway, x + len, y + sway * 0.4);
    ctx.stroke();
  }
  // Juntas entre tablones.
  for (const t of [0.13, 0.34, 0.68]) {
    const y = y0 + t * depth;
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = "#7a4a20";
    ctx.lineWidth = 0.8 + t * 1.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = "#ffe9c2";
    ctx.beginPath();
    ctx.moveTo(0, y + 1.5 + t);
    ctx.lineTo(w, y + 1.5 + t);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Brillo de la ventana en el barniz y canto de atras.
  const shine = ctx.createRadialGradient(w * 0.17, y0, 0, w * 0.17, y0, Math.max(w * 0.42, depth));
  shine.addColorStop(0, "rgba(255,250,228,0.62)");
  shine.addColorStop(1, "rgba(255,250,228,0)");
  ctx.fillStyle = shine;
  ctx.fillRect(0, y0, w, depth);
  ctx.fillStyle = "rgba(255,240,206,0.7)";
  ctx.fillRect(0, y0, w, 1.5);
  const under = ctx.createLinearGradient(0, y0 - 10, 0, y0);
  under.addColorStop(0, "rgba(20,28,20,0)");
  under.addColorStop(1, "rgba(20,28,20,0.35)");
  ctx.fillStyle = under;
  ctx.fillRect(0, y0 - 10, w, 10);
}

/** Las fichas de repuesto: una pila de cada color a los costados, si hay lugar. */
function paintSpares(ctx: Ctx, L: Layout): void {
  const r = L.c * DISC_R * 0.95;
  const gap = L.x - POST * L.c;
  if (gap > r * 3.4) {
    const y = Math.min(L.ground - L.c * 0.25, L.h - r * 1.75);
    stack(ctx, gap * 0.56, y, r, 0, 6);
    stack(ctx, gap * 0.56 - r * 1.6, y + r * 0.95, r, 0, 2);
    stack(ctx, L.w - gap * 0.52, y, r, 1, 5);
    stack(ctx, L.w - gap * 0.52 + r * 1.3, y + r * 1.05, r, 1, 3);
  } else if (L.h - L.ground > L.c * 2.6) {
    const y = L.h - Math.min(L.c * 1.1, (L.h - L.ground) * 0.35);
    stack(ctx, L.c * 1.2, y, r * 1.1, 0, 4);
    stack(ctx, L.w - L.c * 1.3, y - r * 0.5, r * 1.1, 1, 3);
  }
}

function stack(ctx: Ctx, x: number, y: number, r: number, player: Player, n: number): void {
  const t = r * 0.3;
  ctx.save();
  ctx.translate(x + r * 0.5 + n * t * 0.35, y + r * 0.18);
  ctx.scale(1, 0.34);
  const sh = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.7);
  sh.addColorStop(0, "rgba(70,36,10,0.55)");
  sh.addColorStop(1, "rgba(70,36,10,0)");
  ctx.fillStyle = sh;
  ctx.fillRect(-r * 2, -r * 2, r * 4, r * 4);
  ctx.restore();
  for (let i = 0; i < n; i++) {
    const dx = Math.sin(i * 2.3 + x) * r * 0.07;
    lyingDisc(ctx, x + dx, y - i * t, r, player, 0.34, t);
  }
}

/**
 * Ficha acostada en la mesa: `squash` es cuanto se ve de la cara (1 = de frente). Con
 * `sprite` copia la ficha ya dibujada en vez de pintarla (las que se mueven).
 */
export function lyingDisc(
  ctx: Ctx, x: number, y: number, r: number, player: Player, squash: number, thick: number,
  spin = 0, sprite: HTMLCanvasElement | null = null,
): void {
  ctx.save();
  ctx.translate(x, y);
  if (thick > 0.3) {
    ctx.fillStyle = edgeColor(player);
    ctx.beginPath();
    ctx.ellipse(0, thick, r, r * squash, 0, 0, Math.PI);
    ctx.lineTo(-r, 0);
    ctx.ellipse(0, 0, r, r * squash, 0, Math.PI, TAU, true);
    ctx.fill();
  }
  ctx.scale(1, squash);
  ctx.rotate(spin);
  if (sprite) ctx.drawImage(sprite, -r - 1, -r - 1, r * 2 + 2, r * 2 + 2);
  else drawDisc(ctx, player, r);
  ctx.restore();
}

/** Sombra del armazon sobre la mesa, con un redondel de sol por agujero. */
function paintRackShadow(ctx: Ctx, L: Layout): void {
  const { w, h, c, ground } = L;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, L.horizon + 1, w, h);
  ctx.clip();
  blurred(ctx, w, h, 4, (b) => {
    b.transform(1, 0, -SHADOW_DX, -SHADOW_DY, SHADOW_DX * ground, ground + SHADOW_DY * ground);
    b.fillStyle = "rgba(66,34,12,0.5)";
    b.beginPath();
    roundRect(b, L.x, L.y, L.pw, L.ph + L.baseH, c * 0.3);
    for (let r = 0; r < ROWS; r++) {
      for (let col = 0; col < COLS; col++) {
        const x = L.ox + col * c;
        const y = L.oy + r * c;
        b.moveTo(x + c * HOLE_R * 0.92, y);
        b.arc(x, y, c * HOLE_R * 0.92, 0, TAU, true);
      }
    }
    b.fill("evenodd");
    b.beginPath();
    b.rect(L.x - POST * c, L.y, POST * c, ground - L.y);
    b.rect(L.x + L.pw, L.y, POST * c, ground - L.y);
    b.fill();
  });
  // Contacto de las patas.
  for (const x of [L.x - (POST * c) / 2, L.x + L.pw + (POST * c) / 2]) {
    ctx.save();
    ctx.translate(x + c * 0.1, ground + c * 0.05);
    ctx.scale(1, 0.3);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, c * 0.7);
    g.addColorStop(0, "rgba(50,24,6,0.75)");
    g.addColorStop(1, "rgba(50,24,6,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-c, -c, c * 2, c * 2);
    ctx.restore();
  }
  ctx.restore();
}

// ---------- El armazon ----------

export interface Rack {
  /** Pared de atras: se ve por los agujeros vacios. */
  back: Layer;
  /** Pared de adelante, con agujeros de verdad. */
  front: Layer;
  /** La traba de la base, que se corre para soltar las fichas. */
  latch: Layer;
  /** Esquina de las capas `back` / `front` en pantalla. */
  x: number;
  y: number;
  w: number;
  h: number;
  latchW: number;
  latchH: number;
}

export function buildRack(L: Layout, dpr: number): Rack {
  const { c } = L;
  const pad = c * 0.35;
  const x = L.x - pad;
  const y = L.y - pad * 0.4;
  const w = L.pw + pad * 2;
  const h = L.ground - y + c * 0.12;
  const back = layer(w, h, dpr);
  const front = layer(w, h, dpr);
  back.ctx.translate(-x, -y);
  front.ctx.translate(-x, -y);
  paintBack(back.ctx, L);
  paintFront(front.ctx, L);

  const latchW = L.pw + c * 0.5;
  const latchH = L.baseH * 0.56;
  const latch = layer(latchW, latchH, dpr);
  paintLatch(latch.ctx, latchW, latchH, c);
  return { back, front, latch, x, y, w, h, latchW, latchH };
}

function paintBack(ctx: Ctx, L: Layout): void {
  const { c } = L;
  ctx.fillStyle = "#123a86";
  ctx.beginPath();
  roundRect(ctx, L.x + 1, L.y + 1, L.pw - 2, L.ph + L.baseH - 2, c * 0.3);
  ctx.fill();
  for (let r = 0; r < ROWS; r++) {
    for (let col = 0; col < COLS; col++) {
      const x = L.ox + col * c;
      const y = L.oy + r * c;
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.arc(x, y, c * HOLE_R * 0.82, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      // Sombra propia adentro del armazon: la casilla vacia queda en tono medio.
      const g = ctx.createRadialGradient(x + c * 0.07, y + c * 0.09, c * 0.1, x, y, c * HOLE_R);
      g.addColorStop(0, "rgba(10,34,76,0.2)");
      g.addColorStop(1, "rgba(8,26,64,0.62)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, c * HOLE_R * 0.84, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(118,170,246,0.5)";
      ctx.lineWidth = c * 0.016;
      ctx.beginPath();
      ctx.arc(x, y, c * HOLE_R * 0.83, 0.1, Math.PI * 0.75);
      ctx.stroke();
    }
  }
}

function paintFront(ctx: Ctx, L: Layout): void {
  const { c } = L;
  const H = L.ph + L.baseH;
  for (const side of [-1, 1]) paintPost(ctx, L, side);

  // Cuerpo.
  const body = ctx.createLinearGradient(L.x, L.y, L.x + L.pw * 0.75, L.y + H);
  body.addColorStop(0, "#3f8bf0");
  body.addColorStop(0.45, "#1f66d6");
  body.addColorStop(1, "#124aa6");
  ctx.fillStyle = body;
  ctx.beginPath();
  roundRect(ctx, L.x, L.y, L.pw, H, c * 0.3);
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Reflejo ancho de la ventana.
  const sheen = ctx.createLinearGradient(L.x, L.y, L.x + L.pw, L.y + H * 0.7);
  sheen.addColorStop(0.06, "rgba(255,255,255,0)");
  sheen.addColorStop(0.2, "rgba(255,255,255,0.2)");
  sheen.addColorStop(0.27, "rgba(255,255,255,0.05)");
  sheen.addColorStop(0.31, "rgba(255,255,255,0.15)");
  sheen.addColorStop(0.36, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(L.x, L.y, L.pw, H);
  // Guias entre columnas.
  for (let i = 1; i < COLS; i++) {
    const x = L.ox + (i - 0.5) * c;
    ctx.fillStyle = "rgba(6,30,86,0.35)";
    ctx.fillRect(x - c * 0.012, L.y + c * 0.22, c * 0.024, L.ph - c * 0.3);
    ctx.fillStyle = "rgba(160,205,255,0.35)";
    ctx.fillRect(x + c * 0.012, L.y + c * 0.22, c * 0.014, L.ph - c * 0.3);
  }
  // Ranura de arriba: un rebaje por columna.
  for (let i = 0; i < COLS; i++) {
    const x = L.ox + i * c;
    ctx.fillStyle = "rgba(6,28,80,0.55)";
    ctx.beginPath();
    roundRect(ctx, x - c * 0.42, L.y - c * 0.1, c * 0.84, c * 0.17, c * 0.07);
    ctx.fill();
    ctx.fillStyle = "rgba(170,210,255,0.5)";
    ctx.fillRect(x - c * 0.36, L.y + c * 0.07, c * 0.72, c * 0.016);
  }
  ctx.restore();

  // Cantos del panel.
  const edge = ctx.createLinearGradient(L.x, L.y, L.x + L.pw, L.y + H);
  edge.addColorStop(0, "rgba(214,234,255,0.95)");
  edge.addColorStop(0.5, "rgba(120,170,240,0.25)");
  edge.addColorStop(1, "rgba(4,22,66,0.85)");
  ctx.strokeStyle = edge;
  ctx.lineWidth = c * 0.05;
  ctx.beginPath();
  roundRect(ctx, L.x + c * 0.03, L.y + c * 0.03, L.pw - c * 0.06, H - c * 0.06, c * 0.27);
  ctx.stroke();

  for (let r = 0; r < ROWS; r++) {
    for (let col = 0; col < COLS; col++) paintHole(ctx, L.ox + col * c, L.oy + r * c, c);
  }
}

/** Agujero con labio moldeado, pared con espesor y sombra sobre lo que pasa atras. */
function paintHole(ctx: Ctx, x: number, y: number, c: number): void {
  const r = c * HOLE_R;
  const lip = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  lip.addColorStop(0.08, "#8fc0ff");
  lip.addColorStop(0.5, "#2468d4");
  lip.addColorStop(0.92, "#0a3584");
  ctx.fillStyle = lip;
  ctx.beginPath();
  ctx.arc(x, y, r + c * 0.055, 0, TAU);
  ctx.fill();

  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.clip();
  // Sombra del labio, arriba a la izquierda.
  ctx.fillStyle = "rgba(4,16,48,0.42)";
  ctx.beginPath();
  ctx.arc(x, y, r + 1, 0, TAU);
  ctx.arc(x + c * 0.03, y + c * 0.042, r, 0, TAU, true);
  ctx.fill("evenodd");
  // Pared iluminada, abajo a la derecha.
  ctx.fillStyle = "#5fa2fb";
  ctx.beginPath();
  ctx.arc(x, y, r + 1, 0, TAU);
  ctx.arc(x - c * 0.014, y - c * 0.02, r, 0, TAU, true);
  ctx.fill("evenodd");
  ctx.restore();
}

function paintPost(ctx: Ctx, L: Layout, side: number): void {
  const { c } = L;
  const w = POST * c;
  const x = side < 0 ? L.x - w : L.x + L.pw;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, "#5a9ef8");
  g.addColorStop(0.35, "#1e62cf");
  g.addColorStop(1, "#0d3a8e");
  ctx.fillStyle = g;
  ctx.beginPath();
  roundRect(ctx, x, L.y + c * 0.12, w, L.ground - L.y - c * 0.12, c * 0.1);
  ctx.fill();
  // Pie.
  const fx = x - c * 0.07;
  const fw = w + c * 0.14;
  const fh = c * 0.24;
  const foot = ctx.createLinearGradient(0, L.ground - fh, 0, L.ground);
  foot.addColorStop(0, "#4a92f4");
  foot.addColorStop(0.3, "#1c5fcc");
  foot.addColorStop(1, "#0b327c");
  ctx.fillStyle = foot;
  ctx.beginPath();
  roundRect(ctx, fx, L.ground - fh + c * 0.06, fw, fh, c * 0.08);
  ctx.fill();
}

/** Traba: una regla de plastico claro con la uña estriada en la punta. */
function paintLatch(ctx: Ctx, w: number, h: number, c: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#fffaf0");
  g.addColorStop(0.5, "#ece2cc");
  g.addColorStop(1, "#bfae8c");
  ctx.fillStyle = g;
  ctx.beginPath();
  roundRect(ctx, 0.5, 0.5, w - 1, h - 1, h * 0.35);
  ctx.fill();
  ctx.fillStyle = "rgba(96,72,34,0.45)";
  for (let i = 0; i < 4; i++) ctx.fillRect(w - c * 0.14 - i * c * 0.075, h * 0.2, c * 0.03, h * 0.6);
}
