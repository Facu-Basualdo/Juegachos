import {
  INK,
  KUNAI_EMBED,
  KUNAI_LENGTH,
  KUNAI_READY_TIP_Y,
  LACQUER,
  LOG_CENTER_X,
  LOG_CENTER_Y,
  LOG_ENTER,
  LOG_RADIUS,
  MOOD_FADE,
  PAPER,
  SERIF,
} from "./constants";
import { Debris } from "./Debris";
import { Forest } from "./Forest";
import { bitmap, blit, ease, seeded, type Bitmap, type Ctx } from "./ink";
import { KunaiArt } from "./KunaiArt";
import type { Log, StuckKunai } from "./Log";
import { LogArt } from "./LogArt";
import { moodFor, MOODS, type Mood } from "./moods";
import { makeView, type View } from "./View";
import { Weather } from "./Weather";

const SLOT_X = 9;
const SLOT_BOTTOM = 726;
const SLOT_PITCH = 16;
const SLOT_MAX_H = 352;

/** Lo que el cuadro necesita saber de la partida. */
export interface Frame {
  log: Log;
  left: number;
  target: number;
  /** Punta del kunai en vuelo, o null. */
  flying: number | null;
  /** Se muestra el kunai listo y el contador. */
  armed: boolean;
}

/** Arma el cuadro y anima lo que no son reglas: golpe, vibracion, clima, restos. */
export class Scene {
  private readonly ctx: Ctx;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  private view: View = makeView(480, 760, 1);
  private forest!: Forest;
  private weather!: Weather;
  private logs!: LogArt;
  private kunais!: KunaiArt;
  private seal!: Bitmap;
  private readonly debris = new Debris();

  private from: Mood = MOODS[0];
  private mood: Mood = MOODS[0];
  private moodT = 1;
  private time = 0;
  private gust = 0;
  /** Resorte del tronco: cede hacia arriba con cada golpe. */
  private bumpY = 0;
  private bumpV = 0;
  private shake = 0;
  private enter = 1;
  private reload = 1; // kunai listo subiendo desde la tarima
  private sealPop = 0;
  private trail = 0;
  private trailTip = 0;

  constructor(ctx: Ctx) {
    this.ctx = ctx;
  }

  resize(width: number, height: number, dpr: number): void {
    this.view = makeView(width, height, dpr);
    this.forest = new Forest(this.view);
    this.weather = new Weather(this.view, this.mood.weather);
    this.logs = new LogArt(this.view.px);
    this.kunais = new KunaiArt(this.view.px);
    this.seal = bitmap(64, 64, this.view.px, paintSeal);
  }

  reset(): void {
    this.debris.clear();
    this.setMood(1);
    this.enter = this.reload = 1;
    this.bumpY = this.bumpV = this.shake = this.gust = this.trail = 0;
  }

  private setMood(level: number): void {
    const next = moodFor(level);
    if (next === this.mood) return;
    this.from = this.mood;
    this.mood = next;
    this.moodT = 0;
  }

  // ------------------------------------------------------------------ eventos

  onThrow(): void {
    this.reload = 0;
    this.sealPop = 1;
  }

  onStick(log: Log): void {
    this.trail = 1;
    this.trailTip = LOG_CENTER_Y + LOG_RADIUS;
    this.bumpV -= 330;
    this.shake = Math.max(this.shake, 2.2);
    for (const k of log.stuck) k.shiver = Math.max(k.shiver, 0.35);
    this.debris.stick(LOG_CENTER_X, LOG_CENTER_Y + LOG_RADIUS - 3, this.mood.wood.face, this.mood.wood.barkLight);
  }

  /** Se llama antes de preparar el nivel nuevo: todavia tiene los kunais clavados. */
  onSplit(log: Log, nextLevel: number): void {
    this.debris.split(log, MOODS.indexOf(this.mood), this.mood.wood.face, this.mood.wood.barkLight);
    this.setMood(nextLevel);
    this.enter = 0;
    this.shake = 7;
    this.gust = 1;
  }

  onClash(hit: StuckKunai | null): void {
    if (hit) hit.shiver = 1;
    this.shake = 9;
    this.bumpV -= 200;
    this.trail = 1;
    this.trailTip = LOG_CENTER_Y + LOG_RADIUS + 20;
    this.debris.clash(LOG_CENTER_X, LOG_CENTER_Y + LOG_RADIUS + 18);
  }

  // ------------------------------------------------------------------ cuadro

  update(dt: number, log: Log): void {
    this.time += dt;
    this.moodT = Math.min(1, this.moodT + dt / MOOD_FADE);
    this.gust *= Math.exp(-1.1 * dt);
    this.shake *= Math.exp(-11 * dt);
    this.enter = Math.min(1, this.enter + dt / LOG_ENTER);
    this.reload += (1 - this.reload) * ease(22, dt);
    this.sealPop *= Math.exp(-12 * dt);
    this.trail = Math.max(0, this.trail - dt * 5);
    for (let left = dt; left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.bumpV += (-this.bumpY * 2100 - this.bumpV * 26) * h;
      this.bumpY += this.bumpV * h;
    }
    for (const k of log.stuck) k.shiver *= Math.exp(-5.5 * dt);
    this.weather.update(dt, this.mood, this.gust, this.time);
    this.debris.update(dt);
  }

  draw(f: Frame): void {
    const { ctx, view: v } = this;
    ctx.setTransform(v.px, 0, 0, v.px, -v.x0 * v.px, -v.y0 * v.px);
    const s = this.moodT * this.moodT * (3 - 2 * this.moodT);
    this.forest.draw(ctx, this.from, this.mood, s, this.time, this.gust);
    this.weather.draw(ctx);

    ctx.save();
    if (!this.calm.matches && this.shake > 0.05) ctx.translate(Math.sin(this.time * 97) * this.shake, Math.cos(this.time * 83) * this.shake);
    this.drawRope(ctx);
    this.debris.drawBodies(ctx, this.logs, this.kunais);
    this.drawLog(ctx, f.log);
    if (f.armed) this.drawSeal(ctx, f.left);

    this.drawTrail(ctx, f.flying);
    if (f.flying !== null) this.kunais.draw(ctx, LOG_CENTER_X, f.flying, -Math.PI / 2, false, Math.sin(this.time * 70) * 0.4);
    if (f.armed) {
      this.drawStand(ctx);
      if (f.flying === null && f.left > 0) {
        const y = KUNAI_READY_TIP_Y + (1 - this.reload) * 90;
        ctx.globalAlpha = this.reload;
        this.kunais.draw(ctx, LOG_CENTER_X, y, -Math.PI / 2, false, Math.sin(this.time * 2.2) * 0.35);
        ctx.globalAlpha = 1;
      }
    }
    this.debris.drawChips(ctx);
    ctx.restore();
    if (f.armed) this.drawSlots(ctx, f.left, f.target);
  }

  private drawRope(c: Ctx): void {
    const top = this.view.y0 - 10;
    const y = LOG_CENTER_Y + this.bumpY;
    for (const [w, color, dash] of [
      [8, INK, false],
      [5.4, "#a98d5e", false],
      [5.4, "rgba(60,40,22,0.75)", true],
    ] as const) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.lineCap = "butt";
      if (dash) c.setLineDash([2.2, 5]);
      c.beginPath();
      for (const s of [-1, 1]) {
        c.moveTo(LOG_CENTER_X + s * 9, y);
        c.lineTo(LOG_CENTER_X + s * (9 + (y - top) * 0.1), top);
      }
      c.stroke();
    }
    c.setLineDash([]);
  }

  private drawLog(c: Ctx, log: Log): void {
    const e = this.enter;
    // Entra desde el fondo, pasandose apenas.
    const k = e >= 1 ? 1 : 0.55 + 0.45 * (1 + 2.2 * (e - 1) ** 3 + 1.2 * (e - 1) ** 2);
    c.save();
    c.globalAlpha = Math.min(1, e * 2.6);
    c.translate(LOG_CENTER_X, LOG_CENTER_Y + this.bumpY);
    c.scale(k, k);
    const drag = Math.max(-1, Math.min(1, -log.spin * 0.3));
    for (const st of log.stuck) {
      const a = st.rel + log.rotation;
      const tremble = st.shiver * Math.sin(this.time * 120 + st.rel * 9) * 0.05;
      const r = LOG_RADIUS - KUNAI_EMBED;
      this.kunais.draw(c, Math.cos(a) * r, Math.sin(a) * r, a + Math.PI + tremble, st.enemy, drag + Math.sin(this.time * 5 + st.rel * 4) * 0.25 + st.shiver * Math.sin(this.time * 60) * 0.6);
    }
    this.logs.draw(c, MOODS.indexOf(this.mood), log.rotation);
    for (const st of log.stuck) {
      c.save();
      c.rotate(st.rel + log.rotation);
      this.logs.drawWound(c);
      c.restore();
    }
    c.restore();
  }

  /** Sello de laca en el centro: cuantos quedan. No gira. */
  private drawSeal(c: Ctx, left: number): void {
    const k = (1 + this.sealPop * 0.16) * Math.min(1, this.enter * 1.5);
    c.save();
    c.translate(LOG_CENTER_X, LOG_CENTER_Y + this.bumpY);
    c.scale(k, k);
    blit(c, this.seal, -32, -32);
    c.fillStyle = "#fbf3dc";
    c.font = `700 34px ${SERIF}`;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillText(String(left), 0, 11.5);
    c.restore();
  }

  /** Estela: una pincelada que se seca apenas pasa. */
  private drawTrail(c: Ctx, flying: number | null): void {
    const tip = flying ?? this.trailTip;
    const a = flying !== null ? 1 : this.trail;
    if (a <= 0.01) return;
    const y0 = tip + KUNAI_LENGTH * 0.8;
    const y1 = Math.min(KUNAI_READY_TIP_Y + KUNAI_LENGTH, y0 + 230);
    if (y1 <= y0) return;
    c.fillStyle = INK;
    for (const [w, k, dx] of [
      [7, 0.16, 0],
      [3, 0.24, -3],
      [1.6, 0.3, 4],
    ]) {
      c.globalAlpha = a * k;
      c.beginPath();
      c.moveTo(LOG_CENTER_X + dx - w, y0);
      c.lineTo(LOG_CENTER_X + dx + w, y0);
      c.lineTo(LOG_CENTER_X + dx, y1);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  /** Soporte de laca sobre la tarima. */
  private drawStand(c: Ctx): void {
    const y = 738;
    c.fillStyle = "#1a1216";
    c.fillRect(LOG_CENTER_X - 35, y - 3, 70, 9);
    c.fillStyle = LACQUER;
    c.fillRect(LOG_CENTER_X - 33, y - 2, 66, 6);
    c.fillStyle = "rgba(255,190,150,0.6)";
    c.fillRect(LOG_CENTER_X - 33, y - 2, 66, 1.3);
    for (const s of [-1, 1]) {
      c.fillStyle = "#1a1216";
      c.fillRect(LOG_CENTER_X + s * 17 - 4, y - 25, 8, 24);
      c.fillStyle = "#96242a";
      c.fillRect(LOG_CENTER_X + s * 17 - 2.6, y - 23.6, 5.2, 22);
    }
  }

  /** Los que quedan, acostados en una tira de papel; los ya tirados, solo el contorno. */
  private drawSlots(c: Ctx, left: number, target: number): void {
    const pitch = Math.min(SLOT_PITCH, SLOT_MAX_H / target);
    const h = pitch * target + 12;
    const top = SLOT_BOTTOM - h;
    c.fillStyle = "rgba(20,28,36,0.3)";
    c.fillRect(SLOT_X + 3, top + 4, 56, h);
    c.fillStyle = PAPER;
    c.fillRect(SLOT_X, top, 56, h);
    c.fillStyle = LACQUER;
    c.fillRect(SLOT_X, top - 5, 56, 5);
    c.strokeStyle = "rgba(22,34,44,0.5)";
    c.lineWidth = 1;
    c.strokeRect(SLOT_X + 2.5, top + 2.5, 51, h - 5);
    for (let i = 0; i < target; i++) this.kunais.drawSlot(c, SLOT_X + 3, SLOT_BOTTOM - 6 - pitch * (i + 0.5), i >= left);
  }
}

function paintSeal(c: Ctx): void {
  const rnd = seeded(77);
  c.translate(32, 32);
  const shape = (r: number): void => {
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const rr = r + Math.sin(a * 5 + 1) * 0.5 + Math.sin(a * 9) * 0.4;
      c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
  };
  shape(28);
  c.fillStyle = "#1d1014";
  c.fill();
  shape(25.5);
  const g = c.createLinearGradient(0, -26, 0, 26);
  g.addColorStop(0, "#cf3a36");
  g.addColorStop(1, "#8f1c22");
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = "rgba(255,214,180,0.55)";
  c.lineWidth = 1.3;
  shape(22);
  c.stroke();
  for (let i = 0; i < 26; i++) {
    c.fillStyle = `rgba(60,8,12,${rnd() * 0.35})`;
    const a = rnd() * 7;
    const d = Math.sqrt(rnd()) * 24;
    c.fillRect(Math.cos(a) * d, Math.sin(a) * d, 1.5, 1.5);
  }
}
