import { CAR_LENGTH, MAX_SPEED } from "../constants";
import type { Obstacles } from "../obstacles";
import type { RemoteCar } from "../Remotes";
import type { Track } from "../tracks";
import { Camera } from "./Camera";
import { Cars, type CarLook } from "./Cars";
import { Effects, Emitter, type Motion } from "./Effects";
import { Ground } from "./Ground";
import { Hazards } from "./Hazards";
import { Minimap } from "./Minimap";
import { Props } from "./Props";
import { buildScenery } from "./scenery";
import { Weather } from "./Weather";

/** El auto propio, ya interpolado entre dos pasos de fisica. */
export interface OwnCar extends Motion, CarLook {}

/** Todo lo que cambia de un cuadro al otro. */
export interface Frame {
  me: OwnCar;
  color: string;
  remotes: RemoteCar[];
  ghost: { x: number; y: number; angle: number } | null;
  /** Rebufo (0 a 1) y de quien. */
  draft: number;
  draftFrom: RemoteCar | null;
  /** En el menu no hay auto en carrera: la camara pasea por el circuito. */
  tour: { x: number; y: number; vx: number; vy: number; angle: number } | null;
}

/**
 * Arma cada cuadro, de abajo hacia arriba: piso cocinado, reflejos, marcas, lo que
 * juega en la pista, autos con sus luces y efectos, lo construido, el clima y el mapa.
 */
export class Renderer {
  readonly camera = new Camera();
  readonly effects = new Effects();
  private readonly cars = new Cars();
  private readonly own = new Emitter();
  private readonly others = new WeakMap<RemoteCar, Emitter>();
  private readonly look: CarLook = { x: 0, y: 0, angle: 0, steer: 0, braking: false, flame: 0, flameColor: "#9fe8ff", lights: 0.6 };
  private readonly rival: Motion = { x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0, slip: 0, level: 0, drifting: false };

  private track: Track | null = null;
  private obstacles: Obstacles | null = null;
  private ground: Ground | null = null;
  private props: Props | null = null;
  private hazards: Hazards | null = null;
  private weather: Weather | null = null;
  private minimap: Minimap | null = null;
  private res = 0;
  private dpr = 1;
  private w = 1;
  private h = 1;
  private windT = 0;
  /** Alto de la cinta de la sala: en pantalla angosta llega hasta el minimapa. */
  topInset = 0;

  resize(w: number, h: number, dpr: number): void {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.camera.resize(w, h);
    this.camera.snap();
    // Las baldosas se cocinan a la resolucion con la que se van a ver.
    if (this.track && Math.abs(this.tileRes() - this.res) > 0.12) this.buildWorld();
    else if (this.track) this.minimap = new Minimap(this.track, this.obstacles!, ...this.mapSize());
  }

  private get small(): boolean {
    return Math.min(this.w, this.h) < 560;
  }

  private tileRes(): number {
    return Math.min(1.6, Math.max(1, Camera.baseZoom(this.w, this.h) * this.dpr));
  }

  private mapSize(): [number, number] {
    return this.small ? [112, 84] : [188, 136];
  }

  setTrack(track: Track, obstacles: Obstacles): void {
    this.track = track;
    this.obstacles = obstacles;
    this.effects.clear();
    this.buildWorld();
  }

  private buildWorld(): void {
    const track = this.track!;
    this.ground?.dispose();
    this.res = this.tileRes();
    const scenery = buildScenery(track);
    this.ground = new Ground(track, scenery, this.res, this.small ? 22 : 44);
    this.props = new Props(track, scenery);
    this.hazards = new Hazards(this.obstacles!, track.theme);
    this.weather = new Weather(track.theme, this.small);
    this.minimap = new Minimap(track, this.obstacles!, ...this.mapSize());
  }

  draw(ctx: CanvasRenderingContext2D, f: Frame, dt: number): void {
    const { track, ground, props, hazards, weather, minimap, camera, effects, cars } = this;
    if (!track || !ground || !props || !hazards || !weather || !minimap) return;
    const me = f.me;
    camera.follow(f.tour ?? me, dt);
    cars.tick(dt);
    effects.tick(dt);
    const v = camera.view;
    props.prepare(v, dt);

    ctx.fillStyle = track.theme.ground;
    ctx.fillRect(0, 0, v.w, v.h);
    ctx.save();
    camera.apply(ctx);
    const target = f.tour ?? me;
    ground.draw(ctx, v, target.vx * 0.8, target.vy * 0.8);
    effects.skids.draw(ctx, v);
    props.drawReflections(ctx, v);
    weather.drawSplashes(ctx, dt);
    hazards.drawBoosts(ctx, v, dt);

    if (!f.tour) {
      effects.emit(this.own, me, v, dt);
      for (const c of f.remotes) this.emitRival(c, dt);
      for (const c of f.remotes) cars.drawLight(ctx, this.lookOf(c), c.color);
      cars.drawLight(ctx, me, f.color);
      ctx.globalAlpha = 1;
    }
    hazards.drawBarriers(ctx, v);
    if (!f.tour) {
      effects.particles.drawSoft(ctx);
      if (f.ghost) this.drawGhost(ctx, f.ghost, me);
      for (const c of f.remotes) cars.draw(ctx, this.lookOf(c), c.color);
      if (f.draft > 0.05) this.drawWind(ctx, me, f.draft, dt);
      cars.draw(ctx, me, f.color);
      effects.particles.drawSparks(ctx);
    }
    props.draw(ctx, v);
    props.drawGantry(ctx, v);
    if (!f.tour) {
      for (const c of f.remotes) {
        cars.drawLabel(ctx, c.finished ? `${c.player} · LLEGÓ` : c.player, c.color, c.x, c.y, v.angle, v.zoom);
      }
    }
    weather.draw(ctx, v, dt);
    ctx.restore();
    weather.drawVeil(ctx, v, dt);

    if (!f.tour) {
      const [mw] = this.mapSize();
      const mx = v.w - mw - (this.small ? 8 : 18);
      const my = this.small ? 8 + this.topInset : 16;
      minimap.draw(ctx, mx, my);
      if (f.ghost) minimap.dot(ctx, mx, my, f.ghost.x, f.ghost.y, "#8fa4b8", false);
      for (const c of f.remotes) minimap.dot(ctx, mx, my, c.x, c.y, c.color, false);
      minimap.dot(ctx, mx, my, me.x, me.y, f.color, true);
    }
  }

  private emitRival(c: RemoteCar, dt: number): void {
    let e = this.others.get(c);
    if (!e) this.others.set(c, (e = new Emitter()));
    const m = this.rival;
    m.x = c.x;
    m.y = c.y;
    m.angle = c.angle;
    m.vx = c.vx;
    m.vy = c.vy;
    m.speed = c.speed;
    m.slip = c.slip;
    this.effects.emit(e, m, this.camera.view, dt);
  }

  private lookOf(c: RemoteCar): CarLook {
    const l = this.look;
    l.x = c.x;
    l.y = c.y;
    l.angle = c.angle;
    l.steer = c.steer;
    // Nadie pasa el tope sin turbo: si va mas rapido, esta largando fuego.
    l.flame = Math.max(0, Math.min(1, (c.speed - MAX_SPEED * 1.04) / 120));
    return l;
  }

  private drawGhost(ctx: CanvasRenderingContext2D, g: { x: number; y: number; angle: number }, me: OwnCar): void {
    // Encima del auto propio se apaga, para no tapar lo que importa.
    const d = Math.hypot(g.x - me.x, g.y - me.y);
    const fade = Math.min(1, Math.max(0.25, (d - 12) / 60));
    this.cars.drawGhost(ctx, g.x, g.y, g.angle, fade);
    if (d > 70) this.cars.drawLabel(ctx, "TU MEJOR", "#8fa4b8", g.x, g.y, this.camera.view.angle, this.camera.view.zoom);
  }

  /** Aire que corre por los costados mientras dura el rebufo. */
  private drawWind(ctx: CanvasRenderingContext2D, me: OwnCar, draft: number, dt: number): void {
    this.windT += dt;
    ctx.save();
    ctx.translate(me.x, me.y);
    ctx.rotate(Math.atan2(me.vy, me.vx));
    ctx.strokeStyle = "#eaf6ff";
    ctx.lineCap = "round";
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 8; i++) {
      const t = (this.windT * 2.6 + i * 0.37) % 1;
      const side = i % 2 === 0 ? 1 : -1;
      const x = CAR_LENGTH * (1.7 - t * 3.2);
      // Las lineas se abren al llegar al auto y se cierran atras.
      const y = side * (11 + (i >> 1) * 3.5 + 8 * Math.exp(-((x / 26) ** 2)));
      ctx.globalAlpha = draft * 0.75 * Math.sin(t * Math.PI);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 26, y);
      ctx.stroke();
    }
    ctx.restore();
  }
}
