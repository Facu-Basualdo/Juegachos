import { artRandom, makeCanvas } from "./CityArt";
import { C } from "./palette";

/**
 * El fondo: un cielo fijo (la noche de arriba y la hora dorada de abajo se juntan en
 * una bruma rosada, que es donde se juega) y tres hileras de edificios por ciudad,
 * cada una mas clara cuanto mas lejos. Cada hilera es una tira que se repite.
 */
const LOOP = 1500;
/** Las tiras cubren desde aca (px desde el medio) hacia su borde. */
const TOP = 10;
const STRIP_H = 300;

interface Layer {
  strips: [HTMLCanvasElement, HTMLCanvasElement];
  colors: [string, string];
  speed: number;
}

export interface Backdrop {
  sky: HTMLCanvasElement;
  layers: Layer[];
}

type Ctx = CanvasRenderingContext2D;

/** Torre comun, con tanque y antena. */
function tower(x: Ctx, bx: number, w: number, top: number, rnd: () => number, plain: boolean): void {
  x.fillRect(bx, top, w, STRIP_H);
  const r = rnd();
  // La hilera de cerca va lisa: cualquier cosa parada ahi parece un obstaculo.
  if (plain) return;
  if (r < 0.35) {
    // Tanque de agua en patas
    const tw = Math.min(18, w * 0.4);
    const tx = bx + w * 0.2;
    x.fillRect(tx, top - 17, tw, 12);
    x.fillRect(tx + 1, top - 6, 2, 6);
    x.fillRect(tx + tw - 3, top - 6, 2, 6);
    x.beginPath();
    x.moveTo(tx - 1, top - 16);
    x.lineTo(tx + tw / 2, top - 22);
    x.lineTo(tx + tw + 1, top - 16);
    x.fill();
  } else if (r < 0.65) {
    const ax = bx + w * (0.3 + rnd() * 0.4);
    x.fillRect(ax, top - 26, 1.6, 26);
    x.fillRect(ax - 7, top - 24, 15, 1.4);
    x.fillRect(ax - 5, top - 19, 11, 1.4);
  } else if (r < 0.8) {
    x.fillRect(bx + w * 0.25, top - 9, w * 0.5, 9);
  }
}

/** Edificio escalonado, tipo Kavanagh. */
function stepped(x: Ctx, bx: number, w: number, top: number): void {
  for (let i = 0; i < 4; i++) {
    const inset = (w * 0.36 * (3 - i)) / 3;
    x.fillRect(bx + inset, top + i * 20, w - inset * 2, STRIP_H);
  }
  x.fillRect(bx + w / 2 - 1, top - 16, 2, 16);
}

/** Palacio con cupula y aguja. */
function dome(x: Ctx, bx: number, w: number, top: number): void {
  x.fillRect(bx, top + 34, w, STRIP_H);
  const m = bx + w / 2;
  x.fillRect(m - w * 0.26, top + 22, w * 0.52, 14);
  x.beginPath();
  x.moveTo(m - w * 0.24, top + 23);
  x.bezierCurveTo(m - w * 0.24, top + 6, m - w * 0.06, top + 2, m, top - 6);
  x.bezierCurveTo(m + w * 0.06, top + 2, m + w * 0.24, top + 6, m + w * 0.24, top + 23);
  x.fill();
  x.fillRect(m - 1, top - 22, 2, 18);
  for (const s of [-1, 1]) {
    const tx = m + s * w * 0.42;
    x.fillRect(tx - 5, top + 22, 10, 14);
    x.beginPath();
    x.moveTo(tx - 6, top + 23);
    x.lineTo(tx, top + 9);
    x.lineTo(tx + 6, top + 23);
    x.fill();
  }
}

function obelisk(x: Ctx, bx: number, top: number): void {
  x.beginPath();
  x.moveTo(bx, top - 14);
  x.lineTo(bx + 7, top);
  x.lineTo(bx + 11, STRIP_H);
  x.lineTo(bx - 11, STRIP_H);
  x.lineTo(bx - 7, top);
  x.fill();
}

/** Mezcla dos colores #rrggbb: es el tono en que termina la bruma de cada tira. */
function mix(a: string, b: string, t: number): string {
  const ch = (s: string, i: number): number => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  const out = [0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t));
  return `rgb(${out.join(",")})`;
}

const FOG = [0.35, 0.55, 0.78];

function buildStrip(k: number, color: string, depth: number, night: boolean): HTMLCanvasElement {
  const [c, x] = makeCanvas(LOOP, STRIP_H, k);
  const rnd = artRandom(311 + depth * 101 + (night ? 4001 : 0));
  x.fillStyle = color;
  // Altura de los techos segun la hilera: las de cerca, mas bajas.
  const base = [62, 98, 172][depth];
  const vary = [54, 44, 22][depth];
  const wMin = [44, 58, 84][depth];
  let bx = 0;
  let landmark = 2;
  while (bx < LOOP) {
    let w = wMin + rnd() * wMin * 0.9;
    if (LOOP - bx - w < wMin) w = LOOP - bx;
    const top = base + (rnd() - 0.5) * vary * 2;
    const kind = rnd();
    if (depth < 2 && landmark <= 0 && w > 50 && bx + w < LOOP) {
      if (kind < 0.35) dome(x, bx, w, top - 18);
      else if (kind < 0.7) stepped(x, bx, w, top - 26);
      else {
        x.fillRect(bx, base + 40, w, STRIP_H);
        obelisk(x, bx + w / 2, base - 44);
      }
      landmark = 3;
    } else {
      tower(x, bx, w, top, rnd, depth === 2);
      landmark--;
    }
    // Ventanitas: apenas un tono, para que se lea "edificio" y no compita.
    if (depth > 0) {
      const hold = color;
      x.fillStyle = night ? "#ffd98a" : "#fff0c8";
      const rows = depth === 1 ? 5 : 4;
      for (let r = 0; r < rows; r++) {
        for (let wx = bx + 8; wx < bx + w - 8; wx += 12) {
          if (rnd() > (night ? 0.34 : 0.2)) continue;
          x.globalAlpha = night ? 0.6 : 0.42;
          x.fillRect(wx, Math.max(top + 30, base + 20) + r * 17, 4, 7);
        }
      }
      x.globalAlpha = 1;
      x.fillStyle = hold;
    }
    bx += w;
  }
  // Bruma que sube desde la calle: separa cada hilera de la siguiente.
  x.globalCompositeOperation = "source-atop";
  const g = x.createLinearGradient(0, base, 0, STRIP_H);
  g.addColorStop(0, night ? "rgba(170,164,236,0)" : "rgba(255,217,160,0)");
  g.addColorStop(1, night ? "rgba(170,164,236,1)" : "rgba(255,217,160,1)");
  x.globalAlpha = FOG[depth];
  x.fillStyle = g;
  x.fillRect(0, 0, LOOP, STRIP_H);
  x.globalAlpha = 1;
  if (!night) return c;
  const f = document.createElement("canvas");
  f.width = c.width;
  f.height = c.height;
  const fx = f.getContext("2d")!;
  fx.setTransform(1, 0, 0, -1, 0, c.height);
  fx.drawImage(c, 0, 0);
  return f;
}

/** Cielo del tamano exacto del canvas (px reales). `k` = px reales por px logico. */
function buildSky(w: number, h: number, k: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")!;
  const mid = h / 2;
  const g = x.createLinearGradient(0, mid - 230 * k, 0, mid + 230 * k);
  g.addColorStop(0, C.skyTop);
  g.addColorStop(0.24, C.skyHigh);
  g.addColorStop(0.52, C.skyMid);
  g.addColorStop(0.76, C.skyLow);
  g.addColorStop(1, C.skyBottom);
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);

  // Sol bajo, a la derecha
  const sx = w * 0.72;
  const sy = mid + 46 * k;
  const sg = x.createRadialGradient(sx, sy, 10 * k, sx, sy, 230 * k);
  sg.addColorStop(0, "rgba(255,243,207,0.95)");
  sg.addColorStop(0.18, "rgba(255,232,180,0.6)");
  sg.addColorStop(1, "rgba(255,220,160,0)");
  x.fillStyle = sg;
  x.fillRect(0, 0, w, h);
  x.fillStyle = C.sun;
  x.beginPath();
  x.arc(sx, sy, 34 * k, 0, Math.PI * 2);
  x.fill();

  // Nubes finas en la bruma
  const rnd = artRandom(77);
  for (let i = 0; i < 9; i++) {
    const cx = rnd() * w;
    const cy = mid + (rnd() * 130 - 80) * k;
    const cw = (90 + rnd() * 190) * k;
    x.globalAlpha = 0.16 + rnd() * 0.16;
    x.fillStyle = cy < mid ? "#dcd2ff" : "#fff1d2";
    for (let j = 0; j < 3; j++) {
      const ww = cw * (1 - j * 0.27);
      x.beginPath();
      x.roundRect(cx - ww / 2 + j * 14 * k, cy - j * 6 * k, ww, 7 * k, 4 * k);
      x.fill();
    }
  }
  x.globalAlpha = 1;
  return c;
}

/** Resolucion maxima de las tiras: es fondo brumoso, y a 2x pesarian 90 MB. */
const STRIP_K_MAX = 1.5;

export function buildBackdrop(w: number, h: number, k: number): Backdrop {
  const sk = Math.min(k, STRIP_K_MAX);
  const day = [C.dayFar, C.dayMid, C.dayNear];
  const night = [C.nightFar, C.nightMid, C.nightNear];
  return {
    sky: buildSky(w, h, k),
    layers: [0.1, 0.24, 0.45].map((speed, d) => ({
      strips: [buildStrip(sk, day[d], d, false), buildStrip(sk, night[d], d, true)],
      colors: [mix(day[d], C.dayFog, FOG[d]), mix(night[d], C.nightFog, FOG[d])],
      speed,
    })),
  };
}

/**
 * Dibuja el fondo. `camX` en px logicos; `layers` cuantas hileras (la calidad baja las
 * saca de adelante hacia atras, que es de mayor a menor superficie).
 */
export function drawBackdrop(
  ctx: Ctx,
  b: Backdrop,
  w: number,
  h: number,
  k: number,
  camX: number,
  layers: number,
): void {
  ctx.drawImage(b.sky, 0, 0);
  const mid = Math.round(h / 2);
  for (let i = 0; i < layers; i++) {
    const l = b.layers[i];
    const strip = l.strips[0];
    const loop = Math.round(LOOP * k);
    const sh = Math.round(STRIP_H * k);
    let x = -Math.round(camX * l.speed * k) % loop;
    if (x > 0) x -= loop;
    const y = mid + Math.round(TOP * k);
    const yUp = mid - Math.round(TOP * k) - sh;
    for (; x < w; x += loop) {
      ctx.drawImage(strip, x, y, loop, sh);
      ctx.drawImage(l.strips[1], x, yUp, loop, sh);
    }
    // En una pantalla parada la ciudad sigue mucho mas alla de la tira.
    if (y + sh < h) {
      ctx.fillStyle = l.colors[0];
      ctx.fillRect(0, y + sh - 1, w, h - y - sh + 1);
      ctx.fillStyle = l.colors[1];
      ctx.fillRect(0, 0, w, yUp + 1);
    }
  }
}
