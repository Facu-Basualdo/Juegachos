import {
  BOUNCE, DISC_R, GRAVITY, HOLE_R, REST_SPEED, TABLE_BOUNCE, VIEW_MAX_DT,
} from "./constants";
import { discCanvas, markPath } from "./disc";
import { computeLayout, type Layout } from "./layout";
import { COLS, ROWS, SIZE, idx, type Cell, type Player } from "./logic";
import { layer, type Ctx } from "./paint";
import { buildRack, lyingDisc, paintRoom, SHADOW_DX, SHADOW_DY, type Rack } from "./scene";

/** Ficha metida en el armazon. Las medidas van en casillas desde la fila 0. */
interface Held {
  player: Player;
  col: number;
  row: number;
  y: number;
  v: number;
  delay: number;
  rest: boolean;
  /** Ya toco la ficha de abajo (suena solo la primera vez). */
  landed: boolean;
}

/** Ficha que se solto por abajo y anda por la mesa (px CSS). */
interface Loose {
  player: Player;
  x: number;
  y: number;
  vx: number;
  vy: number;
  delay: number;
  floor: number;
  spin: number;
  squash: number;
  out: boolean;
  hits: number;
  alpha: number;
}

export interface BoardSounds {
  land(player: Player, speed: number): void;
  release(): void;
  table(player: Player, speed: number): void;
}

const WIN_STEP = 0.09; // escalonado de los cuatro aros
const TAU = Math.PI * 2;

/**
 * El juguete en un canvas: dibuja el estado que le pasa el Hud y anima la caida, la
 * linea ganadora y la apertura de la traba. Es solo vista: nunca demora una jugada ni
 * sabe de turnos. El bucle se duerme cuando no hay nada moviendose.
 */
export class BoardView {
  readonly canvas = document.createElement("canvas");
  private readonly ctx: Ctx;
  private readonly sounds: BoardSounds;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  private L!: Layout;
  private dpr = 1;
  private room!: HTMLCanvasElement;
  private rack!: Rack;
  private discs!: [HTMLCanvasElement, HTMLCanvasElement];
  private plug!: HTMLCanvasElement;
  private spriteR = 0;

  /** Ultimo tablero recibido y las fichas que lo representan. */
  private shown: Cell[] = new Array<Cell>(SIZE).fill(null);
  private readonly held: (Held | null)[] = new Array<Held | null>(SIZE).fill(null);
  private loose: Loose[] = [];
  private released = false;
  private latch = 0;

  private win: readonly number[] | null = null;
  private winT = 0;
  private releaseIn = Infinity;

  private preview: Player | null = null;
  private hover: number | null = null;
  private ghostX = 3;
  private ghostA = 0;
  private ghostCol = 3;

  private raf = 0;
  private last = 0;

  constructor(sounds: BoardSounds) {
    this.sounds = sounds;
    this.canvas.className = "scene";
    this.canvas.setAttribute("aria-hidden", "true");
    this.ctx = this.canvas.getContext("2d", { alpha: false })!;
  }

  // ---------- Entrada desde el Hud ----------

  /** Rearma todo para el tamano de pantalla y devuelve las medidas (para los botones). */
  resize(w: number, h: number, top: number, bottom: number): Layout {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.L = computeLayout(w, h, top, bottom);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    const room = layer(w, h, this.dpr);
    paintRoom(room.ctx, this.L);
    this.room = room.canvas;
    this.rack = buildRack(this.L, this.dpr);
    const r = this.L.c * DISC_R;
    this.spriteR = r + 1;
    this.discs = [discCanvas(0, r, this.dpr), discCanvas(1, r, this.dpr)];
    this.plug = this.buildPlug();
    this.loose = [];
    this.wake();
    return this.L;
  }

  /**
   * Muestra un tablero. Las fichas nuevas caen; si el tablero no continua al anterior
   * (partida nueva, otra mesa para mirar) se abre la traba y se carga el que llego.
   */
  show(cells: Cell[], win: readonly number[] | null, releaseAfter: number): void {
    const gone = this.shown.reduce<number>((n, o, i) => n + (o !== null && cells[i] !== o ? 1 : 0), 0);
    const empty = cells.every((o) => o === null);
    if (gone > 0) {
      if (empty || gone > 2) {
        if (!this.released) this.release();
        this.reset();
      } else {
        // Jugada propia que la base rechazo: se saca en silencio.
        cells.forEach((o, i) => {
          if (this.shown[i] !== null && this.shown[i] !== o) this.held[i] = null;
        });
      }
    }
    let fresh = 0;
    for (let row = ROWS - 1; row >= 0; row--) {
      for (let col = 0; col < COLS; col++) {
        const i = idx(row, col);
        const owner = cells[i];
        if (owner === null || this.held[i] || this.released) continue;
        this.held[i] = {
          player: owner, col, row,
          y: (this.L.ghostY - this.L.oy) / this.L.c,
          v: 0, delay: fresh * 0.03, rest: false, landed: false,
        };
        fresh++;
      }
    }
    this.shown = cells.slice();

    const full = cells.every((o) => o !== null);
    if ((win || full) && this.releaseIn === Infinity && !this.released) {
      this.win = win;
      this.winT = 0;
      this.releaseIn = releaseAfter;
    }
    this.wake();
  }

  setPreview(player: Player | null): void {
    if (this.preview === player) return;
    this.preview = player;
    this.wake();
  }

  setHover(col: number | null): void {
    if (this.hover === col) return;
    this.hover = col;
    this.wake();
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

  /** Avanza todo `dt` segundos. Devuelve false cuando ya no queda nada en movimiento. */
  private update(dt: number): boolean {
    let busy = this.updateHeld(dt);
    const falling = busy;
    if (this.updateLoose(dt)) busy = true;

    if (this.releaseIn !== Infinity) {
      // Los aros esperan a que la ultima ficha termine de caer; el reloj de la traba no.
      if (!falling) this.winT += dt;
      this.releaseIn -= dt;
      if (this.releaseIn <= 0) this.release();
      busy = true;
    }

    const latchTo = this.released && this.loose.some((d) => !d.out) ? 1 : 0;
    if (this.latch !== latchTo) {
      const step = dt * (latchTo ? 14 : 5);
      this.latch = latchTo ? Math.min(1, this.latch + step) : Math.max(0, this.latch - step);
      busy = true;
    }

    return this.updateGhost(dt) || busy;
  }

  private updateHeld(dt: number): boolean {
    let busy = false;
    const steps = Math.max(1, Math.ceil(dt * 240));
    const h = dt / steps;
    for (const d of this.held) {
      if (!d || d.rest) continue;
      busy = true;
      for (let s = 0; s < steps && !d.rest; s++) {
        if (d.delay > 0) {
          d.delay -= h;
          continue;
        }
        d.v += GRAVITY * h;
        d.y += d.v * h;
        if (d.y < d.row) continue;
        d.y = d.row;
        if (!d.landed || d.v > 5) this.sounds.land(d.player, d.v);
        d.landed = true;
        d.v *= -BOUNCE;
        if (-d.v < REST_SPEED) {
          d.v = 0;
          d.rest = true;
        }
      }
    }
    return busy;
  }

  private updateLoose(dt: number): boolean {
    const { c } = this.L;
    const exit = this.L.baseY + this.L.baseH;
    let busy = false;
    let write = 0;
    for (const d of this.loose) {
      const before = d.squash + d.alpha;
      if (d.delay > 0) {
        d.delay -= dt;
      } else if (d.hits < 3 || d.vy !== 0) {
        d.vy += GRAVITY * 0.8 * c * dt;
        d.y += d.vy * dt;
        if (!d.out && d.y > exit) {
          // Sale por abajo: recien ahi se abre hacia los costados.
          d.out = true;
          d.vx = (Math.random() - 0.5) * 13 * c + ((d.x - this.L.w / 2) / (3 * c)) * 2.5 * c;
        }
        if (d.y > d.floor && d.vy > 0) {
          d.y = d.floor;
          if (d.hits === 0) this.sounds.table(d.player, d.vy / c);
          d.hits++;
          d.vy = d.hits >= 3 ? 0 : -d.vy * TABLE_BOUNCE;
          d.vx *= 0.62;
        }
      }
      if (d.out) {
        d.x += d.vx * dt;
        d.spin += (d.vx / (c * DISC_R)) * dt;
      }
      // Despues del segundo pique se acuesta.
      if (d.hits >= 2) {
        d.vx *= Math.exp(-3.5 * dt);
        d.squash = Math.max(0.36, d.squash - dt * 2.6);
      }
      // Partida nueva en marcha: la mesa se despeja sola.
      if (!this.released && d.hits >= 2) d.alpha -= dt * 2.2;
      if (d.alpha <= 0 || d.x < -2 * c || d.x > this.L.w + 2 * c) {
        busy = true;
        continue;
      }
      const moving = d.delay > 0 || d.hits < 3 || Math.abs(d.vx) > 3;
      if (moving || d.squash + d.alpha !== before) busy = true;
      this.loose[write++] = d;
    }
    this.loose.length = write;
    return busy;
  }

  private updateGhost(dt: number): boolean {
    const visible = this.preview !== null && this.hover !== null && this.shown[idx(0, this.hover)] === null;
    if (visible) this.ghostCol = this.hover!;
    // Recien aparecida no cruza el tablero: ya esta en su columna.
    if (this.ghostA < 0.05) this.ghostX = this.ghostCol;
    const k = this.calm.matches ? 1 : 1 - Math.exp(-26 * dt);
    this.ghostX += (this.ghostCol - this.ghostX) * k;
    const to = visible ? 1 : 0;
    this.ghostA += (to - this.ghostA) * (visible ? 1 - Math.exp(-22 * dt) : 1);
    if (Math.abs(to - this.ghostA) < 0.01) this.ghostA = to;
    if (Math.abs(this.ghostCol - this.ghostX) < 0.002) this.ghostX = this.ghostCol;
    return this.ghostA !== to || this.ghostX !== this.ghostCol;
  }

  /** Corre la traba: todo lo que hay en el armazon pasa a caer hacia la mesa. */
  private release(): void {
    const { c, ox, oy, ground } = this.L;
    let any = false;
    this.held.forEach((d, i) => {
      if (!d) return;
      any = true;
      this.loose.push({
        player: d.player,
        x: ox + d.col * c,
        y: oy + d.y * c,
        vx: 0, vy: 0,
        // La columna se destraba de abajo hacia arriba, las del medio primero.
        delay: 0.05 + Math.abs(d.col - 3) * 0.018 + (ROWS - 1 - d.row) * 0.012,
        floor: ground + (Math.random() * 1.3 - 0.35) * c,
        spin: 0, squash: 1, out: false, hits: 0, alpha: 1,
      });
      this.held[i] = null;
    });
    // Las de atras se dibujan primero.
    this.loose.sort((a, b) => a.floor - b.floor);
    if (any) this.sounds.release();
    this.released = true;
    this.win = null;
    this.releaseIn = Infinity;
  }

  /** Deja el armazon listo para otra partida (las fichas sueltas siguen su camino). */
  private reset(): void {
    this.held.fill(null);
    this.released = false;
    this.win = null;
    this.releaseIn = Infinity;
  }

  // ---------- Dibujo ----------

  private draw(): void {
    const { ctx, L, rack } = this;
    const { c } = L;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.room, 0, 0);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.drawSunPlugs();
    ctx.drawImage(rack.back.canvas, rack.x, rack.y, rack.w, rack.h);
    this.drawLanding();

    for (const d of this.loose) if (!d.out) this.sprite(d.player, d.x, d.y);
    for (const d of this.held) {
      if (d && d.delay <= 0) this.sprite(d.player, L.ox + d.col * c, L.oy + d.y * c);
    }
    if (this.ghostA > 0.01 && this.preview !== null) {
      ctx.globalAlpha = this.ghostA * 0.86;
      this.sprite(this.preview, L.ox + this.ghostX * c, L.ghostY);
      ctx.globalAlpha = 1;
    }

    if (this.win) this.drawDimmed(this.win);
    ctx.drawImage(rack.front.canvas, rack.x, rack.y, rack.w, rack.h);
    const slide = this.latch * this.latch * (3 - 2 * this.latch) * c * 0.45;
    ctx.drawImage(
      rack.latch.canvas,
      L.x - c * 0.06 + slide,
      L.baseY + (L.baseH - rack.latchH) * 0.45,
      rack.latchW,
      rack.latchH,
    );
    if (this.win) this.drawWinners(this.win);
    this.drawLoose();
  }

  private sprite(player: Player, x: number, y: number): void {
    const r = this.spriteR;
    this.ctx.drawImage(this.discs[player], x - r, y - r, r * 2, r * 2);
  }

  /** Mancha de sombra que apaga el redondel de sol de una casilla ocupada. */
  private buildPlug(): HTMLCanvasElement {
    const r = this.L.c * 0.62;
    const { canvas, ctx } = layer(r * 2, r * 2, 1);
    const g = ctx.createRadialGradient(r, r, r * 0.35, r, r, r);
    g.addColorStop(0, "rgba(66,34,12,0.42)");
    g.addColorStop(1, "rgba(66,34,12,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, r * 2, r * 2);
    return canvas;
  }

  private drawSunPlugs(): void {
    const { ctx, L } = this;
    const { c } = L;
    const w = c * 1.24;
    for (const d of this.held) {
      if (!d || !d.landed) continue;
      const up = L.ground - (L.oy + d.row * c);
      const y = L.ground + up * SHADOW_DY;
      if (y > L.h + c) continue;
      const x = L.ox + d.col * c + up * SHADOW_DX;
      ctx.drawImage(this.plug, x - w / 2, y - w * 0.21, w, w * 0.42);
    }
  }

  /** Donde va a quedar la ficha: la marca del jugador punteada en el fondo de la casilla. */
  private drawLanding(): void {
    if (this.ghostA < 0.05 || this.preview === null) return;
    const col = this.ghostCol;
    let row = ROWS - 1;
    while (row >= 0 && this.shown[idx(row, col)] !== null) row--;
    if (row < 0) return;
    const { ctx, L } = this;
    const { c } = L;
    ctx.save();
    ctx.translate(L.ox + col * c, L.oy + row * c);
    ctx.globalAlpha = this.ghostA;
    ctx.fillStyle = this.preview === 0 ? "rgba(224,48,31,0.5)" : "rgba(248,190,28,0.5)";
    ctx.beginPath();
    ctx.arc(0, 0, c * HOLE_R, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255,250,236,0.9)";
    markPath(ctx, this.preview, c * 0.17);
    ctx.fill();
    ctx.restore();
  }

  /** Las que no ganaron se apagan, detras del panel. */
  private drawDimmed(win: readonly number[]): void {
    const { ctx, L } = this;
    const k = Math.min(1, this.winT / 0.2);
    if (k <= 0) return;
    ctx.fillStyle = `rgba(8,22,54,${0.62 * k})`;
    ctx.beginPath();
    for (const d of this.held) {
      if (!d || win.includes(idx(d.row, d.col))) continue;
      const x = L.ox + d.col * L.c;
      const y = L.oy + d.y * L.c;
      ctx.moveTo(x + L.c * DISC_R, y);
      ctx.arc(x, y, L.c * DISC_R, 0, TAU);
    }
    ctx.fill();
  }

  /** Aro blanco grueso en cada ganadora, uno detras del otro. */
  private drawWinners(win: readonly number[]): void {
    const { ctx, L } = this;
    const { c } = L;
    const order = [...win].sort((a, b) => (a % COLS) - (b % COLS) || a - b);
    order.forEach((cell, i) => {
      const t = Math.min(1, Math.max(0, (this.winT - i * WIN_STEP) / 0.18));
      if (t <= 0) return;
      const pop = this.calm.matches ? 1 : 1 + 0.35 * (1 - t) * (1 - t);
      const x = L.ox + (cell % COLS) * c;
      const y = L.oy + Math.floor(cell / COLS) * c;
      ctx.globalAlpha = t;
      ctx.lineWidth = c * 0.15;
      ctx.strokeStyle = "#0a2760";
      ctx.beginPath();
      ctx.arc(x, y, c * HOLE_R * pop, 0, TAU);
      ctx.stroke();
      ctx.lineWidth = c * 0.095;
      ctx.strokeStyle = "#fffdf2";
      ctx.beginPath();
      ctx.arc(x, y, c * HOLE_R * pop, 0, TAU);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }

  private drawLoose(): void {
    const { ctx, L } = this;
    const { c } = L;
    const r = c * DISC_R;
    for (const d of this.loose) {
      if (!d.out) continue;
      const up = Math.max(0, d.floor - d.y);
      ctx.globalAlpha = Math.max(0, d.alpha) * (0.45 / (1 + up / c));
      ctx.fillStyle = "#3e1f08";
      ctx.beginPath();
      ctx.ellipse(d.x + r * 0.25 + up * SHADOW_DX, d.floor + r * 0.2 + up * SHADOW_DY, r * 1.05, r * 0.36, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = Math.max(0, d.alpha);
      // De pie apoya en el canto; acostada, el centro baja hasta la mesa.
      const y = d.y - r * d.squash * 0.9 + r * 0.2;
      lyingDisc(ctx, d.x, y, r, d.player, d.squash, r * 0.34 * (1 - d.squash), d.spin, this.discs[d.player]);
    }
    ctx.globalAlpha = 1;
  }
}
