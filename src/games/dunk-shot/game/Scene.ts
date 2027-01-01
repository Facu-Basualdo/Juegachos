import { drawAimGuide, drawHandle, type Vec } from "./AimGuide";
import { Backdrop } from "./Backdrop";
import { BallView } from "./BallView";
import { BALL_RADIUS, CAMERA_HOOP_VIEW_Y, GROUND_Y, MAX_LAUNCH_SPEED, SIGN_FONT, VIEW_WIDTH } from "./constants";
import { Crossings } from "./Crossings";
import { Facades } from "./Facades";
import type { Hoop } from "./Hoop";
import { HoopArt, HoopView } from "./HoopView";
import { clamp, ease, mix, type Ctx } from "./paint";
import { Particles } from "./Particles";
import type { Sim } from "./Sim";
import { makeView, type View } from "./View";

const FLOAT_LIFE = 1.1;
const TRAIL = 14;
const REST_SAG = 9; // la pelota se hunde en la red (solo dibujo)

interface Floater {
  x: number;
  y: number;
  text: string;
  big: boolean;
  life: number;
}

/** Arma el cuadro completo y anima lo que no es fisica: red, pelota, fuego, festejos. */
export class Scene {
  view: View = makeView(480, 760, 1);
  cameraY = -CAMERA_HOOP_VIEW_Y;

  private readonly ctx: Ctx;
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  private backdrop!: Backdrop;
  private facades!: Facades;
  private hoops!: HoopArt;
  private ball!: BallView;
  private particles!: Particles;
  private readonly crossings = new Crossings();

  private current!: HoopView;
  private target!: HoopView;
  private old: HoopView | null = null;

  private time = 0;
  private heat = 0; // racha suavizada, 0..1
  private hype = 0; // destello del festejo, se apaga solo
  private shake = 0;
  private fireDebt = 0;
  private readonly trailX = new Float32Array(TRAIL);
  private readonly trailY = new Float32Array(TRAIL);
  private trailN = 0;
  private trailClock = 0;
  private readonly floaters: Floater[] = [];
  private readonly marks: { x: number; y: number; life: number }[] = [];

  constructor(ctx: Ctx) {
    this.ctx = ctx;
  }

  /** Arma (de nuevo) los bitmaps para este tamano de pantalla. */
  resize(width: number, height: number, dpr: number): void {
    this.view = makeView(width, height, dpr);
    this.backdrop = new Backdrop(this.view);
    this.facades = new Facades(this.view);
    this.hoops = new HoopArt(this.view.px);
    this.ball = new BallView(this.view.px);
    this.particles = new Particles(this.view.px);
  }

  reset(sim: Sim): void {
    this.current = new HoopView(sim.current);
    this.target = new HoopView(sim.target);
    this.current.grow = 1;
    this.old = null;
    this.cameraY = sim.current.y - CAMERA_HOOP_VIEW_Y;
    this.heat = this.hype = this.shake = 0;
    this.trailN = 0;
    this.floaters.length = 0;
    this.marks.length = 0;
    this.particles.clear();
    this.ball.ox = 0;
    this.ball.oy = REST_SAG;
  }

  // ------------------------------------------------------------------ eventos

  onLaunch(vx: number, vy: number): void {
    this.current.net.kick(vx * 0.22, vy * 0.22);
    this.trailN = 0;
    this.ball.bump(Math.atan2(vy, vx) + Math.PI / 2, 0.12);
  }

  onWall(x: number, y: number, speed: number): void {
    const dir = x === 0 ? 1 : -1;
    this.ball.bump(0, speed / 5200);
    this.marks.push({ x, y, life: 1 });
    if (speed < 60) return;
    for (let i = 0; i < 6; i++)
      this.particles.emit("dust", x + dir * 4, y + (Math.random() - 0.5) * 24, dir * (20 + Math.random() * 60), (Math.random() - 0.5) * 90, 0.45, 3 + speed / 260);
  }

  onRim(hoop: Hoop, side: -1 | 1, speed: number): void {
    const v = this.viewOf(hoop);
    v.hit(side, speed);
    v.net.kick(-side * speed * 0.1, 0);
    this.ball.bump(Math.atan2(hoop.y - this.ballY, hoop.x - this.ballX), speed / 6000);
    this.shake = Math.max(this.shake, Math.min(3.2, speed / 420));
    if (speed > 160) this.particles.burst("spark", 5, hoop.x + side * 46, hoop.y - 4, 170, 60, 0.32, 1.8);
  }

  onGround(x: number, speed: number): void {
    this.ball.bump(Math.PI / 2, speed / 5200);
    this.particles.burst("dust", 6, x, GROUND_Y, 60, 10, 0.4, 5);
  }

  onBasket(points: number, streak: number, vx: number, vy: number, sim: Sim): void {
    this.old = this.current;
    this.current = this.target;
    this.target = new HoopView(sim.target);
    this.land(vx, vy, sim);

    const { x, y } = sim.current;
    if (streak > 0) {
      const k = Math.min(1, streak / 6);
      this.hype = 0.7 + k * 0.3;
      this.shake = Math.max(this.shake, 1.5 + k * 2.5);
      this.particles.burst("spark", 8 + Math.round(k * 16), x, y + 30, 240 + k * 160, 40, 0.5, 2.2);
      if (streak > 1) this.particles.burst("paper", 6 + Math.round(k * 20), x, y + 10, 200 + k * 130, 150, 1.3, 8);
    } else this.particles.burst("dust", 5, x, y + 40, 50, -20, 0.4, 4);

    const text = streak > 1 ? `¡PERFECTO x${streak}!  +${points}` : streak === 1 ? `¡PERFECTO!  +${points}` : "+1";
    this.floaters.push({ x, y: y - 104, text, big: streak > 0, life: FLOAT_LIFE });
  }

  onReturned(vx: number, vy: number, sim: Sim): void {
    this.land(vx, vy, sim);
  }

  private land(vx: number, vy: number, sim: Sim): void {
    this.ball.settle(sim.hitX - sim.x, sim.hitY - sim.y, vx, vy);
    this.current.net.kick(vx * 0.35, Math.min(900, vy) * 0.5);
    this.trailN = 0;
  }

  private viewOf(h: Hoop): HoopView {
    return h === this.target.hoop ? this.target : this.current;
  }

  private ballX = 0;
  private ballY = 0;

  // ------------------------------------------------------------------ cuadro

  /** @param pull arrastre en curso (unidades del mundo) o null */
  update(dt: number, sim: Sim, pull: Vec | null): void {
    this.time += dt;
    this.cameraY += (sim.current.y - CAMERA_HOOP_VIEW_Y - this.cameraY) * ease(6, dt);
    this.heat += (clamp((sim.streak - 1) / 4, 0, 1) - this.heat) * ease(5, dt);
    this.hype *= Math.exp(-2.6 * dt);
    this.shake *= Math.exp(-13 * dt);

    const flying = sim.ball !== "resting";
    let px = 0;
    let py = REST_SAG;
    if (pull && !flying) {
      const len = Math.hypot(pull.x, pull.y);
      const k = (Math.min(1, (len * 9) / MAX_LAUNCH_SPEED) * 24) / Math.max(1, len);
      px += pull.x * k;
      py += pull.y * k;
    }
    this.ball.update(dt, flying, sim.vx, px, py);
    const a = sim.alpha;
    this.ballX = mix(sim.prevX, sim.x, a) + this.ball.ox;
    this.ballY = mix(sim.prevY, sim.y, a) + this.ball.oy;

    this.updateHoop(this.current, dt, sim, px, py - REST_SAG);
    this.updateHoop(this.target, dt, sim, 0, 0);
    if (this.old) {
      this.updateHoop(this.old, dt, sim, 0, 0);
      this.old.leaving += dt * 3;
      if (this.old.leaving >= 1) this.old = null;
    }

    if (flying) this.trackFlight(dt, sim);
    if (this.heat > 0.02) {
      this.fireDebt += dt * (flying ? 90 : 26) * (0.3 + this.heat);
      while (this.fireDebt >= 1) {
        this.fireDebt--;
        const r = BALL_RADIUS * 0.75;
        this.particles.emit(
          "fire",
          this.ballX + (Math.random() - 0.5) * 2 * r,
          this.ballY + (Math.random() - 0.6) * r,
          sim.vx * 0.12 + (Math.random() - 0.5) * 40,
          sim.vy * 0.12 - 20,
          0.26 + this.heat * 0.28,
          (flying ? 13 : 9) + this.heat * 9,
        );
      }
    }
    this.particles.update(dt);
    for (let i = this.floaters.length - 1; i >= 0; i--) if ((this.floaters[i].life -= dt) <= 0) this.floaters.splice(i, 1);
    for (let i = this.marks.length - 1; i >= 0; i--) if ((this.marks[i].life -= dt * 2.4) <= 0) this.marks.splice(i, 1);
  }

  private updateHoop(v: HoopView, dt: number, sim: Sim, sx: number, sy: number): void {
    const isCurrent = v === this.current;
    const x = mix(v.hoop.prevX, v.hoop.x, sim.alpha);
    const bx = this.ballX - x;
    const by = this.ballY - v.hoop.y;
    const inside = v !== this.old && Math.abs(bx) < 40 && by > -14 && by < 78;
    v.update(dt, v === this.target);
    v.net.heat += ((isCurrent ? Math.max(this.heat, this.hype * (sim.streak > 0 ? 0.8 : 0)) : 0) - v.net.heat) * ease(7, dt);
    v.net.update(dt, x, inside, bx, by, sx, sy);
  }

  private trackFlight(dt: number, sim: Sim): void {
    this.trailClock += dt;
    if (this.trailClock < 1 / 60 && this.trailN > 0) return;
    this.trailClock = 0;
    if (sim.ball === "lost" && this.trailN > 0) {
      this.trailN--;
      return;
    }
    const n = Math.min(this.trailN, TRAIL - 1);
    this.trailX.copyWithin(1, 0, n);
    this.trailY.copyWithin(1, 0, n);
    this.trailX[0] = this.ballX;
    this.trailY[0] = this.ballY;
    this.trailN = n + 1;
  }

  draw(sim: Sim, aimFrom: Vec | null, aimTo: Vec | null, aimV: Vec | null): void {
    const { ctx, view: v, cameraY: cam } = this;
    const climb = Math.max(0, -CAMERA_HOOP_VIEW_Y - cam);
    const jolt = this.calm.matches ? 0 : this.shake;
    ctx.setTransform(v.px, 0, 0, v.px, -v.x0 * v.px, -v.y0 * v.px);
    this.backdrop.draw(ctx, climb, this.time, this.calm.matches ? 0 : this.hype);

    ctx.save();
    if (jolt > 0.05) ctx.translate(Math.sin(this.time * 91) * jolt, Math.cos(this.time * 77) * jolt);
    this.backdrop.drawFloor(ctx, cam);
    ctx.translate(0, -cam);
    const top = v.y0 + cam;
    const bottom = v.y1 + cam;
    this.crossings.draw(ctx, top, bottom, this.time);
    this.facades.draw(ctx, top, bottom, sim.streak, this.time);
    this.drawMarks(ctx);

    const a = sim.alpha;
    const shadow = sim.ball === "flight" ? { x: this.ballX, y: this.ballY } : null;
    if (this.old) this.hoops.drawBack(ctx, this.old, this.old.hoop.x, null);
    this.hoops.drawBack(ctx, this.target, mix(sim.target.prevX, sim.target.x, a), shadow);
    this.hoops.drawBack(ctx, this.current, mix(sim.current.prevX, sim.current.x, a), shadow);

    this.drawGroundShadow(ctx, sim);
    this.drawTrail(ctx);
    this.particles.drawFire(ctx);
    if (this.heat > 0.05) this.particles.halo(ctx, this.ballX, this.ballY, 44 + this.heat * 16, 0.5 * this.heat);
    this.ball.draw(ctx, this.ballX, this.ballY, this.heat);

    if (this.old) this.hoops.drawFront(ctx, this.old, this.old.hoop.x);
    this.hoops.drawFront(ctx, this.target, mix(sim.target.prevX, sim.target.x, a));
    this.hoops.drawFront(ctx, this.current, mix(sim.current.prevX, sim.current.x, a));
    if (aimV) drawAimGuide(ctx, sim.x, sim.y, aimV, this.time);
    this.particles.drawFront(ctx);
    this.drawFloaters(ctx);
    ctx.restore();

    if (aimFrom && aimTo) drawHandle(ctx, aimFrom, aimTo);
  }

  /** La cal marcada donde pico la pelota. */
  private drawMarks(ctx: Ctx): void {
    for (const m of this.marks) {
      ctx.globalAlpha = m.life;
      ctx.fillStyle = "#fffaf0";
      const h = 20 + (1 - m.life) * 26;
      ctx.fillRect(m.x === 0 ? -5 : VIEW_WIDTH, m.y - h, 5, h * 2);
    }
    ctx.globalAlpha = 1;
  }

  private drawGroundShadow(ctx: Ctx, sim: Sim): void {
    const up = GROUND_Y - this.ballY;
    if (up > 420 || sim.baskets > 2 || up < 0) return;
    const k = 1 - up / 420;
    ctx.fillStyle = `rgba(8,6,26,${0.5 * k})`;
    ctx.beginPath();
    ctx.ellipse(this.ballX, GROUND_Y + 2, 14 + 16 * (1 - k * 0.4), 5, 0, 0, 7);
    ctx.fill();
  }

  private drawTrail(ctx: Ctx): void {
    for (let i = this.trailN - 1; i > 0; i--) {
      const t = 1 - i / TRAIL;
      ctx.strokeStyle = `rgba(255,${Math.round(196 - this.heat * 60)},${Math.round(140 - this.heat * 90)},${t * 0.2})`;
      ctx.lineWidth = BALL_RADIUS * 1.7 * t;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(this.trailX[i], this.trailY[i]);
      ctx.lineTo(this.trailX[i - 1], this.trailY[i - 1]);
      ctx.stroke();
    }
  }

  private drawFloaters(ctx: Ctx): void {
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    for (const f of this.floaters) {
      const age = FLOAT_LIFE - f.life;
      const pop = Math.min(1, age * 9);
      const k = pop * (1 + 0.25 * Math.max(0, 1 - age * 6));
      const half = f.big ? 96 : 24;
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.life * 3);
      ctx.translate(clamp(f.x, half, VIEW_WIDTH - half), f.y - age * 26);
      ctx.rotate(-0.04);
      ctx.scale(k, k);
      ctx.font = `${f.big ? 25 : 30}px ${SIGN_FONT}`;
      ctx.lineWidth = 7;
      ctx.strokeStyle = "#1a1234";
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.big ? "#ffcf5e" : "#f7ecd2";
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
  }
}
