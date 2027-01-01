import { BLOCK_HEIGHT } from "./constants";
import type { Camera } from "./Camera";
import type { Cut } from "./Tower";
import { drawBlock } from "./art/BlockArt";
import type { PaperStock } from "./art/paper";

/** Lo que vuela: pedazos cortados, papel picado, pelusa y carteles. Solo visual. */

interface Piece {
  on: boolean;
  floor: number;
  /** x del mundo del borde izquierdo al cortarse: define su parte del estampado. */
  u: number;
  width: number;
  x: number;
  alt: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  age: number;
  tornL: boolean;
  tornR: boolean;
}

interface Bit {
  life: number;
  total: number;
  x: number;
  alt: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  color: string;
  dust: boolean;
}

interface Tag {
  life: number;
  text: string;
  x: number;
  alt: number;
  gold: boolean;
  width: number;
}

const PIECES = 10;
const BITS = 220;
const TAGS = 4;
const TAG_LIFE = 1.05;
const GRAVITY = 1250;
const CONFETTI = ["#e5484d", "#fff3d2", "#2f86a8", "#f0785a", "#4fae8a", "#8a4fa0"];

export class Effects {
  private readonly pieces: Piece[] = Array.from({ length: PIECES }, () => ({
    on: false, floor: 0, u: 0, width: 0, x: 0, alt: 0, vx: 0, vy: 0, rot: 0, vr: 0, age: 0, tornL: false, tornR: false,
  }));
  private readonly bits: Bit[] = Array.from({ length: BITS }, () => ({
    life: 0, total: 1, x: 0, alt: 0, vx: 0, vy: 0, rot: 0, vr: 0, size: 1, color: "", dust: false,
  }));
  private readonly tags: Tag[] = Array.from({ length: TAGS }, () => ({ life: 0, text: "", x: 0, alt: 0, gold: false, width: 0 }));
  private nextPiece = 0;
  private nextBit = 0;
  private nextTag = 0;
  private readonly amount: number;

  constructor(calm: boolean) {
    this.amount = calm ? 0.35 : 1;
  }

  clear(): void {
    for (const p of this.pieces) p.on = false;
    for (const b of this.bits) b.life = 0;
    for (const t of this.tags) t.life = 0;
  }

  /** El pedazo que sobra se desprende girando para su lado. */
  cutOff(cut: Cut, whole: boolean): void {
    const p = this.pieces[this.nextPiece];
    this.nextPiece = (this.nextPiece + 1) % PIECES;
    p.on = true;
    p.floor = cut.floor;
    p.u = cut.x;
    p.width = cut.width;
    p.x = cut.x + cut.width / 2;
    p.alt = (cut.floor + 0.5) * BLOCK_HEIGHT;
    p.vx = cut.side * (whole ? 46 : 78 + Math.random() * 50);
    p.vy = whole ? 30 : 150;
    p.rot = 0;
    p.vr = cut.side * (whole ? 1.5 : 2.4 + Math.random() * 2.4);
    p.age = 0;
    p.tornL = !whole && cut.side > 0;
    p.tornR = !whole && cut.side < 0;
  }

  /** Pelusa de papel que sale de los dos bordes al apoyar. */
  dust(x: number, width: number, floor: number): void {
    const n = Math.round(9 * this.amount);
    for (let i = 0; i < n * 2; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const b = this.bit();
      b.dust = true;
      b.total = b.life = 0.38 + Math.random() * 0.3;
      b.x = side < 0 ? x : x + width;
      b.alt = floor * BLOCK_HEIGHT + Math.random() * 5;
      b.vx = side * (40 + Math.random() * 130);
      b.vy = 20 + Math.random() * 60;
      b.size = 3.5 + Math.random() * 5;
      b.rot = Math.random() * 6;
      b.vr = 0;
      b.color = "#fffaf0";
    }
  }

  confetti(x: number, width: number, floor: number, streak: number): void {
    const n = Math.round(Math.min(46, 10 + streak * 5) * this.amount);
    for (let i = 0; i < n; i++) {
      const b = this.bit();
      b.dust = false;
      b.total = b.life = 0.9 + Math.random() * 0.8;
      b.x = x + Math.random() * width;
      b.alt = (floor + 0.9) * BLOCK_HEIGHT;
      b.vx = (Math.random() - 0.5) * 340;
      b.vy = 130 + Math.random() * 270;
      b.size = 4 + Math.random() * 5;
      b.rot = Math.random() * 6;
      b.vr = (Math.random() - 0.5) * 16;
      b.color = CONFETTI[i % CONFETTI.length];
    }
  }

  tag(text: string, x: number, floor: number, gold: boolean): void {
    const t = this.tags[this.nextTag];
    this.nextTag = (this.nextTag + 1) % TAGS;
    t.life = TAG_LIFE;
    t.text = text;
    t.x = x;
    t.alt = (floor + 0.5) * BLOCK_HEIGHT;
    t.gold = gold;
    t.width = 0;
  }

  private bit(): Bit {
    const b = this.bits[this.nextBit];
    this.nextBit = (this.nextBit + 1) % BITS;
    return b;
  }

  update(dt: number): void {
    const air = Math.exp(-3.2 * dt);
    for (const p of this.pieces) {
      if (!p.on) continue;
      p.age += dt;
      p.vy -= GRAVITY * dt;
      // El papel frena en el aire y planea un poco.
      p.vy = Math.max(p.vy, -820);
      p.x += (p.vx + Math.sin(p.age * 5) * 26) * dt;
      p.alt += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.age > 4) p.on = false;
    }
    for (const b of this.bits) {
      if (b.life <= 0) continue;
      b.life -= dt;
      b.vx *= air;
      b.vy = b.dust ? b.vy * air : Math.max(-110, b.vy - 620 * dt);
      b.x += b.vx * dt;
      b.alt += b.vy * dt;
      b.rot += b.vr * dt;
    }
    for (const t of this.tags) if (t.life > 0) t.life -= dt;
  }

  drawPieces(ctx: CanvasRenderingContext2D, cam: Camera, stock: PaperStock): void {
    const z = cam.zoom;
    for (const p of this.pieces) {
      if (!p.on) continue;
      const y = cam.screenY(p.alt, 1, z);
      if (y > cam.viewH + 200) continue;
      ctx.save();
      ctx.translate(cam.screenX(p.x, 1, z), y);
      ctx.rotate(p.rot);
      ctx.scale(z, z);
      ctx.fillStyle = "rgba(24, 14, 44, 0.2)";
      ctx.fillRect(-p.width / 2 + 5, -BLOCK_HEIGHT / 2 + 8, p.width, BLOCK_HEIGHT);
      ctx.translate(-p.width / 2, -BLOCK_HEIGHT / 2);
      drawBlock(ctx, stock, p.floor, p.u, p.width, p.tornL, p.tornR, true);
      ctx.restore();
    }
  }

  drawBits(ctx: CanvasRenderingContext2D, cam: Camera): void {
    const z = cam.zoom;
    const base = ctx.getTransform();
    for (const b of this.bits) {
      if (b.life <= 0) continue;
      const k = b.life / b.total;
      ctx.setTransform(base);
      ctx.translate(cam.screenX(b.x, 1, z), cam.screenY(b.alt, 1, z));
      ctx.fillStyle = b.color;
      if (b.dust) {
        ctx.globalAlpha = k * 0.8;
        const r = b.size * (1.5 - k * 0.7) * z;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = Math.min(1, k * 3);
        ctx.rotate(b.rot);
        ctx.scale(z, z * Math.cos(b.rot * 1.7));
        ctx.fillRect(-b.size / 2, -b.size / 2, b.size, b.size * 0.8);
      }
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(base);
  }

  /** Carteles cortos ("+2", "¡Perfecto!") sobre una etiqueta de papel. */
  drawTags(ctx: CanvasRenderingContext2D, cam: Camera, font: string): void {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = font;
    for (const t of this.tags) {
      if (t.life <= 0) continue;
      const age = TAG_LIFE - t.life;
      if (t.width === 0) t.width = ctx.measureText(t.text).width + 22;
      const pop = age < 0.16 ? 1.15 * (age / 0.16) : 1 + 0.15 * Math.exp(-(age - 0.16) * 14);
      const half = (t.width * pop) / 2 + 6;
      const x = Math.min(cam.viewW - half, Math.max(half, cam.screenX(t.x, 1, cam.zoom)));
      ctx.save();
      ctx.globalAlpha = Math.min(1, t.life * 4);
      ctx.translate(x, cam.screenY(t.alt, 1, cam.zoom) - age * 16);
      ctx.rotate(-0.045);
      ctx.scale(pop, pop);
      ctx.fillStyle = "rgba(24, 14, 44, 0.25)";
      ctx.fillRect(-t.width / 2 + 2.5, -10, t.width, 27);
      ctx.fillStyle = t.gold ? "#f9c646" : "#fff6e2";
      ctx.fillRect(-t.width / 2, -14, t.width, 27);
      ctx.fillStyle = "#3a2b45";
      ctx.fillText(t.text, 0, 0.5);
      ctx.restore();
    }
  }
}
