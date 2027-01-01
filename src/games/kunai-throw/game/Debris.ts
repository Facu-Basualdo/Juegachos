import { LOG_CENTER_X, LOG_CENTER_Y, LOG_RADIUS, VIEW_HEIGHT } from "./constants";
import type { Ctx } from "./ink";
import type { KunaiArt } from "./KunaiArt";
import type { Log } from "./Log";
import type { LogArt } from "./LogArt";

const CHIPS = 120;
type ChipKind = "splinter" | "spark" | "dust" | "ink";

interface Chip {
  kind: ChipKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  life: number;
  max: number;
  size: number;
  color: string;
}

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
}

/** Todo lo que salta: astillas, chispas, el tronco partido y los kunais sueltos. */
export class Debris {
  private readonly chips: Chip[] = [];
  private next = 0;
  private readonly halves: (Body & { side: 1 | -1 })[] = [];
  private readonly blades: (Body & { enemy: boolean; alpha: number; fade: number })[] = [];
  private cut = 0;
  private mood = 0;
  private slash = 0;
  private slashAngle = 0;

  constructor() {
    for (let i = 0; i < CHIPS; i++)
      this.chips.push({ kind: "dust", x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, life: 0, max: 1, size: 1, color: "#fff" });
  }

  clear(): void {
    for (const c of this.chips) c.life = 0;
    this.halves.length = this.blades.length = 0;
    this.slash = 0;
  }

  private chip(kind: ChipKind, x: number, y: number, vx: number, vy: number, life: number, size: number, color: string): void {
    const c = this.chips[this.next];
    this.next = (this.next + 1) % CHIPS;
    c.kind = kind;
    c.x = x;
    c.y = y;
    c.vx = vx;
    c.vy = vy;
    c.rot = Math.random() * 6;
    c.vr = (Math.random() - 0.5) * 22;
    c.life = c.max = life;
    c.size = size;
    c.color = color;
  }

  /** Clavada: astillas que salen por donde entro la hoja. */
  stick(x: number, y: number, face: string, bark: string): void {
    for (let i = 0; i < 13; i++) {
      const a = Math.PI / 2 + (Math.random() - 0.5) * 2.3;
      const s = 130 + Math.random() * 330;
      this.chip("splinter", x, y, Math.cos(a) * s, Math.sin(a) * s, 0.45 + Math.random() * 0.35, 5 + Math.random() * 9, i % 3 ? face : bark);
    }
    for (let i = 0; i < 4; i++) this.chip("dust", x, y + 4, (Math.random() - 0.5) * 90, 30 + Math.random() * 50, 0.4, 7, face);
  }

  /** Choque de acero. */
  clash(x: number, y: number): void {
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 160 + Math.random() * 560;
      this.chip("spark", x, y, Math.cos(a) * s, Math.sin(a) * s - 60, 0.25 + Math.random() * 0.45, 1.4 + Math.random() * 1.8, "#ffd27a");
    }
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2;
      this.chip("ink", x, y, Math.cos(a) * 150, Math.sin(a) * 150, 0.55, 4 + Math.random() * 7, "#16222c");
    }
    this.blades.push({ x, y, vx: (Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * 120), vy: -130, rot: -Math.PI / 2, vr: (Math.random() < 0.5 ? -1 : 1) * 11, enemy: false, alpha: 1, fade: 0 });
  }

  /** Nivel completo: el tronco se abre por el ultimo tajo y larga todo lo que tenia. */
  split(log: Log, mood: number, face: string, bark: string): void {
    this.mood = mood;
    this.halves.length = this.blades.length = 0;
    // El corte entra por abajo, por donde pego el ultimo kunai.
    const world = Math.PI / 2 + (Math.random() - 0.5) * 0.5;
    this.cut = world - log.rotation;
    for (const side of [1, -1] as const) {
      const n = world + (Math.PI / 2) * side; // normal hacia afuera de esa mitad
      this.halves.push({ side, x: LOG_CENTER_X, y: LOG_CENTER_Y, vx: Math.cos(n) * 330, vy: -150, rot: log.rotation, vr: Math.cos(n) > 0 ? 2.4 : -2.4 });
    }
    for (const k of log.stuck) {
      const a = k.rel + log.rotation;
      const s = 230 + Math.random() * 260;
      this.blades.push({
        x: LOG_CENTER_X + Math.cos(a) * (LOG_RADIUS - 16),
        y: LOG_CENTER_Y + Math.sin(a) * (LOG_RADIUS - 16),
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s * 0.7 - 190,
        rot: a + Math.PI,
        vr: (Math.random() - 0.5) * 16,
        enemy: k.enemy,
        alpha: 0.95,
        fade: 2.1,
      });
    }
    for (let i = 0; i < 44; i++) {
      const t = (Math.random() - 0.5) * 2 * LOG_RADIUS;
      const a = Math.random() * Math.PI * 2;
      const s = 90 + Math.random() * 380;
      this.chip(i % 5 === 0 ? "dust" : "splinter", LOG_CENTER_X + Math.cos(world) * t, LOG_CENTER_Y + Math.sin(world) * t, Math.cos(a) * s, Math.sin(a) * s - 80, 0.6 + Math.random() * 0.5, 6 + Math.random() * 12, i % 3 ? face : bark);
    }
    this.slash = 1;
    this.slashAngle = world;
  }

  update(dt: number): void {
    for (const c of this.chips) {
      if (c.life <= 0) continue;
      c.life -= dt;
      const drag = Math.exp(-(c.kind === "dust" || c.kind === "ink" ? 5 : 1.1) * dt);
      c.vx *= drag;
      c.vy = c.vy * drag + (c.kind === "dust" || c.kind === "ink" ? 30 : 1150) * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
    }
    this.slash = Math.max(0, this.slash - dt * 4.2);
    this.fall(this.halves, dt, 1500);
    this.fall(this.blades, dt, 1500);
    for (const b of this.blades) b.alpha -= b.fade * dt;
  }

  private fall(list: Body[], dt: number, g: number): void {
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      b.vy += g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vr * dt;
      if (b.y > VIEW_HEIGHT + 420) list.splice(i, 1);
    }
  }

  drawBodies(c: Ctx, logs: LogArt, kunais: KunaiArt): void {
    // Los sueltos se borran enseguida: no se confunden con los clavados ni con el listo.
    for (const b of this.blades) {
      if (b.alpha <= 0) continue;
      c.globalAlpha = Math.min(1, b.alpha);
      kunais.draw(c, b.x, b.y, b.rot, b.enemy, b.vr * 0.06);
    }
    c.globalAlpha = 1;
    for (const h of this.halves) {
      c.save();
      c.translate(h.x, h.y);
      logs.drawHalf(c, this.mood, h.rot, this.cut, h.side);
      c.restore();
    }
  }

  drawChips(c: Ctx): void {
    for (const p of this.chips) {
      if (p.life <= 0) continue;
      const t = p.life / p.max;
      if (p.kind === "spark") {
        c.strokeStyle = t > 0.55 ? "#fff6d8" : "#ffab45";
        c.globalAlpha = Math.min(1, t * 1.8);
        c.lineWidth = p.size;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        c.stroke();
      } else if (p.kind === "splinter") {
        c.globalAlpha = Math.min(1, t * 2.5);
        c.fillStyle = p.color;
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.beginPath();
        c.moveTo(-p.size, 0);
        c.lineTo(-p.size * 0.2, -1.9);
        c.lineTo(p.size, 0.4);
        c.lineTo(0, 1.7);
        c.fill();
        c.restore();
      } else {
        c.globalAlpha = t * (p.kind === "ink" ? 0.7 : 0.4);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.size * (p.kind === "ink" ? 0.5 + t * 0.5 : 1.8 - t), 0, 7);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    if (this.slash > 0) this.drawSlash(c);
  }

  /** El tajo: una sola pincelada de luz a lo largo del corte. */
  private drawSlash(c: Ctx): void {
    const k = 1 - this.slash;
    const reach = 250 * Math.min(1, k * 3 + 0.25);
    c.save();
    c.translate(LOG_CENTER_X, LOG_CENTER_Y);
    c.rotate(this.slashAngle);
    c.globalAlpha = this.slash;
    c.fillStyle = "#fffdf2";
    const w = 15 * this.slash;
    c.beginPath();
    c.moveTo(-reach, 0);
    c.quadraticCurveTo(0, -w, reach, 0);
    c.quadraticCurveTo(0, w, -reach, 0);
    c.fill();
    c.restore();
    c.globalAlpha = 1;
  }
}
