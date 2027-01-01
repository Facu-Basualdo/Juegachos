import type { Camera } from "../Camera";
import { BLOCK_HEIGHT, FIELD_HEIGHT, GROUND_MARGIN } from "../constants";
import { FAR_PERIOD, HOUSES_PERIOD, farCity, houses } from "./city";
import { FLOATERS, FRONT, ROOFS, STREET, type Floater, type Grounded } from "./layout";
import { grain, type PaperStock, type Sprite, type SpriteDef } from "./paper";
import { plinth } from "./props";

/** El decorado: tiras de cielo, calle, azoteas y todo lo que cuelga en el aire. */

// --- Color del cielo segun el piso ---
type Stop = readonly [number, string];
const SKY: readonly Stop[] = [
  [-8, "#f8e3b6"], [1, "#f6e6c2"], [7, "#d3e8d2"], [13, "#a6dbdd"], [21, "#7fc8e4"], [27, "#a4cfe8"],
  [30, "#f0e0c6"], [33, "#fbcf94"], [37, "#f9ab72"], [41, "#ee8066"], [45, "#c9607f"], [50, "#874f9a"],
  [56, "#54449a"], [63, "#353684"], [72, "#252a68"], [84, "#1c2354"], [98, "#171a42"],
  [108, "#261a50"], [118, "#3a1f5c"], [128, "#173252"], [138, "#123c52"], [148, "#171a42"],
];
const LOOP_FROM = 98;
const LOOP_FLOORS = 50;
const LUT_MIN = -24;
/** Muestras por piso. */
const LUT_STEP = 2;

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

function buildRamp(shade: number): string[] {
  const out: string[] = [];
  const last = SKY[SKY.length - 1][0];
  for (let i = 0; LUT_MIN + i / LUT_STEP <= last; i++) {
    const floor = LUT_MIN + i / LUT_STEP;
    let a = 0;
    while (a < SKY.length - 2 && floor > SKY[a + 1][0]) a++;
    const [f0, c0] = SKY[a];
    const [f1, c1] = SKY[a + 1];
    const k = Math.min(1, Math.max(0, (floor - f0) / (f1 - f0)));
    const p = hex(c0);
    const q = hex(c1);
    const ch = (j: number): number => Math.round(Math.min(255, (p[j] + (q[j] - p[j]) * k) * shade));
    out.push(`rgb(${ch(0)}, ${ch(1)}, ${ch(2)})`);
  }
  return out;
}
/** Dos tonos que se alternan para que siempre se lea el borde de cada hoja. */
const RAMPS = [buildRamp(1), buildRamp(0.965)];

export function skyColor(floor: number, tone: 0 | 1 = 0): string {
  const f = floor > LOOP_FROM ? LOOP_FROM + ((floor - LOOP_FROM) % LOOP_FLOORS) : floor;
  const ramp = RAMPS[tone];
  return ramp[Math.min(ramp.length - 1, Math.max(0, Math.round((f - LUT_MIN) * LUT_STEP)))];
}

// --- Tiras ---
const STRIP_DEPTH = 0.3;
/** Alto de cada tira en pantalla, en unidades. */
const STRIP_H = 104;
const WAVE = 15;
const SPAN = 3200;

function buildStrip(variant: number): Path2D {
  const p = new Path2D();
  p.moveTo(-SPAN, -STRIP_H - WAVE * 2);
  p.lineTo(SPAN, -STRIP_H - WAVE * 2);
  const a = 210 + variant * 46;
  for (let x = SPAN; x >= -SPAN; x -= 16) {
    // Ondas de tijera: lomos redondos y valles en punta.
    const u = Math.abs(Math.sin((x / a) * Math.PI + variant));
    const v = Math.sin(x / (a * 0.43) + variant * 2);
    p.lineTo(x, -WAVE + u * WAVE * 1.7 + v * 3);
  }
  p.closePath();
  return p;
}
const STRIPS = [buildStrip(0), buildStrip(1), buildStrip(2)];

const WRAP = 1040;
/** Altura de reposo de la camara en una pantalla apaisada: la referencia de `layout.ts`. */
const BASE_REST = FIELD_HEIGHT / 2 - GROUND_MARGIN;
const FLAP_HZ = 2.6;

export class Scenery {
  private readonly stock: PaperStock;
  private time = 0;
  private grainPattern: CanvasPattern | null = null;
  private readonly split: number;
  private readonly calm: boolean;

  constructor(stock: PaperStock, calm: boolean) {
    this.stock = stock;
    this.calm = calm;
    const i = FLOATERS.findIndex((p) => p.depth > 1);
    this.split = i < 0 ? FLOATERS.length : i;
  }

  update(dt: number): void {
    this.time += this.calm ? dt * 0.35 : dt;
  }

  drawBack(ctx: CanvasRenderingContext2D, cam: Camera): void {
    this.drawSky(ctx, cam);
    const base = ctx.getTransform();
    const ground = cam.screenY(0, 1, cam.zoom);
    if (ground < cam.viewH + 1100) {
      this.tile(ctx, cam, base, farCity, FAR_PERIOD, 0.4, 78, "#8dbfb8", ground);
      for (const r of ROOFS) if (r.depth < 0.7) this.drawGrounded(ctx, cam, base, r);
      this.drawFloaters(ctx, cam, base, 0, this.split);
      for (const r of ROOFS) if (r.depth >= 0.7) this.drawGrounded(ctx, cam, base, r);
      this.tile(ctx, cam, base, houses, HOUSES_PERIOD, 0.88, 10, "#b98a78", ground);
      ctx.setTransform(base);
      this.drawPavement(ctx, cam, ground);
      for (const p of STREET) this.drawGrounded(ctx, cam, base, p);
      const s = cam.zoom;
      this.put(ctx, base, this.stock.get(plinth), cam.screenX(0, 1, s), ground, s, 0, false);
    } else {
      this.drawFloaters(ctx, cam, base, 0, this.split);
    }
    ctx.setTransform(base);
  }

  drawFront(ctx: CanvasRenderingContext2D, cam: Camera): void {
    const base = ctx.getTransform();
    // Al retroceder, lo que estaba delante taparia la base: se va con el zoom.
    const fade = Math.max(0, Math.min(1, (cam.zoom - 0.55) / 0.35));
    if (fade > 0) {
      ctx.globalAlpha = fade;
      if (cam.screenY(0, 1, 1) < cam.viewH + 200) for (const p of FRONT) this.drawGrounded(ctx, cam, base, p);
      this.drawFloaters(ctx, cam, base, this.split, FLOATERS.length);
      ctx.globalAlpha = 1;
    }
    ctx.setTransform(base);
  }

  private drawSky(ctx: CanvasRenderingContext2D, cam: Camera): void {
    const s = cam.layerScale(STRIP_DEPTH);
    const step = STRIP_H / STRIP_DEPTH;
    const base = ctx.getTransform();
    const altAt = (y: number): number => cam.y - (y - cam.viewH / 2) / (STRIP_DEPTH * s);
    const first = Math.floor(altAt(cam.viewH) / step) - 1;
    const last = Math.ceil(altAt(0) / step) + 1;
    ctx.fillStyle = skyColor(cam.floorAt(cam.viewH));
    ctx.fillRect(0, 0, cam.viewW, cam.viewH);
    for (let j = first; j <= last; j++) {
      const y = cam.screenY(j * step, STRIP_DEPTH, s);
      const shape = STRIPS[((j % 3) + 3) % 3];
      const x = cam.screenX(0, STRIP_DEPTH, s) + Math.sin(this.time * 0.12 + j * 1.7) * 26 * s;
      ctx.setTransform(base);
      ctx.translate(x + 3 * s, y + 12 * s);
      ctx.scale(s, s);
      ctx.fillStyle = "rgba(30, 14, 60, 0.07)";
      ctx.fill(shape);
      ctx.translate(-1, -4);
      ctx.fill(shape);
      ctx.translate(-1, -4);
      ctx.fill(shape);
      ctx.translate(-1, -4);
      ctx.fillStyle = skyColor(cam.floorAt(y - STRIP_H * 0.5 * s), (j & 1) as 0 | 1);
      ctx.fill(shape);
    }
    ctx.setTransform(base);
    this.grainPattern ??= ctx.createPattern(grain(), "repeat");
    if (this.grainPattern) {
      // El grano viaja con el cielo: quieto parecia un vidrio sucio adelante.
      const gy = (cam.y * STRIP_DEPTH) % 192;
      ctx.translate(0, gy);
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(0, -gy, cam.viewW, cam.viewH);
      ctx.translate(0, -gy);
    }
  }

  private drawPavement(ctx: CanvasRenderingContext2D, cam: Camera, ground: number): void {
    const z = cam.zoom;
    if (ground - 20 * z > cam.viewH) return;
    const w = cam.viewW;
    ctx.fillStyle = "#e3cdb6";
    ctx.fillRect(0, ground - 20 * z, w, 62 * z);
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.fillRect(0, ground - 20 * z, w, 1.6 * z);
    // Baldosas
    ctx.fillStyle = "rgba(120, 80, 80, 0.16)";
    ctx.fillRect(0, ground + 6 * z, w, 1.4 * z);
    const first = Math.floor(-cam.cx / (46 * z));
    const count = Math.ceil(w / (46 * z)) + 1;
    for (let i = first; i <= first + count; i++) ctx.fillRect(cam.cx + (i * 46 - cam.x) * z, ground - 18 * z, 1.4 * z, 54 * z);
    // Cordon y calle
    ctx.fillStyle = "#b9a39a";
    ctx.fillRect(0, ground + 36 * z, w, 10 * z);
    ctx.fillStyle = "#6a5d72";
    ctx.fillRect(0, ground + 46 * z, w, cam.viewH);
    ctx.fillStyle = "rgba(20, 10, 40, 0.22)";
    ctx.fillRect(0, ground + 46 * z, w, 5 * z);
    ctx.fillStyle = "#f2e2c4";
    const dash = 96 * z;
    for (let x = cam.cx - Math.ceil(cam.cx / dash) * dash; x < w; x += dash) ctx.fillRect(x, ground + 82 * z, 46 * z, 5 * z);
  }

  /** Tira que se repite a lo ancho, con su color rellenando hacia abajo. */
  private tile(ctx: CanvasRenderingContext2D, cam: Camera, base: DOMMatrix, def: SpriteDef, period: number, depth: number, lift: number, fill: string, ground: number): void {
    const s = cam.layerScale(depth);
    const y = this.groundY(cam, depth, s, lift);
    const sprite = this.stock.get(def);
    if (y + sprite.y * s > cam.viewH) return;
    ctx.setTransform(base);
    ctx.fillStyle = fill;
    if (ground > y) ctx.fillRect(0, y, cam.viewW, ground - y);
    const x0 = cam.screenX(-period / 2, depth, s);
    const from = Math.floor(-x0 / (period * s));
    for (let i = from; x0 + i * period * s < cam.viewW; i++) this.put(ctx, base, sprite, x0 + i * period * s, y, s, 0, false);
  }

  /** Apoyo de una capa de la calle: coincide con la vereda cuando la camara esta abajo. */
  private groundY(cam: Camera, depth: number, s: number, lift: number): number {
    const alt = cam.restY - (cam.restY - lift) / depth;
    return cam.screenY(alt, depth, s);
  }

  private drawGrounded(ctx: CanvasRenderingContext2D, cam: Camera, base: DOMMatrix, p: Grounded): void {
    const layer = cam.layerScale(p.depth);
    const s = layer * p.scale;
    const sprite = this.stock.get(p.def);
    const y = this.groundY(cam, p.depth, layer, p.lift);
    if (y + sprite.y * s > cam.viewH || y + (sprite.y + sprite.h) * s < 0) return;
    const x = cam.screenX(p.x, p.depth, layer);
    if (x + sprite.w * s < 0 || x - sprite.w * s > cam.viewW) return;
    this.put(ctx, base, sprite, x, y, s, 0, p.flip);
  }

  private drawFloaters(ctx: CanvasRenderingContext2D, cam: Camera, base: DOMMatrix, from: number, to: number): void {
    let depth = -1;
    let layer = 1;
    // Una pantalla alta arranca con la camara mas arriba: el decorado sube lo mismo, asi la
    // calle del celu no muestra ya el atardecer. Se va con el zoom: al final manda el piso real.
    const raise = Math.max(0, cam.restY - BASE_REST) * Math.min(1, cam.zoom);
    for (let i = from; i < to; i++) {
      const p = FLOATERS[i];
      if (p.depth !== depth) {
        depth = p.depth;
        layer = cam.layerScale(depth);
      }
      const y = cam.screenY(p.floor * BLOCK_HEIGHT + raise, depth, layer);
      if (y < -260 || y > cam.viewH + 260) continue;
      this.drawFloater(ctx, cam, base, p, y, layer);
    }
  }

  private drawFloater(ctx: CanvasRenderingContext2D, cam: Camera, base: DOMMatrix, p: Floater, y: number, layer: number): void {
    const t = this.time;
    const s = layer * p.scale;
    let wx = p.x;
    let rot = 0;
    let def = p.def;
    switch (p.anim) {
      case "drift":
        wx += Math.sin(t * 0.11 + p.phase) * 46;
        break;
      case "sway":
        rot = Math.sin(t * 1.1 + p.phase) * 0.13;
        wx += Math.sin(t * 0.7 + p.phase) * 5;
        break;
      case "bob":
        y += Math.sin(t * 0.8 + p.phase) * 7 * layer;
        rot = Math.sin(t * 0.5 + p.phase) * 0.09;
        break;
      case "spin":
        rot = t * 0.03;
        break;
      case "fly": {
        const dir = p.flip ? -1 : 1;
        wx = ((((p.x + dir * t * 26 + WRAP) % (WRAP * 2)) + WRAP * 2) % (WRAP * 2)) - WRAP;
        y += Math.sin(t * 1.3 + p.phase) * 5 * layer;
        if (p.alt && Math.sin(t * FLAP_HZ * 6.283 + p.phase) > 0) def = p.alt;
        break;
      }
    }
    const x = cam.screenX(wx, p.depth, layer);
    if (x < -260 * s - 10 || x > cam.viewW + 260 * s + 10) return;
    this.put(ctx, base, this.stock.get(def), x, y, s, rot, p.flip);
  }

  private put(ctx: CanvasRenderingContext2D, base: DOMMatrix, sprite: Sprite, x: number, y: number, s: number, rot: number, flip: boolean): void {
    ctx.setTransform(base);
    ctx.translate(x, y);
    if (rot !== 0) ctx.rotate(rot);
    ctx.scale(flip ? -s : s, s);
    ctx.drawImage(sprite.img, sprite.x, sprite.y, sprite.w, sprite.h);
  }
}
