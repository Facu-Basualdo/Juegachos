import { SPIKE_H } from "../sim/constants";
import { C } from "./palette";

/**
 * Las piezas de las dos ciudades, dibujadas por codigo y UNA sola vez por tamano de
 * pantalla. Durante la partida solo se copian pedazos (`drawImage`), estirados al
 * ancho de cada terraza en una cantidad entera de modulos para no cortar ventanas.
 *
 * Tema 0 = la ciudad de abajo, a la hora dorada. Tema 1 = la de arriba, de noche y
 * dada vuelta.
 */

/** Modulo de fachada: una ventana cada tantos px. */
export const BAY = 40;
export const WALL_BAYS = 10;
export const WALL_VARIANTS = 6;
/** Alto de la cornisa iluminada (la superficie donde se corre). */
export const LIP_H = 13;
export const BRICK_W = 40;
export const BRICK_H = 220;
export const PLANK_W = 48;
export const PLANK_H = 18;
export const SPEAR_W = 15;
export const SPEARS = 12;

export interface CityArt {
  /** [tema][variante] */
  walls: HTMLCanvasElement[][];
  /** Cornisas: [tema]. La de noche ya viene dada vuelta. */
  lips: HTMLCanvasElement[];
  /** Chimenea (tema 0) y tanque (tema 1), textura de ancho BRICK_W * 4. */
  blocks: HTMLCanvasElement[];
  plank: HTMLCanvasElement;
  mover: HTMLCanvasElement;
  /** Pinches apuntando hacia arriba y hacia abajo. */
  spikes: HTMLCanvasElement[];
  puff: HTMLCanvasElement;
  glow: HTMLCanvasElement;
  paw: HTMLCanvasElement;
}

/** Azar sembrado, solo para que el dibujo sea siempre el mismo. */
export function artRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

export function makeCanvas(w: number, h: number, k: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const x = c.getContext("2d")!;
  x.scale(c.width / w, c.height / h);
  return [c, x];
}

function flipped(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const x = c.getContext("2d")!;
  x.setTransform(1, 0, 0, -1, 0, src.height);
  x.drawImage(src, 0, 0);
  return c;
}

/** Revoques: cada edificio tiene el suyo, siempre oscuro (lo que se toca es oscuro). */
interface Wall {
  base: string;
  dark: string;
  light: string;
}
const DAY_WALLS: Wall[] = [
  { base: C.dayWall, dark: C.dayWallDark, light: C.dayWallLight },
  { base: "#6b2a35", dark: "#4f1d2a", light: "#8c3c44" },
  { base: "#4c2450", dark: "#371a3d", light: "#69366c" },
];
const NIGHT_WALLS: Wall[] = [
  { base: C.nightWall, dark: C.nightWallDark, light: C.nightWallLight },
  { base: "#142a52", dark: "#0d1d3c", light: "#244275" },
  { base: "#2b1a55", dark: "#1d113d", light: "#432d78" },
];
/** Estilo de cada variante: 0 y 3 pilastras, 1 ladrillo, 2 y 4 balcones, 5 ladrillo con cartel. */
const PLASTER = [0, 1, 2, 1, 0, 2];

function window1(x: CanvasRenderingContext2D, bx: number, by: number, w: number, h: number, night: boolean, wall: Wall, rnd: () => number): void {
  const lit = night ? rnd() < 0.42 : rnd() < 0.3;
  const style = rnd();
  // Marco
  x.fillStyle = wall.light;
  x.fillRect(bx - 2, by - 2, w + 4, h + 4);
  x.fillStyle = lit ? (night ? C.windowLit : C.windowDay) : night ? "#0e0d2c" : "#33122a";
  x.fillRect(bx, by, w, h);
  if (lit && style < 0.3) {
    // Alguien en la ventana
    x.fillStyle = wall.dark;
    x.beginPath();
    x.arc(bx + w * 0.55, by + h * 0.55, w * 0.2, 0, Math.PI * 2);
    x.fill();
    x.fillRect(bx + w * 0.25, by + h * 0.72, w * 0.6, h * 0.28);
  } else if (style < 0.62) {
    // Persiana a medio bajar
    x.fillStyle = night ? "#3b3984" : "#8d4058";
    const drop = h * (0.25 + rnd() * 0.45);
    x.fillRect(bx, by, w, drop);
    x.fillStyle = wall.dark;
    for (let y = by + 3; y < by + drop; y += 3.4) x.fillRect(bx, y, w, 0.8);
  } else {
    x.fillStyle = wall.base;
    x.fillRect(bx + w / 2 - 0.8, by, 1.6, h);
    x.fillRect(bx, by + h * 0.42, w, 1.4);
  }
}

function buildWall(k: number, WALL_H: number, night: boolean, variant: number): HTMLCanvasElement {
  const W = WALL_BAYS * BAY;
  const [c, x] = makeCanvas(W, WALL_H, k);
  const wall = (night ? NIGHT_WALLS : DAY_WALLS)[PLASTER[variant]];
  const brick = variant === 1 || variant === 5;
  const tall = variant === 2 || variant === 4;
  const rnd = artRandom(91 + variant * 577 + (night ? 7919 : 0));
  x.fillStyle = wall.base;
  x.fillRect(0, 0, W, WALL_H);

  if (brick) {
    // Medianera de ladrillo a la vista
    x.fillStyle = wall.dark;
    for (let y = 18, r = 0; y < WALL_H; y += 9, r++) {
      x.globalAlpha = 0.6;
      x.fillRect(0, y, W, 1);
      for (let bx = (r % 2) * 9; bx < W; bx += 18) x.fillRect(bx, y - 8, 1, 8);
    }
    x.globalAlpha = 1;
  } else {
    // Pilastras
    x.fillStyle = wall.dark;
    for (let b = 0; b <= WALL_BAYS; b++) x.fillRect(b * BAY - 2, 12, 4, WALL_H);
  }
  // Moldura debajo de la cornisa
  x.fillStyle = wall.light;
  x.fillRect(0, 14, W, 5);
  x.fillStyle = wall.dark;
  x.fillRect(0, 19, W, 3);
  if (variant % 3 === 0) {
    for (let bx = 4; bx < W; bx += 10) x.fillRect(bx, 14, 4, 5);
  }

  for (let by = 34; by < WALL_H - 20; by += 66) {
    for (let b = 0; b < WALL_BAYS; b++) {
      if (brick && rnd() < 0.45) continue;
      const wx = b * BAY + 11;
      window1(x, wx, by, 18, tall ? 38 : 28, night, wall, rnd);
      if (tall || rnd() < 0.3) {
        // Balcon
        x.fillStyle = wall.light;
        const fy = by + (tall ? 38 : 28);
        x.fillRect(wx - 6, fy, 30, 3);
        x.fillStyle = night ? "#4a48a0" : "#a3526a";
        for (let i = 0; i <= 6; i++) x.fillRect(wx - 5 + i * 4.6, fy - 11, 1.2, 11);
        x.fillRect(wx - 6, fy - 12, 30, 1.6);
        if (rnd() < 0.4) {
          // Macetas: un helecho que asoma sobre la baranda
          x.fillStyle = night ? "#2b5a6b" : "#66703a";
          const px = wx - 2 + rnd() * 16;
          for (const [ox, oy, r] of [[0, 0, 3.2], [4, -2, 3.8], [8, 0.4, 3], [2, 4, 2.4], [7, 5, 2]]) {
            x.beginPath();
            x.arc(px + ox, fy - 14 + oy, r, 0, Math.PI * 2);
            x.fill();
          }
        }
      }
    }
  }
  if (variant === 5) {
    // Cartel pintado en la medianera
    x.save();
    x.translate(118, 84);
    x.fillStyle = night ? "#3f3d8c" : "#9b4a4a";
    x.fillRect(-34, -34, 128, 54);
    x.fillStyle = night ? "#8fa4ee" : "#ffcf9a";
    x.font = `800 17px "Avenir Next", Futura, "Trebuchet MS", sans-serif`;
    x.textAlign = "center";
    x.fillText("CAFE", 30, -12);
    x.fillText("EL TEJADO", 30, 10);
    x.restore();
  }
  // Se va oscureciendo hacia la calle.
  const g = x.createLinearGradient(0, 40, 0, WALL_H);
  g.addColorStop(0, "rgba(10,4,20,0)");
  g.addColorStop(1, night ? "rgba(10,8,34,0.55)" : "rgba(40,10,34,0.5)");
  x.fillStyle = g;
  x.fillRect(0, 0, W, WALL_H);
  return night ? flipped(c) : c;
}

function buildLip(k: number, night: boolean): HTMLCanvasElement {
  const W = WALL_BAYS * BAY;
  const [c, x] = makeCanvas(W, LIP_H, k);
  x.fillStyle = night ? C.nightTile : C.dayTile;
  x.fillRect(0, 0, W, LIP_H);
  x.fillStyle = night ? "#3f58b0" : "#b04c3c";
  for (let bx = 0; bx < W; bx += 20) x.fillRect(bx, 4, 1.4, LIP_H);
  x.fillStyle = C.ink;
  x.globalAlpha = 0.45;
  x.fillRect(0, LIP_H - 2.6, W, 2.6);
  x.globalAlpha = 1;
  // El canto iluminado: es la linea que hay que leer.
  x.fillStyle = night ? C.nightEdge : C.dayEdge;
  x.fillRect(0, 0, W, 4);
  return night ? flipped(c) : c;
}

function buildBlock(k: number, night: boolean): HTMLCanvasElement {
  const W = BRICK_W * 4;
  const [c, x] = makeCanvas(W, BRICK_H, k);
  if (!night) {
    x.fillStyle = C.brick;
    x.fillRect(0, 0, W, BRICK_H);
    x.fillStyle = C.brickLine;
    for (let y = 0, r = 0; y < BRICK_H; y += 8, r++) {
      x.fillRect(0, y, W, 1.4);
      for (let bx = (r % 2) * 8; bx < W; bx += 16) x.fillRect(bx, y, 1.4, 8);
    }
    const rnd = artRandom(5);
    for (let i = 0; i < 60; i++) {
      x.fillStyle = rnd() < 0.5 ? "#a8444a" : "#6f2230";
      x.fillRect(Math.floor(rnd() * 20) * 8 + 1.6, Math.floor(rnd() * 27) * 8 + 1.6, 12, 6);
    }
  } else {
    x.fillStyle = C.tank;
    x.fillRect(0, 0, W, BRICK_H);
    x.fillStyle = C.tankLine;
    for (let bx = 0; bx < W; bx += 10) x.fillRect(bx, 0, 1.4, BRICK_H);
    for (let y = 26; y < BRICK_H; y += 40) {
      x.fillRect(0, y, W, 5);
      x.fillStyle = "#4f74cc";
      x.fillRect(0, y, W, 1.2);
      x.fillStyle = C.tankLine;
    }
  }
  return c;
}

function buildPlank(k: number, mover: boolean): HTMLCanvasElement {
  const W = PLANK_W * 6;
  const [c, x] = makeCanvas(W, PLANK_H, k);
  x.fillStyle = mover ? C.mover : C.wood;
  x.fillRect(0, 0, W, PLANK_H);
  if (mover) {
    x.fillStyle = C.ink;
    for (let bx = -PLANK_H; bx < W; bx += 24) {
      x.beginPath();
      x.moveTo(bx, PLANK_H - 4);
      x.lineTo(bx + 10, 4);
      x.lineTo(bx + 21, 4);
      x.lineTo(bx + 11, PLANK_H - 4);
      x.fill();
    }
  } else {
    x.fillStyle = C.woodDark;
    x.fillRect(0, 8.4, W, 1.2);
    for (let bx = 0; bx < W; bx += PLANK_W) x.fillRect(bx, 0, 1.6, PLANK_H);
    for (let bx = 6; bx < W; bx += PLANK_W) {
      x.fillRect(bx, 5.4, 2, 2);
      x.fillRect(bx, 11, 2, 2);
    }
  }
  // Se corre por las dos caras: canto de sol abajo... arriba, y de luna del otro lado.
  x.fillStyle = C.dayEdge;
  x.fillRect(0, 0, W, 3.4);
  x.fillStyle = C.nightEdge;
  x.fillRect(0, PLANK_H - 3.4, W, 3.4);
  return c;
}

function buildSpikes(k: number): HTMLCanvasElement {
  const W = SPEAR_W * SPEARS;
  const H = SPIKE_H + 4;
  const [c, x] = makeCanvas(W, H, k);
  x.lineJoin = "round";
  for (let i = 0; i < SPEARS; i++) {
    const m = i * SPEAR_W + SPEAR_W / 2;
    const path = (): void => {
      x.beginPath();
      x.moveTo(m, 2);
      x.lineTo(m + 6, H - 7);
      x.lineTo(m - 6, H - 7);
      x.closePath();
    };
    path();
    x.strokeStyle = C.ink;
    x.lineWidth = 3.4;
    x.stroke();
    x.fillStyle = C.danger;
    x.fill();
    x.fillStyle = "#c21440";
    x.beginPath();
    x.moveTo(m, 2);
    x.lineTo(m + 6, H - 7);
    x.lineTo(m, H - 7);
    x.fill();
    x.fillStyle = C.dangerTip;
    x.beginPath();
    x.moveTo(m, 2);
    x.lineTo(m + 2.5, 10.4);
    x.lineTo(m - 2.5, 10.4);
    x.fill();
  }
  x.fillStyle = C.ink;
  x.fillRect(0, H - 8, W, 8);
  x.fillStyle = C.danger;
  x.fillRect(0, H - 6.6, W, 3.4);
  return c;
}

function buildPuff(k: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(24, 24, k);
  const g = x.createRadialGradient(12, 12, 1, 12, 12, 11);
  g.addColorStop(0, "rgba(255,244,220,0.95)");
  g.addColorStop(0.6, "rgba(255,236,205,0.6)");
  g.addColorStop(1, "rgba(255,236,205,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 24, 24);
  return c;
}

function buildGlow(k: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(120, 120, k);
  const g = x.createRadialGradient(60, 60, 4, 60, 60, 58);
  g.addColorStop(0, "rgba(255,248,225,0.62)");
  g.addColorStop(0.5, "rgba(255,240,215,0.2)");
  g.addColorStop(1, "rgba(255,240,215,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 120, 120);
  return c;
}

/** Huellita: la pista muda de los dos primeros huecos. */
function buildPaw(k: number): HTMLCanvasElement {
  const [c, x] = makeCanvas(20, 20, k);
  x.fillStyle = C.cream;
  x.beginPath();
  x.ellipse(8, 10, 4.6, 5, 0, 0, Math.PI * 2);
  x.fill();
  for (const [px, py] of [[10, 2.6], [15, 6.4], [15.6, 12], [11.4, 16.8]]) {
    x.beginPath();
    x.ellipse(px, py, 2.4, 2, 0.4, 0, Math.PI * 2);
    x.fill();
  }
  return c;
}

/** `wallH`: alto de fachada (px logicos) que hace falta para llegar al borde de la pantalla. */
export function buildCityArt(k: number, wallH: number): CityArt {
  const spikes = buildSpikes(k);
  const walls = [false, true].map((night) =>
    Array.from({ length: WALL_VARIANTS }, (_, v) => buildWall(k, wallH, night, v)),
  );
  return {
    walls,
    lips: [buildLip(k, false), buildLip(k, true)],
    blocks: [buildBlock(k, false), buildBlock(k, true)],
    plank: buildPlank(k, false),
    mover: buildPlank(k, true),
    spikes: [spikes, flipped(spikes)],
    puff: buildPuff(k),
    glow: buildGlow(k),
    paw: buildPaw(k),
  };
}
