import { FONT, TAU } from "./constants";
import { BRASS_LIT, IVORY, RUBY, RUBY_LIT } from "./palette";

interface Spark {
  life: number;
  max: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
}

interface Closing {
  life: number;
  angle: number;
  half: number;
  radius: number;
  width: number;
  color: string;
}

interface Floating {
  life: number;
  x: number;
  y: number;
  text: string;
  color: string;
}

const SPARKS = 72;
const CLOSING_S = 0.28;
const FLOAT_S = 0.85;
const FRICTION = 3.2;
const GRAVITY = 240;

/** Chispas, ventanas que se cierran y carteles de puntos. Pools fijos: nada se crea por cuadro. */
export class Effects {
  private readonly sparks: Spark[] = Array.from({ length: SPARKS }, () => ({
    life: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, size: 1, color: IVORY,
  }));
  private readonly closings: Closing[] = Array.from({ length: 4 }, () => ({
    life: 0, angle: 0, half: 0, radius: 0, width: 0, color: IVORY,
  }));
  private readonly floats: Floating[] = Array.from({ length: 5 }, () => ({ life: 0, x: 0, y: 0, text: "", color: IVORY }));
  private nextSpark = 0;
  private nextClosing = 0;
  private nextFloat = 0;

  private readonly reduced: boolean;

  constructor(reduced: boolean) {
    this.reduced = reduced;
  }

  clear(): void {
    for (const list of [this.sparks, this.closings, this.floats]) for (const e of list) e.life = 0;
  }

  /** Limaduras que saltan en el sentido de la aguja. */
  burst(angle: number, radius: number, dir: number, count: number, ruby: boolean): void {
    const n = this.reduced ? Math.min(count, 5) : count;
    for (let i = 0; i < n; i++) {
      const s = this.sparks[this.nextSpark];
      this.nextSpark = (this.nextSpark + 1) % SPARKS;
      const r = radius + (Math.random() - 0.5) * 30;
      const along = dir * (60 + Math.random() * 210);
      const out = (Math.random() - 0.35) * 170;
      s.x = Math.cos(angle) * r;
      s.y = Math.sin(angle) * r;
      s.vx = -Math.sin(angle) * along + Math.cos(angle) * out;
      s.vy = Math.cos(angle) * along + Math.sin(angle) * out;
      s.max = s.life = 0.35 + Math.random() * 0.4;
      s.size = 1.4 + Math.random() * 1.8;
      s.color = ruby ? (i % 3 ? RUBY_LIT : IVORY) : i % 2 ? BRASS_LIT : IVORY;
    }
  }

  close(angle: number, half: number, radius: number, width: number, ruby: boolean): void {
    const c = this.closings[this.nextClosing];
    this.nextClosing = (this.nextClosing + 1) % this.closings.length;
    c.life = CLOSING_S;
    c.angle = angle;
    c.half = half;
    c.radius = radius;
    c.width = width;
    c.color = ruby ? RUBY : IVORY;
  }

  float(x: number, y: number, text: string, ruby: boolean): void {
    const f = this.floats[this.nextFloat];
    this.nextFloat = (this.nextFloat + 1) % this.floats.length;
    f.life = FLOAT_S;
    f.x = x;
    f.y = y;
    f.text = text;
    f.color = ruby ? RUBY_LIT : IVORY;
  }

  update(dt: number): void {
    const drag = Math.exp(-FRICTION * dt);
    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vx *= drag;
      s.vy = s.vy * drag + GRAVITY * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
    for (const c of this.closings) c.life -= dt;
    for (const f of this.floats) f.life -= dt;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.lineCap = "butt";
    for (const c of this.closings) {
      if (c.life <= 0) continue;
      const k = c.life / CLOSING_S;
      ctx.globalAlpha = k;
      ctx.strokeStyle = c.color;
      ctx.lineWidth = c.width * (0.25 + 0.75 * k);
      ctx.beginPath();
      ctx.arc(0, 0, c.radius, c.angle - c.half * k * k, c.angle + c.half * k * k);
      ctx.stroke();
    }
    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      ctx.globalAlpha = Math.min(1, (s.life / s.max) * 1.6);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, TAU);
      ctx.fill();
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 27px ${FONT}`;
    ctx.lineJoin = "round";
    for (const f of this.floats) {
      if (f.life <= 0) continue;
      const k = 1 - f.life / FLOAT_S;
      const y = f.y - 20 * (1 - (1 - k) * (1 - k));
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.4);
      ctx.strokeStyle = "rgba(4,8,20,0.9)";
      ctx.lineWidth = 5;
      ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, y);
    }
    ctx.globalAlpha = 1;
  }
}
