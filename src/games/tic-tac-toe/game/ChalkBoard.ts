import {
  CHALKS, FULL_WIPE_S, GRID_S, HALF_WIPE_S, STRIKE_DELAY_S, STRIKE_S, SWEEP_S, VIEW_MAX_DT, WHITE, WRITE_S,
} from "./constants";
import { ChalkSprite, layer, line, Route, seeded, trace, type Ctx, type Stroke, type Wipe } from "./chalk";
import type { Cell, Player } from "./logic";
import { buildEraser, computeLayout, drawChalkStick, paintSlate, type Layout } from "./slate";

/** Una marca en el pizarron, desde que se empieza a escribir hasta que no queda nada. */
interface Mark {
  player: Player;
  cell: number;
  sprite: ChalkSprite;
  /** Cuanto se escribio (0..1). */
  t: number;
  wipe: Wipe;
  /** Es la proxima en irse: el borrador la deja a medio borrar. */
  leaving: boolean;
  /** Ya no esta en el tablero: el borrador termina de llevarsela. */
  gone: boolean;
}

interface Dust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: string;
}

export interface BoardSounds {
  strike(): void;
  wipe(): void;
  sweep(): void;
}

const MAX_DUST = 220;
/** Trazos de cada marca en una casilla de 1 x 1: la X son dos tirones, la O una vuelta. */
const SHAPES: Record<Player, string[]> = {
  0: ["M0.23 0.22C0.38 0.4 0.6 0.58 0.79 0.79", "M0.78 0.21C0.62 0.4 0.42 0.58 0.22 0.8"],
  1: ["M0.54 0.2C0.28 0.17 0.18 0.36 0.19 0.53C0.2 0.72 0.36 0.82 0.52 0.81C0.72 0.8 0.83 0.64 0.81 0.47C0.79 0.29 0.64 0.17 0.45 0.22"],
};
/** Medio borrado: se lleva la mitad de arriba y el borrador queda estacionado ahi. */
const HALF_PATH: [number, number][] = [[0.14, 0.2], [0.84, 0.16], [0.16, 0.34], [0.86, 0.34], [0.72, 0.36]];
/** Borrado final: arranca donde quedo estacionado y pasa por toda la casilla. */
const FULL_PATH: [number, number][] = [
  [0.72, 0.36], [0.2, 0.16], [0.86, 0.18], [0.14, 0.4], [0.86, 0.48], [0.14, 0.64], [0.88, 0.74], [0.16, 0.86], [0.8, 0.9],
];

/**
 * El pizarron en un canvas: dibuja el estado que le pasa el Hud y anima la tiza y el
 * borrador. Es solo vista: nunca demora una jugada ni sabe de turnos. El bucle se
 * duerme cuando no hay nada moviendose.
 */
export class ChalkBoard {
  readonly canvas = document.createElement("canvas");
  private readonly ctx: Ctx;
  private readonly sounds: BoardSounds;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  private L!: Layout;
  private dpr = 1;
  private slate!: HTMLCanvasElement;
  /** Nube de lo que se fue borrando (a media resolucion). */
  private haze!: { canvas: HTMLCanvasElement; ctx: Ctx };
  private blob!: HTMLCanvasElement;
  private eraser!: HTMLCanvasElement;
  private eraserW = 0;
  private seed = 1;

  private shown: Cell[] = new Array<Cell>(9).fill(null);
  private marks: Mark[] = [];
  private grid: ChalkSprite | null = null;
  private gridT = 0;
  private gridOn = false;
  private ghosts: [ChalkSprite[], ChalkSprite[]] = [[], []];

  /** Linea ganadora mientras esta a la vista. */
  private win: readonly number[] | null = null;
  /** El tablero recibido ya termino (se tacha una sola vez aunque se redibuje). */
  private over = false;
  private winT = 0;
  private strike: ChalkSprite | null = null;
  private struck = false;
  private sweepIn = Infinity;

  /** Pizarron terminado que el borrador esta limpiando. */
  private old: HTMLCanvasElement | null = null;
  private sweepT = 0;
  private sweepRoute: Route | null = null;

  private preview: Player | null = null;
  private hover: number | null = null;

  private ex = 0;
  private ey = 0;
  private atHome = true;
  private readonly dust: Dust[] = [];
  private shake = 0;
  private raf = 0;
  private last = 0;

  constructor(sounds: BoardSounds) {
    this.sounds = sounds;
    this.canvas.className = "scene";
    this.canvas.setAttribute("aria-hidden", "true");
    this.ctx = this.canvas.getContext("2d", { alpha: false })!;
  }

  // ---------- Entrada desde el Hud ----------

  resize(w: number, h: number, wide: boolean, room: boolean): Layout {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const L = computeLayout(w, h, wide, room);
    this.L = L;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    const slate = layer(w, h, this.dpr);
    paintSlate(slate.ctx, L, this.dpr);
    this.slate = slate.canvas;
    this.haze = layer(w, h, 0.5);
    this.blob = this.buildBlob(L.cell * 0.2);
    this.eraserW = L.cell * 0.44;
    this.eraser = buildEraser(this.eraserW, this.dpr);
    this.ex = L.homeX;
    this.ey = L.homeY;
    this.atHome = true;
    this.grid = this.buildGrid();
    this.ghosts = [[], []];
    for (const p of [0, 1] as const) {
      for (let c = 0; c < 9; c++) this.ghosts[p].push(this.buildMark(p, c));
    }
    // Lo escrito se vuelve a trazar en su lugar nuevo.
    for (const m of this.marks) {
      m.sprite = this.buildMark(m.player, m.cell);
      Object.assign(m.wipe, this.buildWipe(m.cell));
    }
    if (this.win) this.strike = this.buildStrike(this.win);
    this.old = null;
    this.wake();
    return L;
  }

  /** La cuadricula se dibuja al empezar y se borra con todo lo demas. */
  setGrid(on: boolean): void {
    if (this.gridOn === on) return;
    this.gridOn = on;
    this.gridT = 0;
    this.wake();
  }

  /**
   * Muestra un tablero. Lo nuevo se escribe y lo que ya no esta se borra; si no continua
   * al anterior (partida nueva, otra mesa para mirar) el borrador pasa por todo.
   */
  show(cells: Cell[], removable: number | null, win: readonly number[] | null, sweepAfter: number): void {
    const changed = this.shown.reduce<number>((n, o, i) => n + (o !== null && cells[i] !== o ? 1 : 0), 0);
    if (changed > 2 || (changed > 0 && cells.every((o) => o === null))) {
      this.restart();
    } else {
      for (const m of this.marks) if (cells[m.cell] !== m.player) m.gone = true;
    }
    cells.forEach((owner, cell) => {
      if (owner === null || this.shown[cell] === owner) return;
      this.marks.push({
        player: owner, cell,
        sprite: this.buildMark(owner, cell),
        t: 0,
        wipe: this.buildWipe(cell),
        leaving: false, gone: false,
      });
    });
    for (const m of this.marks) {
      m.leaving = !m.gone && m.cell === removable;
      if (!m.leaving && !m.gone) m.wipe.half = 0;
    }
    this.shown = cells.slice();

    if (win && !this.over) {
      this.over = true;
      this.win = win;
      this.winT = 0;
      this.struck = false;
      this.strike = this.buildStrike(win);
      this.sweepIn = sweepAfter;
    }
    this.wake();
  }

  /** Borra lo que haya y se queda sin cuadricula (pantallas de inicio y de fin). */
  clear(): void {
    this.restart();
    this.setGrid(false);
    this.wake();
  }

  private restart(): void {
    if (this.marks.length) this.sweep();
    this.win = null;
    this.over = false;
    this.sweepIn = Infinity;
    this.shown.fill(null);
  }

  setPreview(player: Player | null): void {
    if (this.preview === player) return;
    this.preview = player;
    this.wake();
  }

  setHover(cell: number | null): void {
    if (this.hover === cell) return;
    this.hover = cell;
    this.wake();
  }

  // ---------- Dibujos ----------

  private rnd(): () => number {
    return seeded(this.seed++ * 7919);
  }

  private buildMark(player: Player, cell: number): ChalkSprite {
    const { gx, gy, cell: c } = this.L;
    const rnd = this.rnd();
    const x = gx + (cell % 3) * c + (rnd() - 0.5) * c * 0.05;
    const y = gy + Math.floor(cell / 3) * c + (rnd() - 0.5) * c * 0.05;
    const strokes = SHAPES[player].map((d) => trace(scalePath(d, 24), c / 24, x, y, c * 0.008, rnd));
    return new ChalkSprite(strokes, Math.max(5, c * 0.085), CHALKS[player], this.dpr, rnd);
  }

  private buildGrid(): ChalkSprite {
    const { gx, gy, cell: c } = this.L;
    const rnd = this.rnd();
    const o = c * 0.04;
    const s = c * 3;
    const strokes: Stroke[] = [
      line(gx + c, gy + o, gx + c - o * 0.5, gy + s - o, c * 0.012, rnd),
      line(gx + c * 2, gy + o * 0.4, gx + c * 2 + o * 0.5, gy + s - o * 0.3, c * 0.012, rnd),
      line(gx + o * 0.3, gy + c, gx + s - o, gy + c - o * 0.6, c * 0.012, rnd),
      line(gx + o, gy + c * 2 + o * 0.4, gx + s - o * 0.4, gy + c * 2, c * 0.012, rnd),
    ];
    return new ChalkSprite(strokes, Math.max(3.4, c * 0.042), WHITE, this.dpr, rnd);
  }

  private buildStrike(win: readonly number[]): ChalkSprite {
    const { gx, gy, cell: c } = this.L;
    const at = (i: number): [number, number] => [gx + ((i % 3) + 0.5) * c, gy + (Math.floor(i / 3) + 0.5) * c];
    const [ax, ay] = at(win[0]);
    const [bx, by] = at(win[2]);
    const k = (c * 0.44) / Math.hypot(bx - ax, by - ay);
    const rnd = this.rnd();
    const stroke = line(
      ax - (bx - ax) * k, ay - (by - ay) * k + c * 0.03,
      bx + (bx - ax) * k, by + (by - ay) * k - c * 0.03,
      c * 0.02, rnd,
    );
    return new ChalkSprite([stroke], Math.max(8, c * 0.12), WHITE, this.dpr, rnd);
  }

  private buildWipe(cell: number): Wipe {
    const { gx, gy, cell: c } = this.L;
    const x = gx + (cell % 3) * c;
    const y = gy + Math.floor(cell / 3) * c;
    const route = (path: [number, number][]): Route => new Route([path.flatMap(([u, v]) => [x + u * c, y + v * c])]);
    return { halfRoute: route(HALF_PATH), fullRoute: route(FULL_PATH), width: c * 0.3, half: 0, full: 0 };
  }

  private buildBlob(r: number): HTMLCanvasElement {
    const { canvas, ctx } = layer(r * 2, r * 2, 0.5);
    const g = ctx.createRadialGradient(r, r, 0, r, r, r);
    g.addColorStop(0, "rgba(232,238,226,0.022)");
    g.addColorStop(1, "rgba(232,238,226,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, r * 2, r * 2);
    return canvas;
  }

  // ---------- Animacion ----------

  private wake(): void {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number): void => {
    const dt = Math.min((now - this.last) / 1000, VIEW_MAX_DT);
    this.last = now;
    const busy = this.update(dt);
    this.draw();
    this.raf = busy ? requestAnimationFrame(this.frame) : 0;
  };

  private update(dt: number): boolean {
    let busy = false;
    this.pen = null;

    if (this.gridOn && this.gridT < 1 && !(this.old && this.sweepT < 0.6)) {
      this.gridT = Math.min(1, this.gridT + dt / GRID_S);
      this.writeWith(this.grid!.route.at(this.gridT), WHITE, 1, dt);
      busy = true;
    }
    for (const m of this.marks) {
      if (m.t >= 1) continue;
      m.t = Math.min(1, m.t + dt / WRITE_S);
      this.writeWith(m.sprite.route.at(m.t), CHALKS[m.player], 1, dt);
      busy = true;
    }
    if (this.win) busy = this.updateWin(dt) || busy;
    busy = this.updateEraser(dt) || busy;
    busy = this.updateDust(dt) || busy;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt / 0.2);
      busy = true;
    }
    return busy;
  }

  /** La mano que escribe en este cuadro (solo una se dibuja). */
  private pen: { x: number; y: number; color: string } | null = null;

  private writeWith(tip: Route, color: string, force: number, dt: number): void {
    this.pen = { x: tip.x, y: tip.y, color };
    const n = dt * 110 * force;
    for (let i = 0; i < n || Math.random() < n - i; i++) this.puff(tip.x, tip.y, color, force);
  }

  private puff(x: number, y: number, color: string, force: number): void {
    if (this.dust.length >= MAX_DUST) return;
    const a = Math.random() * Math.PI * 2;
    const v = Math.random() * 46 * force;
    this.dust.push({
      x: x + (Math.random() - 0.5) * 6, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6,
      life: 0.35 + Math.random() * 0.55, size: 0.8 + Math.random() * 1.5, color,
    });
  }

  private updateWin(dt: number): boolean {
    this.winT += dt;
    this.sweepIn -= dt;
    const t = (this.winT - STRIKE_DELAY_S) / STRIKE_S;
    if (t > 0 && !this.struck) {
      if (this.winT - dt <= STRIKE_DELAY_S) this.sounds.strike();
      this.writeWith(this.strike!.route.at(t), WHITE, 4, dt);
      if (t >= 1) {
        this.struck = true;
        if (!this.calm.matches) this.shake = 1;
      }
    }
    if (this.sweepIn <= 0) {
      this.sweep();
      this.win = null;
      this.sweepIn = Infinity;
    }
    return true;
  }

  /** Congela lo que hay y manda al borrador a limpiarlo de tres pasadas. */
  private sweep(): void {
    const { w, h, gx, gy, cell: c } = this.L;
    const snap = layer(w, h, this.dpr);
    this.drawInk(snap.ctx);
    this.old = snap.canvas;
    this.sweepT = 0;
    const l = gx - c * 0.05;
    const r = gx + c * 3.05;
    this.sweepRoute = new Route([[
      l, gy + c * 0.2, r, gy + c * 0.42, l, gy + c * 0.95, r, gy + c * 1.4,
      l, gy + c * 1.9, r, gy + c * 2.35, l, gy + c * 2.85,
    ]]);
    this.marks = [];
    this.strike = null;
    this.gridT = 0;
    this.fadeHaze(0.5);
    this.sounds.sweep();
  }

  private updateEraser(dt: number): boolean {
    if (this.old) {
      this.sweepT += dt / SWEEP_S;
      const p = this.sweepRoute!.at(this.sweepT);
      this.smear(this.ex, this.ey, p.x, p.y, 2.6);
      this.ex = p.x;
      this.ey = p.y;
      this.atHome = false;
      if (this.sweepT >= 1) this.old = null;
      return true;
    }
    // Primero termina de llevarse las que ya no estan; despues marca la proxima.
    const job = this.marks.find((m) => m.gone) ?? this.marks.find((m) => m.leaving && m.wipe.half < 1 && m.t >= 1);
    if (job) {
      const { wipe } = job;
      const route = job.gone ? wipe.fullRoute : wipe.halfRoute;
      const t = job.gone ? wipe.full : wipe.half;
      route.at(t);
      if (t > 0 || this.travel(route.x, route.y, dt)) {
        if (t === 0) {
          this.fadeHaze(0.14);
          if (job.gone) this.sounds.wipe();
        }
        const fromX = route.x;
        const fromY = route.y;
        if (job.gone) wipe.full = Math.min(1, wipe.full + dt / FULL_WIPE_S + 1e-4);
        else wipe.half = Math.min(1, wipe.half + dt / HALF_WIPE_S + 1e-4);
        route.at(job.gone ? wipe.full : wipe.half);
        this.ex = route.x;
        this.ey = route.y;
        this.smear(fromX, fromY, this.ex, this.ey, 1);
        if (wipe.full >= 1) this.marks.splice(this.marks.indexOf(job), 1);
      }
      this.atHome = false;
      return true;
    }
    if (this.marks.some((m) => m.leaving)) return false; // estacionado sobre la que se va
    if (this.atHome) return false;
    this.atHome = this.travel(this.L.homeX, this.L.homeY, dt);
    return true;
  }

  /** Lleva el borrador hacia un punto; true cuando llego. */
  private travel(x: number, y: number, dt: number): boolean {
    const dx = x - this.ex;
    const dy = y - this.ey;
    const d = Math.hypot(dx, dy);
    const step = Math.max(d * (1 - Math.exp(-26 * dt)), this.L.cell * 9 * dt);
    if (d <= step || d < this.L.cell * 0.04) {
      this.ex = x;
      this.ey = y;
      return true;
    }
    this.ex += (dx / d) * step;
    this.ey += (dy / d) * step;
    return false;
  }

  /** Lo borrado hace rato se va limpiando: el centro queda sucio pero nunca blanco. */
  private fadeHaze(amount: number): void {
    const { ctx } = this.haze;
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = amount;
    ctx.fillRect(0, 0, this.L.w, this.L.h);
    ctx.globalCompositeOperation = "source-over";
  }

  /** Deja la nube de lo borrado. */
  private smear(x0: number, y0: number, x1: number, y1: number, size: number): void {
    const { ctx } = this.haze;
    const r = this.L.cell * 0.2 * size;
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r * 0.35)));
    ctx.globalAlpha = size > 1 ? 0.6 : 1;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      ctx.drawImage(this.blob, x0 + (x1 - x0) * t - r, y0 + (y1 - y0) * t - r, r * 2, r * 2);
    }
  }

  private updateDust(dt: number): boolean {
    let write = 0;
    const drag = Math.exp(-4 * dt);
    for (const d of this.dust) {
      d.life -= dt;
      if (d.life <= 0) continue;
      d.vx *= drag;
      d.vy = d.vy * drag + 150 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      this.dust[write++] = d;
    }
    this.dust.length = write;
    return write > 0;
  }

  // ---------- Dibujo ----------

  private draw(): void {
    const { ctx, L, dpr } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    const k = this.shake * this.shake * 3 * dpr;
    const sx = k ? Math.sin(this.shake * 40) * k : 0;
    const sy = k ? Math.cos(this.shake * 31) * k * 0.6 : 0;
    ctx.drawImage(this.slate, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, sx, sy);
    ctx.drawImage(this.haze.canvas, 0, 0, L.w, L.h);

    if (this.old) {
      // El borrador se lleva el pizarron viejo a medida que pasa.
      const o = this.old.getContext("2d")!;
      o.globalCompositeOperation = "destination-out";
      o.lineCap = "round";
      o.lineJoin = "round";
      o.lineWidth = L.cell * 0.72;
      this.sweepRoute!.draw(o, this.sweepT);
      o.stroke();
      ctx.drawImage(this.old, 0, 0, L.w, L.h);
    }
    this.drawInk(ctx);
    this.drawPreview();

    for (const d of this.dust) {
      ctx.globalAlpha = Math.min(0.8, d.life * 1.6);
      ctx.fillStyle = d.color;
      ctx.fillRect(d.x, d.y, d.size, d.size);
    }
    ctx.globalAlpha = 1;
    this.drawEraser();
    if (this.pen && !this.calm.matches) {
      const c = L.cell;
      drawChalkStick(ctx, this.pen.x, this.pen.y, c * 0.3, c * 0.075, 0.85, this.pen.color, false);
    }
  }

  /** Cuadricula, marcas y tachado. */
  private drawInk(ctx: Ctx): void {
    if (this.grid) this.grid.draw(ctx, this.gridT);
    // Con la linea hecha, las demas marcas quedan atras.
    const fade = this.win ? Math.min(1, Math.max(0, (this.winT - STRIKE_DELAY_S) / 0.15)) : 0;
    for (const m of this.marks) {
      const out = this.win && !this.win.includes(m.cell);
      ctx.globalAlpha = out ? 1 - 0.68 * fade : 1;
      const wiped = m.wipe.half > 0 || m.wipe.full > 0;
      m.sprite.draw(ctx, m.t, wiped ? m.wipe : null);
    }
    ctx.globalAlpha = 1;
    if (this.win && this.strike) this.strike.draw(ctx, (this.winT - STRIKE_DELAY_S) / STRIKE_S);
  }

  /** Bajo el puntero, apenas apoyada, la marca que se escribiria. */
  private drawPreview(): void {
    if (this.preview === null || this.hover === null || this.shown[this.hover] !== null) return;
    this.ctx.globalAlpha = 0.24;
    this.ghosts[this.preview][this.hover].draw(this.ctx);
    this.ctx.globalAlpha = 1;
  }

  private drawEraser(): void {
    const { ctx, L } = this;
    const big = this.old ? 1.5 : 1;
    // En la repisa se ve del tamano de la repisa; en la mano, del de la casilla.
    const home = Math.min(1, Math.hypot(this.ex - L.homeX, this.ey - L.homeY) / L.cell);
    const shelf = Math.min(1, (L.h - L.tray) * 1.7 / this.eraserW);
    const s = (shelf + (1 - shelf) * home) * big;
    const pad = this.eraserW * 0.16;
    const w = this.eraserW + pad * 2;
    const h = this.eraserW * 0.46 + pad * 2;
    ctx.save();
    ctx.translate(this.ex, this.ey);
    ctx.rotate(-0.3 * home);
    ctx.scale(s, s);
    ctx.drawImage(this.eraser, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

/** Agranda las coordenadas de un path (el muestreo de trazos trabaja en unidades grandes). */
function scalePath(d: string, k: number): string {
  return d.replace(/-?\d*\.?\d+/g, (n) => String(Number(n) * k));
}
