import { CAT_H, SPIKE_H, STEPS_PER_SEC, SUB } from "../sim/constants";
import {
  Course,
  KIND_BLOCK_CEIL,
  KIND_BLOCK_FLOOR,
  KIND_CEIL,
  KIND_MOVER,
} from "../sim/Course";
import { DEAD_CRASH, Runner } from "../sim/Runner";
import { speedRatio, xAt } from "../sim/track";
import { buildBackdrop, drawBackdrop, type Backdrop } from "./Backdrop";
import {
  buildCatSheet,
  CAT_OX,
  CAT_OY,
  CELL_H,
  CELL_W,
  F_BALL,
  F_FALL,
  F_HURT,
  F_LEAP,
  F_SIT,
  RUN_FRAMES,
  SHEET_COLS,
  SIT_FRAMES,
} from "./CatArt";
import {
  BAY,
  BRICK_H,
  BRICK_W,
  buildCityArt,
  PLANK_H,
  PLANK_W,
  SPEARS,
  SPEAR_W,
  WALL_BAYS,
  WALL_VARIANTS,
  type CityArt,
} from "./CityArt";
import { C, FONT, RIVALS } from "./palette";
import { P_MOTE, P_PUFF, Particles } from "./Particles";
import type { Quality } from "./Quality";

type Ctx = CanvasRenderingContext2D;

/** Ancho visible del mundo (px logicos): acostado y parado. */
const VIEW_LAND = 900;
const VIEW_PORT = 720;
/** Alto minimo visible: que entren las dos ciudades en un celular acostado. */
const VIEW_MIN_H = 500;
/** Donde va el gato en pantalla. En un celular parado, mas atras: hay que ver venir. */
const CAT_AT_LAND = 0.3;
const CAT_AT_PORT = 0.23;

/**
 * En sala la camara se aleja un poco y el gato propio va mas al medio: los rivales se
 * dibujan unas decimas en el pasado, o sea ATRAS, y tienen que entrar en cuadro. Lo
 * que se ve hacia adelante queda igual que jugando solo.
 */
const ROOM_VIEW_LAND = 1000;
const ROOM_VIEW_PORT = 870;
const ROOM_CAT_LAND = 0.4;
const ROOM_CAT_PORT = 0.365;

/** Px que avanza el gato en un ciclo de galope. */
const STRIDE = 92;
/** Pasos que dura la voltereta. */
const SPIN_STEPS = 26;
/** Centro del cuerpo, medido desde las patas. */
const MID = CAT_H / 2;

export const TRAIL_LEN = 64;

/** Una figura para dibujar. Objetos fijos que el juego rellena en cada cuadro. */
export interface CatView {
  runner: Runner;
  /** Paso con decimales, y altura del centro del cuerpo ya interpolada (px). */
  n: number;
  cy: number;
  /** Segundos desde que perdio, o -1. */
  deadFor: number;
  name: string;
  /** Indice de color del rival, o -1 si soy yo. */
  color: number;
}

export interface Frame {
  course: Course;
  /** Paso del mundo (el que ubica las plataformas moviles) y camara. */
  n: number;
  camX: number;
  me: CatView;
  /** El gato propio todavia no largo: sentado en la terraza. */
  sitting: boolean;
  rivals: CatView[];
  rivalCount: number;
  /** Centro del cuerpo en cada uno de los ultimos pasos (anillo por paso). */
  trail: Float32Array;
  trailFrom: number;
  /** Segundos de reloj, solo para animar lo que no se juega. */
  time: number;
  shakeX: number;
  shakeY: number;
}

interface Label {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

export class Renderer {
  readonly particles = new Particles();
  viewW = VIEW_LAND;
  catAt = CAT_AT_LAND;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: Ctx;
  private readonly quality: Quality;
  private readonly reduced: boolean;
  private k = 1;
  private w = 1;
  private h = 1;
  private mid = 0;
  private art!: CityArt;
  private back!: Backdrop;
  private catSheet!: HTMLCanvasElement;
  private soul!: HTMLCanvasElement;
  private readonly rivalSheets = new Map<number, HTMLCanvasElement>();
  private readonly labels = new Map<string, Label>();
  private builtFor = "";
  /** Huellitas de los dos primeros huecos: x, centro y, angulo. */
  private readonly hint: Float32Array;

  private readonly inRoom: boolean;
  /** Donde va el proximo cartelito de los que quedaron fuera de cuadro. */
  private chipX = 0;

  constructor(canvas: HTMLCanvasElement, quality: Quality, reduced: boolean, inRoom: boolean) {
    this.canvas = canvas;
    this.inRoom = inRoom;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.quality = quality;
    this.reduced = reduced;
    this.hint = traceHint();
  }

  /** Ajusta el canvas y redibuja las piezas si cambio el tamano. */
  resize(cssW: number, cssH: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.quality.resolution;
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    const id = `${w}x${h}`;
    if (id === this.builtFor) return;
    this.builtFor = id;
    const aspect = cssW / cssH;
    const t = Math.max(0, Math.min(1, (aspect - 0.6) / 0.5));
    const [vp, vl, cp, cl] = this.inRoom
      ? [ROOM_VIEW_PORT, ROOM_VIEW_LAND, ROOM_CAT_PORT, ROOM_CAT_LAND]
      : [VIEW_PORT, VIEW_LAND, CAT_AT_PORT, CAT_AT_LAND];
    this.viewW = Math.max(vp + (vl - vp) * t, VIEW_MIN_H * aspect);
    this.catAt = cp + (cl - cp) * t;
    this.canvas.width = w;
    this.canvas.height = h;
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.w = w;
    this.h = h;
    this.k = w / this.viewW;
    this.mid = Math.round(h / 2);
    // Desde la terraza mas metida (y = 50) hasta el borde de la pantalla.
    this.art = buildCityArt(this.k, Math.min(920, h / 2 / this.k - 50));
    this.back = buildBackdrop(w, h, this.k);
    this.catSheet = buildCatSheet(this.k, null, C.cream);
    this.soul = buildCatSheet(this.k, "#ffffff", "#bfefff");
    const colors = [...this.rivalSheets.keys()];
    this.rivalSheets.clear();
    this.labels.clear();
    for (const c of colors) this.prepareRival(c, null);
  }

  /** Deja listos los sprites de un rival antes de que haga falta dibujarlo. */
  prepareRival(color: number, name: string | null): void {
    if (!this.rivalSheets.has(color)) {
      this.rivalSheets.set(color, buildCatSheet(this.k, RIVALS[color % RIVALS.length], "rgba(255,248,232,0.95)"));
    }
    if (name !== null && !this.labels.has(name)) this.labels.set(name, this.buildLabel(name, color));
  }

  private buildLabel(name: string, color: number): Label {
    const cssW = this.canvas.clientWidth || this.w;
    const px = (cssW < 600 ? 10.5 : 12) * (this.w / cssW);
    const c = document.createElement("canvas");
    const x = c.getContext("2d")!;
    const font = `700 ${px}px ${FONT}`;
    x.font = font;
    const tw = Math.ceil(x.measureText(name).width);
    c.width = tw + Math.round(px * 1.1);
    c.height = Math.round(px * 1.55);
    x.fillStyle = RIVALS[color % RIVALS.length];
    x.beginPath();
    x.roundRect(0, 0, c.width, c.height, c.height / 2);
    x.fill();
    x.font = font;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillStyle = color % RIVALS.length === 6 ? C.ink : "#ffffff";
    x.fillText(name, c.width / 2, c.height / 2 + px * 0.05);
    return { canvas: c, w: c.width, h: c.height };
  }

  draw(f: Frame): void {
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawBackdrop(ctx, this.back, this.w, this.h, this.k, this.reduced ? f.camX * 0.5 : f.camX, this.quality.layers);
    const ox = Math.round(f.shakeX * this.k);
    const oy = Math.round(f.shakeY * this.k);
    ctx.setTransform(1, 0, 0, 1, ox, oy);
    if (this.quality.ambient && !this.reduced) this.drawWind(f);
    this.drawHint(f);
    this.drawCourse(f, ox, oy);
    this.drawTrail(f);
    this.chipX = 8;
    for (let i = 0; i < f.rivalCount; i++) this.drawRival(f, f.rivals[i], i);
    ctx.setTransform(1, 0, 0, 1, ox, oy);
    this.drawParticles(f);
    this.drawMe(f);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- recorrido

  private sx(x: number, camX: number): number {
    return Math.round((x - camX) * this.k);
  }

  private sy(y: number): number {
    return this.mid + Math.round(y * this.k);
  }

  private drawCourse(f: Frame, ox: number, oy: number): void {
    const { course: c, camX } = f;
    c.ensure(Math.ceil(f.n) + 60);
    const right = camX + this.viewW + 40;
    while (c.chunkX[c.chunkCount - 1] < right) c.ensure(c.coveredStep);
    const first = c.chunkAt(Math.floor(camX) - 40, this.chunkCursor(c, camX));
    this.cursor = first;
    for (let ch = first; ch < c.chunkCount && c.chunkX[ch] < right; ch++) {
      const end = c.solidEnd(ch);
      // Primero edificios, despues lo que va encima.
      for (let i = c.chunkSolid[ch]; i < end; i++) {
        if (c.x1[i] < camX - 40 || c.x0[i] > right) continue;
        if (c.kind[i] <= KIND_CEIL) this.drawBuilding(c, i, camX, ox, oy);
      }
      for (let i = c.chunkSolid[ch]; i < end; i++) {
        if (c.x1[i] < camX - 40 || c.x0[i] > right || c.kind[i] <= KIND_CEIL) continue;
        if (c.kind[i] === KIND_BLOCK_FLOOR || c.kind[i] === KIND_BLOCK_CEIL) this.drawBlock(c, i, camX);
        else this.drawPlank(c, i, camX, f.n);
      }
      const send = c.spikeEnd(ch);
      for (let i = c.chunkSpike[ch]; i < send; i++) {
        if (c.sx1[i] < camX - 40 || c.sx0[i] > right) continue;
        this.drawSpikes(c, i, camX);
      }
    }
  }

  private cursor = 0;
  private chunkCursor(c: Course, camX: number): number {
    return this.cursor < c.chunkCount && c.chunkX[this.cursor] <= camX ? this.cursor : 0;
  }

  private drawBuilding(c: Course, i: number, camX: number, ox: number, oy: number): void {
    const { ctx, k, art } = this;
    const night = c.kind[i] === KIND_CEIL;
    const theme = night ? 1 : 0;
    const x0 = this.sx(c.x0[i], camX);
    const x1 = this.sx(c.x1[i], camX);
    const s = this.sy(night ? c.y1[i] : c.y0[i]);
    const wall = art.walls[theme][(i * 5 + (i >> 2)) % WALL_VARIANTS];
    const lip = art.lips[theme];
    const wallH = wall.height;
    const lipH = lip.height;
    const bayPx = wall.width / WALL_BAYS;
    const bays = Math.max(1, Math.round((c.x1[i] - c.x0[i]) / BAY));
    const span = x1 - x0;

    // Lo que sigue mas alla de la textura, hasta el borde de la pantalla.
    const rest = night ? s - wallH + 1 : this.h - (s + wallH) + 1;
    if (rest > 0) {
      ctx.fillStyle = night ? "#100d2d" : "#3d1530";
      if (night) ctx.fillRect(x0, -oy, span, rest + oy);
      else ctx.fillRect(x0, s + wallH - 1, span, rest + Math.abs(oy));
    }
    for (let b = 0; b < bays; b += WALL_BAYS) {
      const cnt = Math.min(WALL_BAYS, bays - b);
      const px0 = x0 + Math.round((span * b) / bays);
      const px1 = x0 + Math.round((span * (b + cnt)) / bays);
      if (px1 < -ox || px0 > this.w - ox) continue;
      ctx.drawImage(wall, 0, 0, Math.round(cnt * bayPx), wallH, px0, night ? s - wallH : s, px1 - px0, wallH);
      ctx.drawImage(lip, 0, 0, Math.round(cnt * bayPx), lipH, px0, night ? s - lipH : s, px1 - px0, lipH);
    }

    // Cantos: el de adelante se ilumina (es contra lo que se choca), el otro se apaga.
    const edge = Math.max(2, Math.round(3 * k));
    const before = this.neighborStep(c, i, true, night);
    if (before > 0) {
      const hh = Math.min(Math.round(before * k), wallH);
      ctx.fillStyle = night ? C.nightEdge : C.dayEdge;
      ctx.fillRect(x0, night ? s - hh : s, edge, hh);
    }
    const after = this.neighborStep(c, i, false, night);
    if (after > 0) {
      const hh = Math.min(Math.round(after * k), wallH);
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = C.ink;
      ctx.fillRect(x1 - edge, night ? s - hh : s + Math.round(4 * k), edge, hh - Math.round(4 * k));
      ctx.globalAlpha = 1;
    }
  }

  /** Cuanto sobresale la terraza `i` de la vecina pegada (px), o muchisimo si hay vacio. */
  private neighborStep(c: Course, i: number, before: boolean, night: boolean): number {
    const kind = c.kind[i];
    const from = Math.max(0, i - 24);
    const to = Math.min(c.solidCount, i + 24);
    const edge = before ? c.x0[i] : c.x1[i];
    for (let j = from; j < to; j++) {
      if (j === i || c.kind[j] !== kind) continue;
      if ((before ? c.x1[j] : c.x0[j]) !== edge) continue;
      return night ? c.y1[i] - c.y1[j] : c.y0[j] - c.y0[i];
    }
    return 5000;
  }

  private drawBlock(c: Course, i: number, camX: number): void {
    const { ctx, k, art } = this;
    const hang = c.kind[i] === KIND_BLOCK_CEIL;
    const tex = art.blocks[hang ? 1 : 0];
    const x0 = this.sx(c.x0[i], camX);
    const x1 = this.sx(c.x1[i], camX);
    const y0 = this.sy(c.y0[i]);
    const y1 = this.sy(c.y1[i]);
    const w = x1 - x0;
    const h = y1 - y0;
    const cells = Math.max(1, Math.min(4, Math.round((c.x1[i] - c.x0[i]) / BRICK_W)));
    const srcW = (tex.width / 4) * cells;
    ctx.drawImage(tex, 0, 0, srcW, Math.min(tex.height, (tex.height * (c.y1[i] - c.y0[i])) / BRICK_H), x0, y0, w, h);
    const e = Math.max(2, Math.round(3.4 * k));
    const cap = Math.round(9 * k);
    const capY = hang ? y1 - cap : y0;
    ctx.fillStyle = hang ? "#6d8ee8" : C.dayTile;
    ctx.fillRect(x0, capY, w, cap);
    ctx.fillStyle = C.ink;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x0, hang ? capY - e / 2 : capY + cap, w, Math.max(1, Math.round(e / 2)));
    ctx.fillRect(x1 - e, y0, e, h);
    ctx.globalAlpha = 1;
    ctx.fillStyle = hang ? C.nightEdge : C.dayEdge;
    ctx.fillRect(x0, y0, e, h);
    ctx.fillRect(x0, hang ? y1 - e : y0, w, e);
  }

  private drawPlank(c: Course, i: number, camX: number, n: number): void {
    const { ctx, k, art } = this;
    const mover = c.kind[i] === KIND_MOVER;
    const tex = mover ? art.mover : art.plank;
    const x0 = this.sx(c.x0[i], camX);
    const x1 = this.sx(c.x1[i], camX);
    const y0 = this.mid + Math.round((c.y0[i] + moverAt(c, i, n)) * k);
    const h = Math.round(PLANK_H * k);
    const cells = Math.max(1, Math.round((c.x1[i] - c.x0[i]) / PLANK_W));
    // Cables a las dos ciudades: flota, pero cuelga de algo.
    ctx.globalAlpha = mover ? 0.5 : 0.3;
    ctx.fillStyle = C.ink;
    const t = Math.max(1, Math.round(1.6 * k));
    const inset = Math.round(14 * k);
    for (const x of [x0 + inset, x1 - inset - t]) ctx.fillRect(x, -40, t, this.h + 80);
    ctx.globalAlpha = 1;
    for (let b = 0; b < cells; b += 6) {
      const cnt = Math.min(6, cells - b);
      const p0 = x0 + Math.round(((x1 - x0) * b) / cells);
      const p1 = x0 + Math.round(((x1 - x0) * (b + cnt)) / cells);
      ctx.drawImage(tex, 0, 0, (tex.width / 6) * cnt, tex.height, p0, y0, p1 - p0, h);
    }
    const e = Math.max(2, Math.round(3 * k));
    ctx.fillStyle = C.cream;
    ctx.fillRect(x0, y0, e, h);
    ctx.fillStyle = C.ink;
    ctx.fillRect(x1 - e, y0, e, h);
  }

  private drawSpikes(c: Course, i: number, camX: number): void {
    const { ctx, art } = this;
    const up = c.sdir[i] < 0;
    const tex = art.spikes[up ? 0 : 1];
    const x0 = this.sx(c.sx0[i], camX);
    const x1 = this.sx(c.sx1[i], camX);
    const cnt = Math.max(1, Math.min(SPEARS, Math.round((c.sx1[i] - c.sx0[i]) / SPEAR_W)));
    const y = up ? this.sy(c.sy[i] - SPIKE_H) : this.sy(c.sy[i] - 4);
    ctx.drawImage(tex, 0, 0, (tex.width / SPEARS) * cnt, tex.height, x0, y, x1 - x0, tex.height);
  }

  /** Las huellas que muestran, sin una palabra, que por ahi se cruza al techo. */
  private drawHint(f: Frame): void {
    const { ctx, k, hint } = this;
    const tex = this.art.paw;
    const s = Math.round(15 * k);
    for (let i = 0; i < hint.length; i += 3) {
      const x = this.sx(hint[i], f.camX);
      if (x < -s || x > this.w + s) continue;
      const cos = Math.cos(hint[i + 2]);
      const sin = Math.sin(hint[i + 2]);
      ctx.globalAlpha = 0.75;
      ctx.setTransform(cos, sin, -sin, cos, x, this.sy(hint[i + 1]));
      ctx.drawImage(tex, -s / 2, -s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, Math.round(f.shakeX * k), Math.round(f.shakeY * k));
  }

  // ------------------------------------------------------------------- gatos

  private drawMe(f: Frame): void {
    const v = f.me;
    const { ctx, k } = this;
    const x = (xAtF(v.n) - f.camX) * k;
    if (f.sitting) {
      const frame = F_SIT + (Math.floor(f.time * 7) % SIT_FRAMES);
      this.blit(this.catSheet, frame, x, this.mid + (v.cy + MID) * k, 1, 0, 1, 1, 0);
      return;
    }
    if (v.deadFor >= 0) {
      this.drawDead(this.catSheet, v, x, 1);
      // Una vida menos: el fantasmita que se va para arriba.
      const t = v.deadFor;
      const from = Math.max(-190, Math.min(190, v.cy));
      const y = this.mid + (from - 24 - t * 46) * k;
      const a = Math.min(1, t * 4) * Math.max(0, 1 - Math.max(0, t - 1.3) / 0.9) * 0.85;
      if (a > 0) {
        ctx.globalAlpha = a;
        this.blit(this.soul, F_SIT + (Math.floor(f.time * 7) % SIT_FRAMES), x + Math.sin(t * 3) * 7 * k, y, 1, 0, 0.9, 0.9, 0);
        ctx.globalAlpha = 1;
      }
      return;
    }
    if (this.quality.ambient) {
      const s = this.art.glow.width;
      ctx.drawImage(this.art.glow, Math.round(x - s / 2), Math.round(this.mid + v.cy * k - s / 2));
    }
    this.drawAlive(this.catSheet, v, x);
  }

  private drawAlive(sheet: HTMLCanvasElement, v: CatView, x: number): void {
    const r = v.runner;
    const k = this.k;
    const y = this.mid + v.cy * k;
    const sinceFlip = v.n - r.flipStep;
    let frame: number;
    let rot = 0;
    let face = r.dir;
    let sx = 1;
    let sy = 1;
    if (r.on < 0 && sinceFlip < SPIN_STEPS) {
      // La voltereta: se estira, se hace una bola, gira y saca las patas del otro lado.
      const u = sinceFlip / SPIN_STEPS;
      const e = 1 - (1 - u) * (1 - u);
      rot = r.dir * Math.PI * 2 * e;
      if (this.reduced) rot = 0;
      if (u < 0.42) face = -r.dir;
      frame = u < 0.14 ? F_LEAP : u < 0.7 ? F_BALL : F_FALL;
    } else if (r.on < 0) {
      frame = F_FALL;
      const drop = Math.min(1, r.vy / 1800);
      sx = 1 - drop * 0.05;
      sy = 1 + drop * 0.08;
    } else {
      const cycle = (xAtF(v.n) / STRIDE) % 1;
      frame = Math.floor((cycle < 0 ? cycle + 1 : cycle) * RUN_FRAMES) % RUN_FRAMES;
      const t = (v.n - r.landStep) / 11;
      if (t < 1 && r.landVy > 700) {
        const q = (1 - t) * (1 - t);
        sx = 1 + 0.24 * q;
        sy = 1 - 0.34 * q;
      }
    }
    this.blit(sheet, frame, x, y, face, rot, sx, sy, MID);
  }

  /** Un choque lo hace rebotar para atras dando vueltas; al vacio, sigue cayendo. */
  private drawDead(sheet: HTMLCanvasElement, v: CatView, x: number, alpha: number): void {
    const t = v.deadFor;
    if (t > 1.6) return;
    const r = v.runner;
    const crash = r.dead === DEAD_CRASH;
    const dx = crash ? -120 * t : 120 * t;
    const dy = crash ? r.dir * (-300 * t + 1100 * t * t) : r.dir * (900 * t);
    this.ctx.globalAlpha = alpha * Math.max(0, 1 - Math.max(0, t - 0.7) / 0.9);
    this.blit(sheet, F_HURT, x + dx * this.k, this.mid + (v.cy + dy) * this.k, r.dir, (crash ? -5 : 3) * t * r.dir, 1, 1, MID);
    this.ctx.globalAlpha = 1;
  }

  private drawRival(f: Frame, v: CatView, slot: number): void {
    const { ctx, k } = this;
    const sheet = this.rivalSheets.get(v.color);
    const label = this.labels.get(v.name);
    if (!sheet || !label) {
      this.prepareRival(v.color, v.name);
      return;
    }
    const x = (xAtF(v.n) - f.camX) * k;
    const margin = 20 * k;
    if (v.deadFor >= 0) {
      if (x > -margin && x < this.w + margin) this.drawDead(sheet, v, x, 0.85);
      return;
    }
    const y = this.mid + v.cy * k;
    if (x < margin || x > this.w - margin) {
      // Fuera de cuadro: su cartelito sobre la fachada, donde no tapa nada del juego.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const cy = this.sy(176);
      if (x < margin) {
        ctx.drawImage(label.canvas, this.chipX, cy);
        this.chipX += label.w + 4;
      } else ctx.drawImage(label.canvas, this.w - label.w - 8, cy + slot * (label.h + 3));
      return;
    }
    ctx.globalAlpha = 0.88;
    this.drawAlive(sheet, v, x);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // El nombre del lado de la cabeza, escalonado para que la fila no se tape.
    const up = 40 * k + (slot % 4) * (label.h + 2);
    const ly = y - v.runner.dir * up - label.h / 2;
    ctx.drawImage(label.canvas, Math.round(x - label.w / 2), Math.round(ly));
    ctx.globalAlpha = 1;
  }

  /** Copia un cuadro de la hoja, girado y espejado alrededor de (x, y). */
  private blit(
    sheet: HTMLCanvasElement,
    frame: number,
    x: number,
    y: number,
    face: number,
    rot: number,
    sx: number,
    sy: number,
    pivot: number,
  ): void {
    const { ctx, k } = this;
    const cw = Math.ceil(CELL_W * k);
    const ch = Math.ceil(CELL_H * k);
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    // Aplastado contra las patas, no contra el centro.
    const squash = pivot * (1 - sy) * face * k;
    ctx.setTransform(cos * sx, sin * sx, -sin * sy * face, cos * sy * face, Math.round(x), Math.round(y + squash));
    ctx.drawImage(
      sheet,
      (frame % SHEET_COLS) * cw,
      Math.floor(frame / SHEET_COLS) * ch,
      cw,
      ch,
      Math.round(-CAT_OX * k),
      Math.round((pivot - CAT_OY) * k),
      cw,
      ch,
    );
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  // --------------------------------------------------------------- atmosfera

  private drawTrail(f: Frame): void {
    if (f.sitting || f.me.deadFor > 0.5) return;
    const { ctx, k } = this;
    const n = Math.floor(f.me.n);
    const len = this.quality.trail;
    const from = Math.max(f.trailFrom, n - len);
    ctx.strokeStyle = C.me;
    ctx.lineCap = "round";
    const STEP = 4;
    let px = (xAtF(f.me.n) - f.camX) * k;
    let py = this.mid + f.me.cy * k;
    for (let s = n - (n % STEP); s > from; s -= STEP) {
      const x = (xAt(s) / SUB - f.camX) * k;
      const y = this.mid + f.trail[s % TRAIL_LEN] * k;
      const t = 1 - (n - s) / len;
      if (t <= 0) break;
      ctx.globalAlpha = Math.min(1, t * 1.15);
      ctx.lineWidth = Math.max(1, t * 11 * k);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(x, y);
      ctx.stroke();
      px = x;
      py = y;
    }
    ctx.globalAlpha = 1;
  }

  /** Rayitas de viento: aparecen con la velocidad. */
  private drawWind(f: Frame): void {
    const v = speedRatio(f.n);
    if (v < 0.15 || f.sitting || f.me.deadFor >= 0) return;
    const { ctx, k } = this;
    ctx.fillStyle = C.cream;
    const span = this.viewW + 260;
    for (let i = 0; i < 7; i++) {
      const lane = ((i * 83) % 230) - 115;
      let x = (i * 397 - f.camX * (1.5 + (i % 3) * 0.25)) % span;
      if (x < 0) x += span;
      ctx.globalAlpha = 0.28 * v;
      ctx.fillRect(Math.round((x - 130) * k), this.sy(lane), Math.round((60 + (i % 4) * 26) * k), Math.max(1, Math.round(1.6 * k)));
    }
    ctx.globalAlpha = 1;
  }

  private drawParticles(f: Frame): void {
    const { ctx, k, particles: p } = this;
    for (let i = 0; i < p.max; i++) {
      if (p.life[i] <= 0) continue;
      const t = p.life[i] / p.span[i];
      const x = (p.x[i] - f.camX) * k;
      if (x < -30 || x > this.w + 30) continue;
      const y = this.mid + p.y[i] * k;
      if (p.kind[i] === P_PUFF) {
        const s = p.size[i] * (1.7 - t * 0.7) * k;
        ctx.globalAlpha = t * 0.9;
        ctx.drawImage(this.art.puff, Math.round(x - s / 2), Math.round(y - s / 2), Math.round(s), Math.round(s));
      } else {
        const s = Math.max(1, Math.round(p.size[i] * (p.kind[i] === P_MOTE ? 1 : t) * k));
        ctx.globalAlpha = p.kind[i] === P_MOTE ? Math.min(1, t * 3, (1 - t) * 3) * 0.7 : 1;
        ctx.fillStyle = p.color[i] === 0 ? C.cream : p.color[i] === 1 ? C.me : C.danger;
        ctx.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** x en px logicos de un paso con decimales. */
export function xAtF(n: number): number {
  const a = Math.floor(n);
  const xa = xAt(a);
  return (xa + (xAt(a + 1) - xa) * (n - a)) / SUB;
}

/** Corrimiento (px) de una plataforma movil en un paso con decimales. */
export function moverAt(c: Course, i: number, n: number): number {
  const a = Math.floor(n);
  const o = c.moverOffset(i, a);
  return (o + (c.moverOffset(i, a + 1) - o) * (n - a)) / SUB;
}

/** Una pasada ideal por la largada, para saber donde van las huellas. */
function traceHint(): Float32Array {
  const course = new Course();
  course.reset(1);
  const r = new Runner(course);
  r.reset();
  const flips = [Math.floor(1.72 * STEPS_PER_SEC), Math.floor(3.4 * STEPS_PER_SEC)];
  const out: number[] = [];
  let lastX = 0;
  let lastY = r.y / SUB - MID;
  while (r.n < 500) {
    r.step(flips.includes(r.n + 1));
    const near = flips.some((s) => r.n > s - 52 && r.n < s + 78);
    if (!near || r.n % 8 !== 0) continue;
    const x = xAt(r.n) / SUB;
    const feet = r.on >= 0 ? r.y / SUB - r.dir * 9 : r.y / SUB - r.dir * MID;
    out.push(x, feet, Math.atan2(feet - lastY, x - lastX || 1));
    lastX = x;
    lastY = feet;
  }
  // El angulo del primero de cada grupo sale del siguiente.
  for (let i = 3; i < out.length; i += 3) if (out[i] - out[i - 3] > 40) out[i + 2] = 0;
  if (out.length) out[2] = 0;
  return new Float32Array(out);
}

