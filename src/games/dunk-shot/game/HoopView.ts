import { RIM_END_RADIUS, RIM_RADIUS, SIGN_FONT, VIEW_WIDTH } from "./constants";
import type { Hoop } from "./Hoop";
import { Net } from "./Net";
import { bitmap, blit, clamp, corrugated, ease, glow, seeded, type Bitmap, type Ctx } from "./paint";

const PLATE_W = 112;
const PLATE_H = 74;
const PLATE_UP = 88; // de la linea del aro al borde de arriba de la chapa
const PLATES = 5;

/** Un aro dibujado: chapa, brazo o riel, aro y su red. */
export class HoopView {
  hoop: Hoop;
  readonly net = new Net();
  /** 0 recien aparece, 1 en su lugar. */
  grow = 0;
  /** El aro que ya se uso se apaga y se va. */
  leaving = 0;
  lit = 0;
  /** Inclinacion por golpes en la punta del aro. */
  private tilt = 0;
  private tiltV = 0;

  constructor(hoop: Hoop) {
    this.hoop = hoop;
  }

  hit(side: -1 | 1, speed: number): void {
    this.tiltV += side * Math.min(3.2, speed / 260);
  }

  update(dt: number, isTarget: boolean): void {
    this.grow = Math.min(1, this.grow + dt * 4);
    this.lit += ((isTarget ? 1 : 0) - this.lit) * ease(8, dt);
    this.tiltV += (-this.tilt * 620 - this.tiltV * 11) * dt;
    this.tilt = clamp(this.tilt + this.tiltV * dt, -0.16, 0.16);
  }

  get angle(): number {
    return this.tilt;
  }
}

/** Los bitmaps compartidos por todos los aros. */
export class HoopArt {
  private readonly plates: Bitmap[] = [];
  private readonly lamp: Bitmap;

  constructor(px: number) {
    for (let i = 0; i < PLATES; i++) this.plates.push(bitmap(PLATE_W, PLATE_H, px, (c) => paintPlate(c, i)));
    this.lamp = glow("#ffcf87", 105, Math.min(px, 1));
  }

  /** Detras de la pelota: soporte, chapa, mitad lejana del aro y de la red. */
  drawBack(ctx: Ctx, v: HoopView, x: number, ballShadow: { x: number; y: number } | null): void {
    const h = v.hoop;
    const k = 1 - (1 - v.grow) ** 3;
    ctx.globalAlpha = (1 - v.leaving) * Math.min(1, v.grow * 2);
    this.drawMount(ctx, h, x, k);

    if (v.lit > 0.01) {
      ctx.globalCompositeOperation = "lighter";
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * v.lit * 0.5;
      blit(ctx, this.lamp, x - 105, h.y - 150);
      ctx.globalAlpha = a;
      ctx.globalCompositeOperation = "source-over";
    }

    ctx.save();
    ctx.translate(x, h.y - 46);
    ctx.rotate(v.angle * 0.35);
    ctx.scale(k, k);
    ctx.fillStyle = "rgba(8,8,28,0.4)";
    ctx.fillRect(-PLATE_W / 2 + 5, -PLATE_UP + 52, PLATE_W, PLATE_H);
    blit(ctx, this.plates[h.index % PLATES], -PLATE_W / 2, -PLATE_UP + 46);
    if (ballShadow) {
      ctx.beginPath();
      ctx.rect(-PLATE_W / 2, -PLATE_UP + 46, PLATE_W, PLATE_H);
      ctx.clip();
      ctx.fillStyle = "rgba(8,6,26,0.42)";
      ctx.beginPath();
      ctx.arc(ballShadow.x - x + 7, ballShadow.y - h.y + 46 + 11, 21, 0, 7);
      ctx.fill();
    }
    // Apagada cuando no es el destino.
    if (v.lit < 0.99) {
      ctx.fillStyle = `rgba(12,12,40,${0.5 * (1 - v.lit)})`;
      ctx.fillRect(-PLATE_W / 2, -PLATE_UP + 46, PLATE_W, PLATE_H);
    }
    // Lamparita con pantalla, arriba de la chapa.
    ctx.fillStyle = "#1a1632";
    ctx.beginPath();
    ctx.moveTo(-5, -54);
    ctx.lineTo(5, -54);
    ctx.lineTo(13, -44);
    ctx.lineTo(-13, -44);
    ctx.fill();
    ctx.fillStyle = v.lit > 0.5 ? "#fff1c9" : "#5d5870";
    ctx.fillRect(-9, -44.5, 18, 3);
    ctx.restore();

    ctx.save();
    ctx.translate(x, h.y);
    ctx.rotate(v.angle);
    v.net.drawBack(ctx, 0, 0);
    ctx.strokeStyle = "#8e2c1c";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, RIM_RADIUS, 10, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    // Soldadura que une el aro con la chapa.
    ctx.fillStyle = "#702619";
    ctx.fillRect(-9, -17, 18, 9);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /** Delante de la pelota: red y mitad cercana del aro. */
  drawFront(ctx: Ctx, v: HoopView, x: number): void {
    const h = v.hoop;
    ctx.globalAlpha = (1 - v.leaving) * Math.min(1, v.grow * 2);
    ctx.save();
    ctx.translate(x, h.y);
    ctx.rotate(v.angle);
    v.net.drawFront(ctx, 0, 0);
    ctx.lineCap = "round";
    for (const [width, color, dy] of [
      [8.5, "rgba(30,10,24,0.75)", 1],
      [6.5, v.net.heat > 0.3 ? "#ff7a35" : "#ff4f2b", 0],
      [1.8, "rgba(255,214,180,0.85)", -1.8],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.ellipse(0, dy, RIM_RADIUS, 10, 0, dy < 0 ? 0.35 : 0, Math.PI - (dy < 0 ? 0.35 : 0));
      ctx.stroke();
    }
    // Las puntas: lo unico solido del aro.
    for (const s of [-1, 1]) {
      ctx.fillStyle = "#5e1c14";
      ctx.beginPath();
      ctx.arc(s * RIM_RADIUS, 0, RIM_END_RADIUS, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#ff6a40";
      ctx.beginPath();
      ctx.arc(s * RIM_RADIUS, 0, RIM_END_RADIUS - 1.6, 0, 7);
      ctx.fill();
      ctx.fillStyle = "#ffe0c2";
      ctx.beginPath();
      ctx.arc(s * RIM_RADIUS - 1.6, -2, 2, 0, 7);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /** Cano soldado a la pared; si el aro se mueve, riel con topes hasta donde llega. */
  private drawMount(ctx: Ctx, h: Hoop, x: number, k: number): void {
    const left = h.baseX < VIEW_WIDTH / 2;
    const wall = left ? 0 : VIEW_WIDTH;
    const dir = left ? 1 : -1;
    const y = h.y - 60;
    const end = h.amp > 0 ? h.baseX + dir * (h.amp + 30) : x;
    const tip = wall + (end - wall) * k;
    // Placa contra la pared.
    ctx.fillStyle = "#2a2444";
    ctx.fillRect(left ? 0 : VIEW_WIDTH - 9, y - 15, 9, 34);
    ctx.fillStyle = "#8f8aa0";
    for (const by of [-10, 10]) ctx.fillRect(left ? 3 : VIEW_WIDTH - 6, y + by, 3.4, 3.4);
    ctx.lineCap = "butt";
    for (const [dy, w, color] of [
      [0, 7, "#221d3a"],
      [-0.5, 4.4, "#6f6a86"],
      [-1.6, 1.2, "rgba(230,230,255,0.6)"],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(wall, y + dy);
      ctx.lineTo(tip, y + dy);
      if (h.amp === 0) {
        ctx.moveTo(wall, y + 15 + dy);
        ctx.lineTo(wall + dir * 44 * k, y + dy);
      }
      ctx.stroke();
    }
    if (h.amp > 0) {
      for (const s of [-1, 1]) {
        const sx = h.baseX + s * (h.amp + 26);
        ctx.fillStyle = "#e0b040";
        ctx.fillRect(sx - 3.5, y - 10, 7, 20);
        ctx.fillStyle = "#1f1a34";
        ctx.fillRect(sx - 3.5, y - 3, 7, 5);
      }
      // Carrito con rueditas.
      ctx.fillStyle = "#17132a";
      ctx.fillRect(x - 22, y - 9, 44, 14);
      ctx.fillStyle = "#c9c3d6";
      for (const s of [-13, 13]) {
        ctx.beginPath();
        ctx.arc(x + s, y - 6, 5, 0, 7);
        ctx.fill();
      }
    }
  }
}

/** Chapas recicladas, pintadas a mano. */
function paintPlate(c: Ctx, kind: number): void {
  const rnd = seeded(kind * 17 + 9);
  const W = PLATE_W;
  const H = PLATE_H;
  const bg = ["#d9ccb0", "#3f7596", "#c9a544", "#8fa0a8", "#b65a42"][kind];
  const ink = ["#a5392c", "#e6dabb", "#3a2440", "#2c3560", "#f0e0bc"][kind];
  if (kind === 3) corrugated(c, 0, 0, W, H, bg, rnd);
  else {
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
  }
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "rgba(255,240,200,0.32)");
  g.addColorStop(1, "rgba(20,14,50,0.36)");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = ink;
  c.lineWidth = 4;
  c.strokeRect(7, 7, W - 14, H - 14);
  c.strokeRect(W / 2 - 22, 26, 44, H - 26);
  c.globalAlpha = 0.55;
  c.fillStyle = ink;
  c.textAlign = "center";
  c.font = `22px ${SIGN_FONT}`;
  c.fillText(["EZQ", "10", "SUR", "24", "LUZ"][kind], W / 2, 50);
  c.globalAlpha = 1;
  // Oxido que baja desde los bulones y bordes comidos.
  for (const [bx, by] of [
    [6, 6],
    [W - 6, 6],
    [6, H - 6],
    [W - 6, H - 6],
  ]) {
    c.fillStyle = "rgba(120,58,32,0.55)";
    c.fillRect(bx - 1.5, by, 3, 10 + rnd() * 14);
    c.fillStyle = "#4a4560";
    c.beginPath();
    c.arc(bx, by, 2.6, 0, 7);
    c.fill();
  }
  for (let i = 0; i < 22; i++) {
    const edge = Math.floor(rnd() * 4);
    const t = rnd();
    const ex = edge < 2 ? t * W : edge === 2 ? 0 : W;
    const ey = edge < 2 ? (edge ? H : 0) : t * H;
    c.fillStyle = `rgba(118,54,30,${0.3 + rnd() * 0.45})`;
    c.beginPath();
    c.ellipse(ex, ey, 2 + rnd() * 8, 1.5 + rnd() * 5, rnd() * 3, 0, 7);
    c.fill();
  }
  c.strokeStyle = "rgba(14,10,34,0.9)";
  c.lineWidth = 2;
  c.strokeRect(1, 1, W - 2, H - 2);
}
