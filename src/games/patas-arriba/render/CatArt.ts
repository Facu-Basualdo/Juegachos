import { C } from "./palette";

/**
 * El gato, dibujado por codigo. Se dibuja UNA vez por pose y tamano en una hoja de
 * sprites (`CatSheet`); durante la partida solo se copian cuadros.
 *
 * Coordenadas locales: origen en el piso, debajo del medio del cuerpo; mira a la
 * derecha; y negativa es arriba. Mide unos 66 x 44 px logicos.
 */
export const RUN_FRAMES = 12;
export const SIT_FRAMES = 8;

/** Cuadros de la hoja, en orden. */
export const F_RUN = 0;
export const F_LEAP = RUN_FRAMES;
export const F_BALL = F_LEAP + 1;
export const F_FALL = F_BALL + 1;
export const F_HURT = F_FALL + 1;
export const F_SIT = F_HURT + 1;
export const FRAME_COUNT = F_SIT + SIT_FRAMES;

/** La hoja va en grilla: una tira larga se pasaria del ancho maximo de algunos celulares. */
export const SHEET_COLS = 6;

/** Celda de la hoja (px logicos) y donde cae el origen adentro. */
export const CELL_W = 104;
export const CELL_H = 80;
const OX = 54;
const OY = 62;

interface Colors {
  coat: string;
  far: string;
  white: string;
  eye: string;
  collar: string;
  bell: string;
  nose: string;
}

const COAT: Colors = {
  coat: "#201733",
  far: "#130d22",
  white: "#fff4dc",
  eye: "#ffcf3f",
  collar: C.me,
  bell: "#ffd34d",
  nose: "#ff8fa0",
};

const TAU = Math.PI * 2;

/** Pie de una pata a lo largo del ciclo: apoyada va para atras, levantada vuelve. */
function foot(p: number, reach: number, lift: number, out: [number, number]): [number, number] {
  const t = p - Math.floor(p);
  const STANCE = 0.42;
  if (t < STANCE) {
    out[0] = reach * (1 - (2 * t) / STANCE);
    out[1] = 0;
  } else {
    const s = (t - STANCE) / (1 - STANCE);
    const e = s * s * (3 - 2 * s);
    out[0] = reach * (2 * e - 1);
    out[1] = -lift * Math.sin(Math.PI * s) ** 0.8;
  }
  return out;
}

/** Pata de dos huesos: `bend` dice para que lado se dobla. */
function leg(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  fx: number,
  fy: number,
  bone: number,
  bend: number,
  color: string,
  paw: string,
  width: number,
): void {
  let dx = fx - hx;
  let dy = fy - hy;
  let d = Math.hypot(dx, dy) || 1;
  const max = bone * 2 - 0.4;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    fx = hx + dx;
    fy = hy + dy;
    d = max;
  }
  const h = Math.sqrt(Math.max(0, bone * bone - (d * d) / 4));
  const kx = hx + dx / 2 + (-dy / d) * h * bend;
  const ky = hy + dy / 2 + (dx / d) * h * bend;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = width * 1.5;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo((hx + kx * 2) / 3, (hy + ky * 2) / 3);
  ctx.stroke();
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.quadraticCurveTo(kx, ky, fx - 0.5, fy - 2.4);
  ctx.stroke();
  ctx.fillStyle = paw;
  ctx.beginPath();
  ctx.ellipse(fx + 1.4, fy - 2.2, 4, 2.5, 0, 0, TAU);
  ctx.fill();
}

function head(ctx: CanvasRenderingContext2D, x: number, y: number, tilt: number, c: Colors, mood: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  // Orejas
  ctx.fillStyle = c.far;
  ctx.beginPath();
  ctx.moveTo(-0.5, -6);
  ctx.lineTo(3.4, -15.5);
  ctx.lineTo(7, -5);
  ctx.fill();
  ctx.fillStyle = c.coat;
  ctx.beginPath();
  ctx.moveTo(-8.4, -3);
  ctx.quadraticCurveTo(-7.4, -10, -5.6, -15.8);
  ctx.quadraticCurveTo(-1.6, -12, 1.4, -7);
  ctx.fill();
  ctx.fillStyle = "#7b4560";
  ctx.beginPath();
  ctx.moveTo(-6, -7);
  ctx.lineTo(-5, -12.6);
  ctx.lineTo(-1.8, -8);
  ctx.fill();
  // Craneo y hocico
  ctx.fillStyle = c.coat;
  ctx.beginPath();
  ctx.ellipse(0, 0, 9.2, 8.4, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = c.white;
  ctx.beginPath();
  ctx.ellipse(6.4, 3.3, 4.2, 3.2, 0.15, 0, TAU);
  ctx.fill();
  ctx.fillStyle = c.nose;
  ctx.beginPath();
  ctx.ellipse(9.8, 1.5, 1.5, 1.1, 0, 0, TAU);
  ctx.fill();
  // Ojo
  if (mood === 2) {
    ctx.strokeStyle = c.white;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(1, -3.6);
    ctx.lineTo(5.4, 0.6);
    ctx.moveTo(5.4, -3.6);
    ctx.lineTo(1, 0.6);
    ctx.stroke();
  } else if (mood === 1) {
    ctx.strokeStyle = c.eye;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(3.4, -2.6, 2.6, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else {
    ctx.fillStyle = c.eye;
    ctx.beginPath();
    ctx.ellipse(3.4, -1.6, 2.9, 3.2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#120a1c";
    ctx.beginPath();
    ctx.ellipse(4.3, -1.6, 1.25, 2.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(3.2, -2.9, 0.8, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function tail(ctx: CanvasRenderingContext2D, x: number, y: number, c: Colors, pts: number[]): void {
  ctx.strokeStyle = c.coat;
  ctx.lineCap = "round";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + pts[0], y + pts[1], x + pts[2], y + pts[3], x + pts[4], y + pts[5]);
  ctx.stroke();
  ctx.fillStyle = c.white;
  ctx.beginPath();
  ctx.arc(x + pts[4], y + pts[5], 2.7, 0, TAU);
  ctx.fill();
}

/** Tronco: cadera (hx, hy), pecho (cx, cy), `arch` levanta el lomo. */
function torso(ctx: CanvasRenderingContext2D, hx: number, hy: number, cx: number, cy: number, arch: number, c: Colors): void {
  ctx.fillStyle = c.coat;
  ctx.beginPath();
  ctx.moveTo(cx + 5, cy - 9);
  ctx.bezierCurveTo(cx - 6, cy - 9 - arch, hx + 8, hy - 10 - arch, hx - 1, hy - 8.4);
  ctx.bezierCurveTo(hx - 9, hy - 7, hx - 11, hy + 3, hx - 5, hy + 7.6);
  ctx.bezierCurveTo(hx + 4, hy + 9, hx + 7, hy + 4.5 - arch * 0.7, (hx + cx) / 2, (hy + cy) / 2 + 5.4 - arch * 0.8);
  ctx.bezierCurveTo(cx - 6, cy + 7 - arch * 0.3, cx - 1, cy + 9.4, cx + 4, cy + 8);
  ctx.bezierCurveTo(cx + 11, cy + 5, cx + 12, cy - 4, cx + 5, cy - 9);
  ctx.fill();
  // Pechera
  ctx.fillStyle = c.white;
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy + 2.4, 3.6, 5, -0.5, 0, TAU);
  ctx.fill();
}

function collar(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, c: Colors): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = c.collar;
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-6, -3.4);
  ctx.quadraticCurveTo(0, 1.4, 5.4, 3);
  ctx.stroke();
  ctx.fillStyle = c.bell;
  ctx.beginPath();
  ctx.arc(5.2, 5.6, 2.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function neck(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, c: Colors): void {
  ctx.strokeStyle = c.coat;
  ctx.lineCap = "round";
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
}

const tmp: [number, number] = [0, 0];

function drawRun(ctx: CanvasRenderingContext2D, p: number, c: Colors): void {
  // ext = 1 estirado (patas afuera), -1 recogido (patas juntas debajo).
  const ext = Math.cos(TAU * (p - 0.02));
  const bob = Math.sin(TAU * (p + 0.12)) * 2;
  const hx = -13 - ext * 2.6;
  const cx = 12 + ext * 2.8;
  const hy = -21 + bob * 0.8;
  const cy = -21.5 - bob;
  const arch = 1.6 - ext * 3.6;

  const legAt = (ph: number, ox: number, oy: number, reach: number, lift: number, bone: number, bend: number, near: boolean): void => {
    foot(p + ph, reach, lift, tmp);
    leg(ctx, ox, oy, ox + tmp[0], tmp[1], bone, bend, near ? c.coat : c.far, near ? c.white : "#b9a9b4", near ? 5 : 4.6);
  };
  tail(ctx, hx - 6, hy - 4, c, [-10, -3 + ext * 2, -14, -12 - ext * 3, -24, -12 + Math.sin(TAU * p + 1) * 4]);
  legAt(0.56, hx + 2, hy + 2, 15, 9, 11.6, 1, false);
  legAt(0.02, cx + 1, cy + 4, 15, 10, 10.8, -1, false);
  torso(ctx, hx, hy, cx, cy, arch, c);
  legAt(0.46, hx, hy + 2, 15, 9, 11.6, 1, true);
  legAt(0.92, cx, cy + 4, 15, 10, 10.8, -1, true);
  const hxx = cx + 14 + ext;
  const hyy = cy - 9 + bob * 0.4;
  neck(ctx, cx + 3, cy - 3, hxx - 4, hyy + 2, c);
  collar(ctx, cx + 8, cy - 5.6, -0.25, c);
  head(ctx, hxx, hyy, 0.06 - ext * 0.05, c, 0);
}

/** Estirado en el aire: al despegar (`reach` alto) o buscando el piso. */
function drawAir(ctx: CanvasRenderingContext2D, falling: boolean, c: Colors, mood: number): void {
  const hx = -15;
  const cx = 13;
  const hy = -20;
  const cy = -23;
  tail(ctx, hx - 6, hy - 4, c, falling ? [-8, -10, -10, -20, -20, -24] : [-10, 2, -16, 6, -26, 2]);
  if (falling) {
    leg(ctx, hx + 2, hy + 2, hx + 1, 0, 11.6, 1, c.far, "#b9a9b4", 4.6);
    leg(ctx, cx + 1, cy + 4, cx + 11, -1, 10.8, -1, c.far, "#b9a9b4", 4.6);
  } else {
    leg(ctx, hx + 2, hy + 2, hx - 15, -8, 11.6, 1, c.far, "#b9a9b4", 4.6);
    leg(ctx, cx + 1, cy + 4, cx + 18, -14, 10.8, -1, c.far, "#b9a9b4", 4.6);
  }
  torso(ctx, hx, hy, cx, cy, falling ? 3 : -2, c);
  if (falling) {
    leg(ctx, hx, hy + 2, hx - 6, 0, 11.6, 1, c.coat, c.white, 5);
    leg(ctx, cx, cy + 4, cx + 5, 0, 10.8, -1, c.coat, c.white, 5);
  } else {
    leg(ctx, hx, hy + 2, hx - 18, -4, 11.6, 1, c.coat, c.white, 5);
    leg(ctx, cx, cy + 4, cx + 19, -10, 10.8, -1, c.coat, c.white, 5);
  }
  neck(ctx, cx + 3, cy - 3, cx + 10, cy - 7, c);
  collar(ctx, cx + 8, cy - 5.6, -0.25, c);
  head(ctx, cx + 14, cy - 9, falling ? 0.18 : -0.1, c, mood);
}

/** Hecho una bola: el momento del giro. Casi simetrica, para poder darla vuelta. */
function drawBall(ctx: CanvasRenderingContext2D, c: Colors): void {
  ctx.save();
  ctx.translate(0, -20);
  ctx.strokeStyle = c.coat;
  ctx.lineCap = "round";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0.5, 2.6);
  ctx.stroke();
  ctx.fillStyle = c.coat;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 15.5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = c.white;
  for (const [x, y] of [[10, 8], [4, 12], [12, 1]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, 3.4, 2.6, 0.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  collar(ctx, 7, -27, 0.5, c);
  head(ctx, 9, -23, 0.7, c, 1);
}

function drawSit(ctx: CanvasRenderingContext2D, k: number, c: Colors): void {
  const w = Math.sin((TAU * k) / SIT_FRAMES);
  tail(ctx, -13, -5, c, [-12, 5, -20, 0, -22 - w * 2, -13 - w * 5]);
  // Ancas y lomo
  ctx.fillStyle = c.coat;
  ctx.beginPath();
  ctx.moveTo(6, -34);
  ctx.bezierCurveTo(-6, -31, -17, -18, -16, -6);
  ctx.bezierCurveTo(-16, 0, -10, 0, -4, 0);
  ctx.lineTo(10, 0);
  ctx.bezierCurveTo(13, -12, 14, -24, 12, -32);
  ctx.fill();
  leg(ctx, 5, -16, 7, 0, 9, -0.2, c.far, "#b9a9b4", 4.6);
  leg(ctx, 9, -16, 11, 0, 9, -0.2, c.coat, c.white, 5);
  ctx.fillStyle = c.white;
  ctx.beginPath();
  ctx.ellipse(10, -24, 3.8, 6.4, 0.1, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-4, -2.2, 5, 2.5, 0, 0, TAU);
  ctx.fill();
  collar(ctx, 9, -32.5, -0.1, c);
  head(ctx, 11, -40, 0, c, k === 5 ? 1 : 0);
}

function drawFrame(ctx: CanvasRenderingContext2D, f: number, c: Colors): void {
  if (f < F_LEAP) drawRun(ctx, f / RUN_FRAMES, c);
  else if (f === F_LEAP) drawAir(ctx, false, c, 0);
  else if (f === F_BALL) drawBall(ctx, c);
  else if (f === F_FALL) drawAir(ctx, true, c, 0);
  else if (f === F_HURT) drawAir(ctx, false, c, 2);
  else drawSit(ctx, f - F_SIT, c);
}

/**
 * Hoja de sprites con todas las poses. La primera es el gato propio (negro,
 * con un contorno crema que lo despega de cualquier fondo); `tint` hace una silueta
 * lisa para un rival o para el fantasmita.
 */
export function buildCatSheet(k: number, tint: string | null, outline: string): HTMLCanvasElement {
  const cw = Math.ceil(CELL_W * k);
  const ch = Math.ceil(CELL_H * k);
  const sheet = document.createElement("canvas");
  sheet.width = cw * SHEET_COLS;
  sheet.height = ch * Math.ceil(FRAME_COUNT / SHEET_COLS);
  const out = sheet.getContext("2d")!;
  const cell = document.createElement("canvas");
  cell.width = cw;
  cell.height = ch;
  const cc = cell.getContext("2d")!;
  const rim = document.createElement("canvas");
  rim.width = cw;
  rim.height = ch;
  const rc = rim.getContext("2d")!;
  const r = 1.5 * k;
  for (let f = 0; f < FRAME_COUNT; f++) {
    cc.setTransform(1, 0, 0, 1, 0, 0);
    cc.clearRect(0, 0, cw, ch);
    cc.setTransform(k, 0, 0, k, OX * k, OY * k);
    drawFrame(cc, f, COAT);
    if (tint) fillOver(cc, tint, cw, ch);
    rc.globalCompositeOperation = "source-over";
    rc.clearRect(0, 0, cw, ch);
    rc.drawImage(cell, 0, 0);
    fillOver(rc, outline, cw, ch);
    const fx = (f % SHEET_COLS) * cw;
    const fy = Math.floor(f / SHEET_COLS) * ch;
    for (let a = 0; a < 12; a++) {
      out.drawImage(rim, fx + Math.cos((a / 12) * TAU) * r, fy + Math.sin((a / 12) * TAU) * r);
    }
    out.drawImage(cell, fx, fy);
  }
  return sheet;
}

function fillOver(ctx: CanvasRenderingContext2D, color: string, w: number, h: number): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
}

/** Origen dentro de la celda (px logicos). */
export const CAT_OX = OX;
export const CAT_OY = OY;
