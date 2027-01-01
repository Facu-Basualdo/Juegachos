import {
  FONT, R_BEZEL_IN, R_BEZEL_OUT, R_COLLAR, R_INNER, R_OUTER, R_PLATE, R_SUB, SUB_RADIUS, TAU, W_INNER, W_OUTER,
} from "./constants";
import {
  BRASS, BRASS_DARK, BRASS_LIT, BRASS_MID, ENAMEL, ENAMEL_DEEP, ENAMEL_LIT, INK, STEEL, STEEL_LIT,
} from "./palette";

/** Piezas fijas de la esfera, horneadas una vez por tamanio de pantalla. */
export interface DialArt {
  /** Lado de `dial` en unidades. */
  dialSize: number;
  dial: HTMLCanvasElement;
  /** Chapa que tapa una subesfera cerrada. */
  cover: HTMLCanvasElement;
  coverSize: number;
  /** Aro grabado que tapa el carril de adentro hasta la doble esfera. */
  innerCover: HTMLCanvasElement;
  innerCoverSize: number;
  handOuter: HTMLCanvasElement;
  handInner: HTMLCanvasElement;
  shadowOuter: HTMLCanvasElement;
  shadowInner: HTMLCanvasElement;
  handSize: number;
  collar: HTMLCanvasElement;
  collarSize: number;
}

const NUMERALS = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
/** Angulos de las cinco subesferas: rubi, pendulo, soneria, retrograda y luna. */
export const SUB_ANGLES = [-90, -18, 54, 126, 198].map((d) => (d * Math.PI) / 180);

function surface(size: number, px: number, paint: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = Math.max(4, Math.ceil(size * px));
  const ctx = c.getContext("2d")!;
  ctx.scale(c.width / size, c.width / size);
  ctx.translate(size / 2, size / 2);
  paint(ctx);
  return c;
}

function annulus(ctx: CanvasRenderingContext2D, inner: number, outer: number): void {
  ctx.beginPath();
  ctx.arc(0, 0, outer, 0, TAU);
  ctx.arc(0, 0, inner, 0, TAU, true);
  ctx.closePath();
}

function circle(ctx: CanvasRenderingContext2D, r: number, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
}

/** Laton cepillado: reflejos en abanico, el mas fuerte arriba a la izquierda. */
function brushed(ctx: CanvasRenderingContext2D): CanvasGradient {
  const g = ctx.createConicGradient(Math.PI * 0.25, 0, 0);
  g.addColorStop(0, BRASS_DARK);
  g.addColorStop(0.12, BRASS_MID);
  g.addColorStop(0.22, "#6b4c22");
  g.addColorStop(0.36, BRASS);
  g.addColorStop(0.5, BRASS_LIT);
  g.addColorStop(0.6, BRASS);
  g.addColorStop(0.75, BRASS_MID);
  g.addColorStop(0.84, "#a67c40");
  g.addColorStop(1, BRASS_DARK);
  return g;
}

function groove(ctx: CanvasRenderingContext2D, r: number, w: number): void {
  annulus(ctx, r - w / 2 - 4, r + w / 2 + 4);
  ctx.fillStyle = brushed(ctx);
  ctx.fill();
  circle(ctx, r - w / 2 - 4, INK, 1);
  circle(ctx, r + w / 2 + 4, INK, 1);
  annulus(ctx, r - w / 2, r + w / 2);
  const g = ctx.createRadialGradient(0, 0, r - w / 2, 0, 0, r + w / 2);
  g.addColorStop(0, "#0b1730");
  g.addColorStop(0.5, "#0e1e40");
  g.addColorStop(1, "#040915");
  ctx.fillStyle = g;
  ctx.fill();
  // Graduacion: 60 marcas, las de las horas mas largas.
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    const major = i % 5 === 0;
    const len = w * (major ? 0.34 : 0.16);
    ctx.strokeStyle = major ? "rgba(198,154,82,0.75)" : "rgba(198,154,82,0.34)";
    ctx.lineWidth = major ? 1.8 : 0.9;
    for (const [r0, sign] of [[r + w / 2 - 2, -1], [r - w / 2 + 2, 1]] as const) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * (r0 + sign * len * (sign < 0 ? 1 : 0.45)), Math.sin(a) * (r0 + sign * len * (sign < 0 ? 1 : 0.45)));
      ctx.stroke();
    }
  }
}

/** Guilloche: circulos descentrados que se cruzan, como los de un torno de rosas. */
function guilloche(ctx: CanvasRenderingContext2D, inner: number, outer: number, count: number, alpha: number): void {
  ctx.save();
  annulus(ctx, inner, outer);
  ctx.clip();
  ctx.lineWidth = 0.6;
  const mid = (inner + outer) / 2;
  const half = (outer - inner) / 2;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU;
    ctx.strokeStyle = i % 2 ? `rgba(150,185,240,${alpha})` : `rgba(3,8,22,${alpha * 1.5})`;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * half, Math.sin(a) * half, mid, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function paintDial(ctx: CanvasRenderingContext2D): void {
  // Sombra de la caja sobre el tren de ruedas.
  const shade = ctx.createRadialGradient(5, 8, R_BEZEL_OUT - 8, 5, 8, R_BEZEL_OUT + 20);
  shade.addColorStop(0, "rgba(1,3,10,0.8)");
  shade.addColorStop(1, "rgba(1,3,10,0)");
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(5, 8, R_BEZEL_OUT + 20, 0, TAU);
  ctx.fill();

  // Bisel con numerales grabados.
  annulus(ctx, R_BEZEL_IN - 2, R_BEZEL_OUT);
  ctx.fillStyle = brushed(ctx);
  ctx.fill();
  circle(ctx, R_BEZEL_OUT - 1, "rgba(255,238,200,0.55)", 1.4);
  circle(ctx, R_BEZEL_OUT - 3.5, "rgba(40,24,6,0.6)", 1);
  circle(ctx, R_BEZEL_IN + 1.5, "rgba(40,24,6,0.7)", 1.2);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 17px ${FONT}`;
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU - Math.PI / 2;
    ctx.save();
    ctx.rotate(a + Math.PI / 2);
    ctx.translate(0, -(R_BEZEL_IN + R_BEZEL_OUT) / 2);
    if (i % 5 === 0) {
      // De las IV a las VIII se graban al reves para leerse de pie.
      const k = i / 5;
      if (k > 3 && k < 9) ctx.rotate(Math.PI);
      ctx.fillStyle = "rgba(255,240,205,0.45)";
      ctx.fillText(NUMERALS[k], 0.8, 1.8);
      ctx.fillStyle = "#2b1b08";
      ctx.fillText(NUMERALS[k], 0, 0.9);
    } else if (i % 5 === 2 || i % 5 === 3) {
      ctx.fillStyle = "rgba(43,27,8,0.6)";
      ctx.fillRect(-0.7, -6, 1.4, 12);
    }
    ctx.restore();
  }

  // Campo de esmalte.
  const field = ctx.createRadialGradient(-70, -90, 20, 0, 0, R_OUTER);
  field.addColorStop(0, ENAMEL_LIT);
  field.addColorStop(0.5, ENAMEL);
  field.addColorStop(1, ENAMEL_DEEP);
  ctx.fillStyle = field;
  ctx.beginPath();
  ctx.arc(0, 0, R_BEZEL_IN - 2, 0, TAU);
  ctx.fill();
  guilloche(ctx, R_INNER + W_INNER / 2 + 4, R_OUTER - W_OUTER / 2 - 4, 120, 0.13);

  groove(ctx, R_OUTER, W_OUTER);
  groove(ctx, R_INNER, W_INNER);

  // Estrellas de laton incrustadas entre las subesferas.
  for (const base of SUB_ANGLES) {
    const a = base + TAU / 10;
    star(ctx, Math.cos(a) * R_SUB, Math.sin(a) * R_SUB, 7, "rgba(198,154,82,0.6)");
    for (const [da, dr] of [[0.11, 14], [-0.12, -11], [0.08, -18]] as const) {
      star(ctx, Math.cos(a + da) * (R_SUB + dr), Math.sin(a + da) * (R_SUB + dr), 2.6, "rgba(198,154,82,0.45)");
    }
  }

  // Cajas de las subesferas.
  for (const a of SUB_ANGLES) {
    ctx.save();
    ctx.translate(Math.cos(a) * R_SUB, Math.sin(a) * R_SUB);
    annulus(ctx, SUB_RADIUS - 3, SUB_RADIUS + 1.5);
    ctx.fillStyle = brushed(ctx);
    ctx.fill();
    const well = ctx.createRadialGradient(0, 0, 4, 0, 0, SUB_RADIUS - 3);
    well.addColorStop(0, "#14274d");
    well.addColorStop(0.8, "#0a1530");
    well.addColorStop(1, "#040814");
    ctx.fillStyle = well;
    ctx.beginPath();
    ctx.arc(0, 0, SUB_RADIUS - 3, 0, TAU);
    ctx.fill();
    circle(ctx, SUB_RADIUS + 1.5, INK, 0.9);
    ctx.restore();
  }

  // Plato central, hundido, para el puntaje.
  const plate = ctx.createRadialGradient(-26, -34, 6, 0, 0, R_PLATE);
  plate.addColorStop(0, "#16305f");
  plate.addColorStop(0.7, "#0b1a3a");
  plate.addColorStop(1, "#050b1b");
  ctx.fillStyle = plate;
  ctx.beginPath();
  ctx.arc(0, 0, R_COLLAR + 6, 0, TAU);
  ctx.fill();
  guilloche(ctx, 46, R_PLATE, 72, 0.1);
  circle(ctx, 46, "rgba(198,154,82,0.22)", 0.8);
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const k = i % 2 ? r * 0.3 : r;
    ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  ctx.closePath();
  ctx.fill();
}

function paintCover(ctx: CanvasRenderingContext2D): void {
  const r = SUB_RADIUS - 3;
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, "#a98448");
  g.addColorStop(0.5, "#6d4f25");
  g.addColorStop(1, "#3a2812");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    ctx.strokeStyle = i % 2 ? "rgba(255,230,175,0.2)" : "rgba(25,14,2,0.35)";
    ctx.beginPath();
    ctx.arc((Math.cos(a) * r) / 2, (Math.sin(a) * r) / 2, r / 2, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
  circle(ctx, r - 0.8, "rgba(255,232,180,0.4)", 1);
  ctx.fillStyle = STEEL;
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-2.6, -1.4);
  ctx.lineTo(2.6, 1.4);
  ctx.stroke();
}

function paintInnerCover(ctx: CanvasRenderingContext2D): void {
  const a = R_INNER - W_INNER / 2 - 4;
  const b = R_INNER + W_INNER / 2 + 4;
  annulus(ctx, a, b);
  const g = ctx.createRadialGradient(-50, -70, 30, 0, 0, b);
  g.addColorStop(0, "#1a3568");
  g.addColorStop(1, "#0b1a3b");
  ctx.fillStyle = g;
  ctx.fill();
  guilloche(ctx, a, b, 90, 0.16);
  circle(ctx, b - 1, "rgba(198,154,82,0.55)", 1.2);
  circle(ctx, a + 1, "rgba(198,154,82,0.4)", 1);
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * TAU;
    star(ctx, Math.cos(t) * R_INNER, Math.sin(t) * R_INNER, i % 3 ? 3 : 5.5, "rgba(198,154,82,0.5)");
  }
}

/** Aguja apuntando a +x. La parte que cruza el carril es recta y fina: ahi se lee el toque. */
function handPath(ctx: CanvasRenderingContext2D, ring: number, width: number): void {
  const inner = ring - width / 2;
  const tip = ring + width / 2 + 5;
  const start = R_COLLAR - 2;
  ctx.beginPath();
  ctx.moveTo(start, -6);
  const neck = Math.max(start + 6, inner - 8);
  ctx.quadraticCurveTo((start + neck) / 2, -3.4, neck, -2.9);
  ctx.lineTo(tip - 6, -2.9);
  ctx.lineTo(tip, 0);
  ctx.lineTo(tip - 6, 2.9);
  ctx.lineTo(neck, 2.9);
  ctx.quadraticCurveTo((start + neck) / 2, 3.4, start, 6);
  ctx.closePath();
}

function paintHand(ctx: CanvasRenderingContext2D, ring: number, width: number): void {
  const eye = ring === R_OUTER ? 176 : 0;
  ctx.lineJoin = "round";
  if (eye) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8.4;
    ctx.beginPath();
    ctx.arc(eye, 0, 9, 0, TAU);
    ctx.stroke();
  }
  handPath(ctx, ring, width);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  const g = ctx.createLinearGradient(0, -5, 0, 5);
  g.addColorStop(0, "#fff0c6");
  g.addColorStop(0.5, "#eec272");
  g.addColorStop(1, "#a3762f");
  ctx.fillStyle = g;
  ctx.fill();
  if (eye) {
    ctx.strokeStyle = g;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.arc(eye, 0, 9, 0, TAU);
    ctx.stroke();
  }
}

function paintHandShadow(ctx: CanvasRenderingContext2D, ring: number, width: number): void {
  ctx.strokeStyle = ctx.fillStyle = "rgba(0,2,8,0.5)";
  handPath(ctx, ring, width);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.stroke();
  if (ring === R_OUTER) {
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(176, 0, 9, 0, TAU);
    ctx.stroke();
  }
}

function paintCollar(ctx: CanvasRenderingContext2D): void {
  annulus(ctx, R_PLATE, R_COLLAR);
  ctx.fillStyle = BRASS_MID;
  ctx.fill();
  circle(ctx, R_COLLAR, INK, 1.4);
  circle(ctx, R_PLATE, INK, 1.4);
  circle(ctx, R_COLLAR - 1.6, "rgba(255,232,180,0.6)", 1);
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    ctx.strokeStyle = "rgba(35,20,4,0.6)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (R_PLATE + 2), Math.sin(a) * (R_PLATE + 2));
    ctx.lineTo(Math.cos(a) * (R_PLATE + 5), Math.sin(a) * (R_PLATE + 5));
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + TAU / 12;
    ctx.fillStyle = STEEL_LIT;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (R_PLATE + 5.4), Math.sin(a) * (R_PLATE + 5.4), 2.3, 0, TAU);
    ctx.fill();
  }
}

export function bakeDial(px: number): DialArt {
  const dialSize = (R_BEZEL_OUT + 24) * 2;
  const coverSize = SUB_RADIUS * 2 + 2;
  const innerCoverSize = (R_INNER + W_INNER) * 2;
  const handSize = (R_OUTER + W_OUTER) * 2;
  const collarSize = (R_COLLAR + 3) * 2;
  return {
    dialSize, coverSize, innerCoverSize, handSize, collarSize,
    dial: surface(dialSize, px, paintDial),
    cover: surface(coverSize, px, paintCover),
    innerCover: surface(innerCoverSize, px, paintInnerCover),
    handOuter: surface(handSize, px, (c) => paintHand(c, R_OUTER, W_OUTER)),
    handInner: surface(handSize, px, (c) => paintHand(c, R_INNER, W_INNER)),
    shadowOuter: surface(handSize, px, (c) => paintHandShadow(c, R_OUTER, W_OUTER)),
    shadowInner: surface(handSize, px, (c) => paintHandShadow(c, R_INNER, W_INNER)),
    collar: surface(collarSize, px, paintCollar),
  };
}
