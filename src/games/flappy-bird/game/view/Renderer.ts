import { COLUMN_WIDTH, FLOOR_Y, FRUIT_RADIUS, STAGE_COLUMNS, VIEW_HEIGHT } from "../constants";
import { centerAt } from "../sim/Course";
import type { Run } from "../sim/Run";
import { COLUMN_PAD } from "./columnArt";
import { BirdView, FEATHERS, type Mood } from "./BirdView";
import type { Brush } from "./brush";
import { FRUIT_BOX, fruitColor, paintFruit } from "./fruitArt";
import { PLACES, placeAt } from "./landscapes";
import { paintText } from "./lettering";
import { Particles } from "./Particles";
import { Scenery } from "./Scenery";
import type { Viewport } from "./Viewport";

/** Lo que el juego le pide dibujar en cada cuadro. */
export interface Shot {
  run: Run | null;
  /** Distancia y hora interpoladas de la partida. */
  dist: number;
  time: number;
  /** Corrimiento del paisaje: no se reinicia entre partidas. */
  scroll: number;
  birdX: number;
  birdY: number;
  spin: number;
  mood: Mood;
  shakeX: number;
  shakeY: number;
}

const POPUP_LIFE = 0.8;
const POPUPS = 4;

/** Compone la hoja: paisaje, columnas, frutas, suelo, pajaro y pintura suelta. */
export class Renderer {
  readonly bird = new BirdView();
  readonly particles = new Particles();
  readonly scenery: Scenery;
  private readonly fruits = new Map<string, Brush>();
  private fruitRes = 0;
  private readonly popups = Array.from({ length: POPUPS }, () => ({ x: 0, y: 0, age: POPUP_LIFE }));
  private popupCursor = 0;
  private readonly popupArt = document.createElement("canvas");
  private clock = 0;

  private readonly ctx: CanvasRenderingContext2D;
  private readonly view: Viewport;

  constructor(
    ctx: CanvasRenderingContext2D,
    view: Viewport,
  ) {
    this.ctx = ctx;
    this.view = view;
    this.scenery = new Scenery(view);
    this.popupArt.width = 96;
    this.popupArt.height = 96;
    paintText(this.popupArt.getContext("2d")!, "+1", 48, 22, {
      size: 50, fill: "#fff3d6", streak: "#ffffff", ink: "#2b1d2b", weight: 2.9, outline: 1.7,
    });
  }

  resized(): void {
    this.scenery.resized();
  }

  reset(): void {
    this.particles.clear();
    this.bird.reset();
    for (const p of this.popups) p.age = POPUP_LIFE;
    this.scenery.reset();
  }

  /** Comio una fruta: salpicadura de su color y el +1. */
  ate(x: number, y: number, stage: number): void {
    this.particles.splash(x, y, fruitColor(placeAt(stage).id), 10);
    const p = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % POPUPS;
    p.x = x;
    p.y = y - 14;
    p.age = 0;
  }

  crash(x: number, y: number): void {
    this.particles.blot(x + 8, y, [255, 246, 222]);
    this.particles.feathers(x, y, 15, FEATHERS, 330);
    this.particles.splash(x + 6, y, [221, 59, 51], 7);
  }

  update(dt: number): void {
    this.clock += dt;
    this.particles.update(dt);
    for (const p of this.popups) p.age += dt;
    this.scenery.update(dt);
  }

  draw(s: Shot): void {
    const { ctx, view } = this;
    // La sacudida agranda apenas la hoja para que no se le vea el borde.
    const jolt = Math.max(Math.abs(s.shakeX), Math.abs(s.shakeY));
    const k = view.scale * (1 + (jolt * 2) / VIEW_HEIGHT);
    ctx.setTransform(k, 0, 0, k, (s.shakeX - jolt) * view.scale, (s.shakeY - jolt) * view.scale - view.top * k);
    this.scenery.drawBack(ctx, s.scroll);
    const origin = view.birdX - s.dist;
    if (s.run) this.drawCourse(s.run, origin, s.time);
    this.scenery.drawFront(ctx, s.scroll);
    if (s.run) this.drawFeet(s.run, origin);
    this.drawShadow(s.birdX, s.birdY);
    this.particles.draw(ctx, origin);
    this.bird.draw(ctx, s.birdX, s.birdY, s.mood, this.scenery.light, s.spin);
    for (const p of this.popups) {
      if (p.age >= POPUP_LIFE) continue;
      const t = p.age / POPUP_LIFE;
      const size = 46 * Math.min(1, 0.5 + t * 5);
      ctx.globalAlpha = Math.min(1, (1 - t) * 3);
      ctx.drawImage(this.popupArt, origin + p.x - size / 2, p.y - 18 - 40 * (1 - Math.pow(1 - t, 2)) - size / 2, size, size);
      ctx.globalAlpha = 1;
    }
  }

  private drawCourse(run: Run, origin: number, time: number): void {
    const { ctx, view } = this;
    for (const c of run.course.columns) {
      const x = origin + c.x;
      if (x + COLUMN_WIDTH + COLUMN_PAD < 0) continue;
      if (x - COLUMN_PAD > view.width) break;
      const stage = Math.floor(c.index / STAGE_COLUMNS);
      this.scenery.goTo(stage);
      const art = this.scenery.columns(stage);
      if (art.down.length === 0) continue;
      const mid = centerAt(c, time);
      const v = c.index % art.down.length;
      const up = art.up[v];
      const down = art.down[v];
      ctx.drawImage(down.canvas, x - COLUMN_PAD, mid - c.gap / 2 + down.top, down.width, down.bottom - down.top);
      ctx.drawImage(up.canvas, x - COLUMN_PAD, mid + c.gap / 2 + up.top, up.width, up.bottom - up.top);
    }
    for (const f of run.course.fruits) {
      if (f.taken) continue;
      const x = origin + f.x;
      if (x < -FRUIT_BOX) continue;
      if (x > view.width + FRUIT_BOX) break;
      const art = this.fruitFor(f.stage);
      const bob = Math.sin(this.clock * 3.2 + f.x) * 2.5;
      const size = FRUIT_BOX * 2 * (1 + Math.sin(this.clock * 4 + f.x) * 0.03);
      ctx.drawImage(art.canvas, x - size / 2, f.y + bob - size / 2, size, size);
    }
  }

  /** Sombra al pie de cada columna: la planta en el suelo. */
  private drawFeet(run: Run, origin: number): void {
    const { ctx, view } = this;
    ctx.fillStyle = "rgba(43,29,43,0.2)";
    for (const c of run.course.columns) {
      const x = origin + c.x;
      if (x + 120 < 0) continue;
      if (x - 60 > view.width) break;
      ctx.beginPath();
      ctx.ellipse(x + COLUMN_WIDTH * 0.32, FLOOR_Y + 15, COLUMN_WIDTH * 0.66, 5, 0, 0, 6.283);
      ctx.fill();
    }
  }

  private drawShadow(x: number, y: number): void {
    const { ctx } = this;
    const near = Math.max(0, Math.min(1, y / FLOOR_Y));
    ctx.fillStyle = `rgba(43,29,43,${0.08 + near * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(x - 4, FLOOR_Y + 10, FRUIT_RADIUS * (0.7 + near * 0.7), 3.6, 0, 0, 6.283);
    ctx.fill();
  }

  private fruitFor(stage: number): Brush {
    if (this.fruitRes !== this.view.scale) {
      this.fruitRes = this.view.scale;
      this.fruits.clear();
      for (const p of PLACES) this.fruits.set(p.id, paintFruit(p.id, this.fruitRes * 1.1));
    }
    return this.fruits.get(placeAt(stage).id)!;
  }
}
