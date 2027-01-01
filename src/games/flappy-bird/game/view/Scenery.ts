import { FLOOR_Y, WIPE_SECONDS } from "../constants";
import { makeRng } from "../sim/rng";
import { Brush, type Painting } from "./brush";
import { paintColumns, type ColumnArt } from "./columnArt";
import { css, shade, type RGB } from "./color";
import { lightAt, placeAt } from "./landscapes";
import { TILE, type Sheets } from "./landscapes/types";
import type { Light } from "./light";
import {
  CLOUD_BAND,
  DISC_SIZE,
  ROOF_BOTTOM,
  ROOF_TOP,
  SKY_SIZE,
  paintClouds,
  paintDisc,
  paintRoof,
  paintSky,
} from "./sky";
import type { Viewport } from "./Viewport";

/** Cuanto se corre cada hoja por unidad volada. */
const PARALLAX = { clouds: 0.035, far: 0.08, mid: 0.2, near: 0.46, front: 1.4 } as const;
/** Presupuesto de pintura por cuadro (ms): en reposo, y cuando el tramo ya esta encima. */
const BUDGET_IDLE = 2.5;
const BUDGET_URGENT = 9;
const HORIZON = 560;
/** Cuantas cerdas tiene el frente de la pincelada que trae el paisaje nuevo. */
const BRISTLES = 150;

/** Un tramo pintado: todas las hojas de un lugar a una hora. */
class Scene {
  readonly light: Light;
  readonly sky: Brush;
  readonly disc: Brush;
  readonly clouds: Brush;
  readonly roof: Brush;
  readonly sheets: Sheets;
  readonly columns: ColumnArt = { up: [], down: [] };
  private readonly job: Painting;
  done = false;

  readonly stage: number;
  readonly res: number;
  readonly bottom: number;

  constructor(
    stage: number,
    res: number,
    bottom: number,
  ) {
    this.stage = stage;
    this.res = res;
    this.bottom = bottom;
    const place = placeAt(stage);
    this.light = lightAt(stage);
    const seed = 1009 * (stage + 1);
    const rng = (k: number) => makeRng(seed + k);
    const soft = Math.min(1, res);
    this.sky = new Brush(SKY_SIZE, 0, SKY_SIZE, soft, rng(1));
    this.disc = new Brush(DISC_SIZE, 0, DISC_SIZE, res, rng(2));
    this.clouds = new Brush(TILE, 0, CLOUD_BAND, soft, rng(3), TILE);
    this.roof = new Brush(TILE, ROOF_TOP, ROOF_BOTTOM, res, rng(4), TILE);
    this.sheets = {
      far: new Brush(TILE, 270, 640, res * 0.8, rng(5), TILE),
      mid: new Brush(TILE, 350, 640, res, rng(6), TILE),
      near: new Brush(TILE, 470, 640, res, rng(7), TILE),
      ground: new Brush(TILE, FLOOR_Y - 20, bottom, res, rng(8), TILE),
      front: new Brush(TILE, -100, 4, res, rng(9), TILE),
    };
    const self = this;
    this.job = (function* (): Painting {
      yield* paintSky(self.sky, self.light);
      paintDisc(self.disc, self.light);
      yield;
      // Las columnas primero: son lo unico que no puede faltar cuando llega el tramo.
      yield* paintColumns(self.columns, place.id, self.light, res, seed);
      yield* paintClouds(self.clouds, self.light, rng(10));
      yield* paintRoof(self.roof, self.light);
      yield* place.paint(self.sheets, self.light);
      for (const b of Object.values(self.sheets)) {
        b.grain();
        yield;
      }
    })();
  }

  /** Pinta un rato. Devuelve true cuando el tramo quedo listo. */
  pump(budget: number): boolean {
    const until = performance.now() + budget;
    while (!this.done && performance.now() < until) this.done = this.job.next().done === true;
    return this.done;
  }

  /** Suelta la memoria de los lienzos sin esperar al recolector. */
  free(keepColumns: boolean): void {
    for (const b of [this.sky, this.disc, this.clouds, this.roof, ...Object.values(this.sheets)]) b.canvas.width = 0;
    if (!keepColumns) for (const b of [...this.columns.up, ...this.columns.down]) b.canvas.width = 0;
  }
}

/**
 * El paisaje: pinta el tramo que viene de a ratitos mientras se vuela, y cuando llega lo
 * trae con una pincelada que cruza la pantalla.
 */
export class Scenery {
  private readonly view: Viewport;
  private current: Scene;
  private next: Scene | null = null;
  /** Columnas de tramos ya pasados que todavia se ven detras del pajaro. */
  private readonly oldColumns = new Map<number, ColumnArt>();
  private wanted = 0;
  private wipe = -1;
  private drift = 0;
  private readonly jag: number[] = [];
  private readonly halo: number[] = [];
  /** Avisa cuando arranca la pincelada que trae un tramo. */
  onArrive: (stage: number) => void = () => {};

  constructor(view: Viewport) {
    this.view = view;
    this.current = this.make(0);
    const rng = makeRng(4242);
    let level = 0;
    for (let i = 0; i <= BRISTLES; i++) {
      // Mechones: varias cerdas juntas a la misma altura, y alguna suelta que se adelanta.
      if (rng() < 0.16) level = rng() * 80;
      const stray = rng() < 0.12 ? -rng() * 60 : 0;
      this.jag.push(level + rng() * 16 + stray);
      this.halo.push(8 + level * 0.25 + rng() * 22);
    }
  }

  get light(): Light {
    return this.wipe > 0.5 && this.next ? this.next.light : this.current.light;
  }

  private make(stage: number): Scene {
    return new Scene(stage, this.view.scale, Math.max(FLOOR_Y + 116, this.view.bottom + 30));
  }

  /** Vuelve al primer tramo (partida nueva). */
  reset(): void {
    this.wanted = 0;
    this.wipe = -1;
    this.forget();
    if (this.current.stage !== 0) {
      // La hoja de salida se trae igual que las demas: con una pincelada.
      this.next?.free(false);
      this.next = this.make(0);
    } else if (this.next && this.next.stage !== 1) {
      this.next.free(false);
      this.next = null;
    }
  }

  /** La primera columna de este tramo ya esta a la vista. */
  goTo(stage: number): void {
    this.wanted = Math.max(this.wanted, stage);
  }

  /** Rehace lo pintado si la ventana cambio lo suficiente como para notarse. */
  resized(): void {
    const ratio = this.view.scale / this.current.res;
    if (ratio < 1.2 && ratio > 0.7 && this.view.bottom <= this.current.bottom) return;
    const { stage } = this.current;
    this.current.free(false);
    this.next?.free(false);
    this.next = null;
    this.wipe = -1;
    this.forget();
    this.current = this.make(stage);
    this.current.pump(600);
  }

  private forget(): void {
    for (const art of this.oldColumns.values()) for (const b of [...art.up, ...art.down]) b.canvas.width = 0;
    this.oldColumns.clear();
  }

  update(dt: number): void {
    this.drift += dt * 5;
    if (!this.current.done) {
      this.current.pump(BUDGET_URGENT + 3);
      return;
    }
    if (!this.next) this.next = this.make(this.current.stage + 1);
    // O el tramo siguiente ya se ve venir, o es una partida nueva y hay que volver al primero.
    const pending = this.next.stage === 0 || this.wanted > this.current.stage;
    const ready = this.next.pump(pending ? BUDGET_URGENT : BUDGET_IDLE);
    if (this.wipe < 0) {
      if (pending && ready) {
        this.wipe = 0;
        this.onArrive(this.next.stage);
      }
      return;
    }
    this.wipe += dt / WIPE_SECONDS;
    if (this.wipe < 1) return;
    const old = this.current;
    old.free(true);
    if (this.next.stage > old.stage) this.oldColumns.set(old.stage, old.columns);
    for (const [stage, art] of this.oldColumns) {
      if (stage >= this.next.stage - 1) continue;
      for (const b of [...art.up, ...art.down]) b.canvas.width = 0;
      this.oldColumns.delete(stage);
    }
    this.current = this.next;
    this.next = null;
    this.wipe = -1;
  }

  /** Columnas pintadas de un tramo (o las del actual si todavia no secaron). */
  columns(stage: number): ColumnArt {
    if (this.next?.stage === stage && this.next.columns.down.length > 1) return this.next.columns;
    return this.oldColumns.get(stage) ?? this.current.columns;
  }

  /** Todo lo que va detras de las columnas. */
  drawBack(ctx: CanvasRenderingContext2D, dist: number): void {
    this.layered(ctx, this.view.top, FLOOR_Y + 20, true, (s) => this.paintBack(ctx, s, dist));
  }

  /** El suelo y el primer plano, por delante de las columnas. */
  drawFront(ctx: CanvasRenderingContext2D, dist: number): void {
    this.layered(ctx, FLOOR_Y - 20, this.view.bottom, false, (s) => {
      this.tile(ctx, s.sheets.ground, dist, 0);
      this.tile(ctx, s.sheets.front, dist * PARALLAX.front, this.view.bottom);
    });
  }

  private paintBack(ctx: CanvasRenderingContext2D, s: Scene, dist: number): void {
    const { top, width } = this.view;
    const h = FLOOR_Y + 20 - top;
    // El cielo cubre parejo: se recorta, no se deforma.
    const k = Math.max(width, h) / SKY_SIZE;
    ctx.drawImage(s.sky.canvas, 0, 0, s.sky.canvas.width * Math.min(1, width / (SKY_SIZE * k)), s.sky.canvas.height,
      0, top, Math.min(width, SKY_SIZE * k), h);
    // Siempre por debajo del banco de nubes del techo.
    const dy = Math.max(92, top + (HORIZON - top) * s.light.discY);
    ctx.drawImage(s.disc.canvas, width * 0.76 - DISC_SIZE / 2, dy - DISC_SIZE / 2, DISC_SIZE, DISC_SIZE);
    this.tile(ctx, s.clouds, dist * PARALLAX.clouds + this.drift, top * 0.55);
    this.tile(ctx, s.sheets.far, dist * PARALLAX.far, 0);
    this.tile(ctx, s.sheets.mid, dist * PARALLAX.mid, 0);
    this.tile(ctx, s.sheets.near, dist * PARALLAX.near, 0);
    this.tile(ctx, s.roof, dist * 0.6, 0);
  }

  private tile(ctx: CanvasRenderingContext2D, b: Brush, scroll: number, y: number): void {
    // Un pelo de mas a lo ancho: sin el solape se ve una raya finita en cada union.
    const lap = 1.5 / this.view.scale;
    for (let x = -(((scroll % TILE) + TILE) % TILE); x < this.view.width; x += TILE) {
      ctx.drawImage(b.canvas, x, y + b.top, TILE + lap, b.bottom - b.top);
    }
  }

  /** Dibuja el tramo actual y, si hay pincelada en curso, el nuevo recortado a lo pintado. */
  private layered(
    ctx: CanvasRenderingContext2D,
    y0: number,
    y1: number,
    wet: boolean,
    draw: (s: Scene) => void,
  ): void {
    draw(this.current);
    if (this.wipe < 0 || !this.next) return;
    const t = this.wipe * this.wipe * (3 - 2 * this.wipe);
    const front = this.view.width + 30 - t * (this.view.width + 230);
    if (wet) {
      // El borde de la pincelada: papel crudo que asoma entre un paisaje y el otro.
      this.edge(ctx, front, y0, y1, true);
      const paper: RGB = shade(this.next.light.sky[2], 0.55);
      ctx.fillStyle = css(paper);
      ctx.fill();
    }
    ctx.save();
    this.edge(ctx, front, y0, y1, false);
    ctx.clip();
    draw(this.next);
    ctx.restore();
  }

  /** Contorno con cerdas. Las filas salen de la altura total, asi atras y adelante coinciden. */
  private edge(ctx: CanvasRenderingContext2D, front: number, y0: number, y1: number, halo: boolean): void {
    const { top, bottom, width } = this.view;
    const row = (bottom - top) / BRISTLES;
    ctx.beginPath();
    ctx.moveTo(width + 2, y0);
    for (let i = 0; i < BRISTLES; i++) {
      const a = Math.max(y0, top + i * row);
      const z = Math.min(y1, top + (i + 1) * row);
      if (z <= a) continue;
      const x = front + this.jag[i] + Math.sin(i * 0.13) * 40 - (halo ? this.halo[i] : 0);
      ctx.lineTo(x + 3, a);
      ctx.lineTo(x, (a + z) / 2);
      ctx.lineTo(x + 3, z);
    }
    ctx.lineTo(width + 2, y1);
    ctx.closePath();
  }
}
