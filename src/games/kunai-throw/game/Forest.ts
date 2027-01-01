import { INK, LACQUER, LOG_CENTER_X, LOG_CENTER_Y, VIEW_WIDTH } from "./constants";
import { bitmap, blit, clamp, leaf, mix, mixHex, rgba, seeded, wobble, type Bitmap, type Ctx } from "./ink";
import type { Mood } from "./moods";
import type { View } from "./View";

const MOON_R = 226;
const VEIL = 120;

interface Stalk {
  art: Bitmap;
  x: number;
  sway: number; // rad
  phase: number;
}

interface Lantern {
  x: number;
  y: number;
  size: number;
  cord: number;
  phase: number;
}

/** El paisaje: cielo, luna, montes, tres filas de bambu con niebla entre medio y el dojo. */
export class Forest {
  private readonly view: View;
  private readonly paper: Bitmap;
  private readonly moonWash: Bitmap;
  private readonly hills: Bitmap;
  private readonly grove: Bitmap;
  private readonly fog: Bitmap;
  private readonly gate: Bitmap | null = null;
  private readonly dojo: Bitmap | null = null;
  private readonly dojoW: number = 0;
  private readonly deck: Bitmap;
  private readonly lantern: Bitmap;
  private readonly lanternGlow: Bitmap;
  private readonly mid: Stalk[] = [];
  private readonly near: Stalk[] = [];
  private readonly lanterns: Lantern[] = [];

  private sky: CanvasGradient | null = null;
  private skyKey = "";
  private moonColor = "";
  /** Velo del color del clima, centrado en y = 0 y disuelto arriba y abajo. */
  private veil: CanvasGradient | null = null;

  constructor(view: View) {
    this.view = view;
    const w = view.x1 - view.x0;
    const h = view.y1 - view.y0;
    const px = view.px;
    const soft = Math.min(px, 1);
    const side = -view.x0; // bosque a cada lado del campo

    this.paper = bitmap(w, h, px, (c) => paintPaper(c, w, h));
    this.moonWash = bitmap(MOON_R * 2, MOON_R * 2, Math.min(px, 1.5), paintMoon);
    this.hills = bitmap(w, 420, soft, (c) => paintHills(c, w));
    this.grove = bitmap(w, h, soft, (c) => this.paintGrove(c, w, h));
    this.fog = bitmap(900, 260, 0.5, paintFog);
    this.deck = bitmap(w, 320, px, (c) => paintDeck(c, w));
    this.lantern = bitmap(70, 110, px, paintLantern);
    this.lanternGlow = bitmap(240, 240, 0.5, (c) => {
      const g = c.createRadialGradient(120, 120, 6, 120, 120, 120);
      g.addColorStop(0, "rgba(255,176,86,0.75)");
      g.addColorStop(0.3, "rgba(255,140,60,0.26)");
      g.addColorStop(1, "rgba(255,120,50,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 240, 240);
    });

    // Bambu de verdad: se mece. Nunca tapa la luna ni la linea de tiro.
    const rnd = seeded(17);
    const tall = h + 60;
    const midArt = [0, 1, 2].map((i) => bitmap(190, tall, px, (c) => paintStalk(c, 95, tall, 13 + i * 2.5, 0.62, seeded(i + 60))));
    const nearArt = [0, 1, 2].map((i) => bitmap(280, tall, px, (c) => paintStalk(c, 140, tall, 25 + i * 4, 1, seeded(i + 80))));
    const put = (list: Stalk[], art: Bitmap[], x: number, i: number): void => {
      if (x > view.x0 - 90 && x < view.x1 + 90) list.push({ art: art[i % art.length], x, sway: 0.006 + rnd() * 0.006, phase: rnd() * 6 });
    };
    const dojoSide = side > 200;
    for (let i = 0; i < 9; i++) {
      put(this.mid, midArt, VIEW_WIDTH + 6 + i * 62 + rnd() * 30, i);
      if (!dojoSide) put(this.mid, midArt, -6 - i * 62 - rnd() * 30, i + 1);
    }
    if (side > 60) {
      for (const [i, k] of [0.34, 0.66, 0.98].entries()) put(this.near, nearArt, VIEW_WIDTH + side * k, i);
      if (!dojoSide) for (const [i, k] of [0.4, 0.95].entries()) put(this.near, nearArt, -side * k, i + 1);
    }
    if (dojoSide) {
      this.dojoW = side - 34;
      this.dojo = bitmap(this.dojoW + 60, 760, px, (c) => paintDojo(c, this.dojoW));
      this.gate = bitmap(190, 210, soft * 1.2, paintGate);
      put(this.mid, midArt, -4, 0);
      put(this.near, nearArt, view.x0 + 12, 2);
      this.lanterns.push({ x: -52, y: 236, size: 1.15, cord: 46, phase: 0 }, { x: -150, y: 226, size: 0.95, cord: 30, phase: 2 });
      this.lanterns.push({ x: VIEW_WIDTH + side * 0.22, y: 70, size: 1.1, cord: 400, phase: 4 }, { x: VIEW_WIDTH + side * 0.5, y: 190, size: 0.85, cord: 400, phase: 1 });
    } else {
      this.lanterns.push({ x: 40, y: Math.min(view.y0 + 120, 20), size: 0.9, cord: 400, phase: 0 });
      this.lanterns.push({ x: 446, y: Math.min(view.y0 + 210, 74), size: 0.72, cord: 400, phase: 3 });
    }
  }

  /** @param t mezcla entre el clima anterior y el actual, 0..1 @param gust golpe de viento */
  draw(c: Ctx, from: Mood, to: Mood, t: number, time: number, gust: number): void {
    const v = this.view;
    const w = v.x1 - v.x0;
    const h = v.y1 - v.y0;
    this.blend(c, from, to, t);
    const haze = mix(from.haze, to.haze, t);
    const wind = mix(from.wind, to.wind, t);

    c.fillStyle = this.sky!;
    c.fillRect(v.x0, v.y0, w, h);

    // Luna: halo, disco y manchas de aguada.
    c.fillStyle = this.moonColor;
    c.globalAlpha = 0.1;
    for (const k of [1.42, 1.2]) {
      c.beginPath();
      c.arc(LOG_CENTER_X, LOG_CENTER_Y, MOON_R * k, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    c.beginPath();
    c.arc(LOG_CENTER_X, LOG_CENTER_Y, MOON_R, 0, 7);
    c.fill();
    blit(c, this.moonWash, LOG_CENTER_X - MOON_R, LOG_CENTER_Y - MOON_R);

    blit(c, this.hills, v.x0, 330);
    this.drawFog(c, 430, 0.55 * haze, time * 5, 1.2);
    blit(c, this.grove, v.x0, v.y0);
    if (this.gate) blit(c, this.gate, VIEW_WIDTH + (v.x1 - VIEW_WIDTH) * 0.36, 470);
    this.drawFog(c, 520, 0.8 * haze, -time * 8 + 300, 1.3);
    for (const s of this.mid) this.drawStalk(c, s, time, wind + gust);
    this.drawFog(c, 590, 0.75 * haze, time * 13 + 120, 1);

    if (this.dojo) blit(c, this.dojo, v.x0, -8);
    for (const s of this.near) this.drawStalk(c, s, time, wind + gust);
    for (const l of this.lanterns) this.drawLantern(c, l, time, wind + gust * 2);
    this.drawFog(c, 640, 0.5 * haze, -time * 18, 1);
    blit(c, this.deck, v.x0, 738);
    blit(c, this.paper, v.x0, v.y0);
  }

  private blend(c: Ctx, from: Mood, to: Mood, t: number): void {
    const key = `${from.name}|${to.name}|${Math.round(t * 60)}`;
    if (key === this.skyKey) return;
    this.skyKey = key;
    const g = c.createLinearGradient(0, this.view.y0, 0, this.view.y1);
    const top = mixHex(from.skyTop, to.skyTop, t);
    const low = mixHex(from.skyLow, to.skyLow, t);
    g.addColorStop(0, top);
    g.addColorStop(0.35, mixHex(top, low, 0.35));
    g.addColorStop(0.72, low);
    g.addColorStop(1, mixHex(low, INK, 0.25));
    this.sky = g;
    this.moonColor = mixHex(from.moon, to.moon, t);
    const fog = mixHex(from.fog, to.fog, t);
    this.veil = c.createLinearGradient(0, -VEIL, 0, VEIL);
    this.veil.addColorStop(0, rgba(fog, 0));
    this.veil.addColorStop(0.5, rgba(fog, 1));
    this.veil.addColorStop(1, rgba(fog, 0));
  }

  /** La niebla es una sola aguada, corrida a distinta velocidad en cada capa. */
  private drawFog(c: Ctx, y: number, alpha: number, shift: number, k: number): void {
    const w = this.fog.w * k;
    const h = this.fog.h * k;
    c.globalAlpha = alpha;
    const start = this.view.x0 - (((shift % w) + w) % w);
    for (let x = start; x < this.view.x1; x += w) c.drawImage(this.fog.canvas, x, y - h / 2, w, h);
    c.globalAlpha = alpha * 0.45;
    c.fillStyle = this.veil!;
    c.save();
    c.translate(0, y);
    c.fillRect(this.view.x0, -VEIL, this.view.x1 - this.view.x0, VEIL * 2);
    c.restore();
    c.globalAlpha = 1;
  }

  private drawStalk(c: Ctx, s: Stalk, time: number, wind: number): void {
    const a = s.sway * (Math.sin(time * 0.9 + s.phase) * (0.6 + wind) + wind * 0.9);
    c.save();
    c.translate(s.x, this.view.y1 + 40);
    c.rotate(a);
    blit(c, s.art, -s.art.w / 2, -s.art.h);
    c.restore();
  }

  private drawLantern(c: Ctx, l: Lantern, time: number, wind: number): void {
    const a = Math.sin(time * 1.1 + l.phase) * 0.03 * (1 + wind) + wind * 0.02;
    c.save();
    c.translate(l.x, l.y - l.cord);
    c.rotate(a * (l.cord > 100 ? 0.3 : 1));
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, l.cord);
    c.stroke();
    c.translate(0, l.cord);
    c.rotate(a);
    c.scale(l.size, l.size);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.72 + 0.08 * Math.sin(time * 9 + l.phase * 5) * Math.sin(time * 3.1);
    blit(c, this.lanternGlow, -120, -82);
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    blit(c, this.lantern, -35, -4);
    c.restore();
  }

  /** Bambusal lejano: aguada palida, sin detalle. */
  private paintGrove(c: Ctx, w: number, h: number): void {
    const rnd = seeded(29);
    const mid = LOG_CENTER_X - this.view.x0;
    for (let i = 0; i < w / 13; i++) {
      const x = rnd() * w;
      // Frente a la luna apenas se insinuan.
      const near = clamp((Math.abs(x - mid) - 150) / 130, 0, 1);
      const alpha = mix(0.022, 0.3, near) * (0.5 + rnd() * 0.5);
      const bw = 3 + rnd() * 7;
      const lean = (rnd() - 0.5) * 26;
      c.strokeStyle = rgba(INK, alpha);
      c.lineWidth = bw;
      c.beginPath();
      c.moveTo(x, h);
      c.lineTo(x + lean, 0);
      c.stroke();
      c.strokeStyle = rgba(INK, alpha * 0.8);
      c.lineWidth = 1.4;
      for (let y = rnd() * 60; y < h; y += 46 + bw * 5) {
        const nx = x + lean * (1 - y / h);
        c.beginPath();
        c.moveTo(nx - bw * 0.8, y);
        c.lineTo(nx + bw * 0.8, y);
        c.stroke();
      }
      if (near < 0.3) continue;
      c.fillStyle = rgba(INK, alpha);
      for (let k = 0; k < 9; k++) leaf(c, x + lean + (rnd() - 0.5) * 60, rnd() * h * 0.5, 0.5 + rnd() * 2, 18 + rnd() * 20, 2.6);
    }
  }
}

/** Una cania: tramos con borde cargado y centro lavado, nudos y ramas con hojas. */
function paintStalk(c: Ctx, x: number, h: number, w: number, ink: number, rnd: () => number): void {
  const bend = wobble(rnd, 2);
  const at = (y: number): number => x + bend(y / h / 2) * w * 0.8;
  const dark = ink === 1 ? "#1b2b33" : "#31464d";
  const light = ink === 1 ? "#587469" : "#6d877f";
  let y = h;
  const nodes: number[] = [];
  while (y > -40) {
    const len = w * (3.4 + rnd() * 1.1);
    const y0 = y - len;
    const xa = at(y);
    const xb = at(y0);
    const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, rgba(dark, ink));
    g.addColorStop(0.24, rgba(light, ink));
    g.addColorStop(0.5, rgba(mixHex(light, dark, 0.35), ink));
    g.addColorStop(1, rgba(dark, ink));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(xa - w * 0.54, y);
    c.quadraticCurveTo((xa + xb) / 2 - w * 0.44, (y + y0) / 2, xb - w * 0.54, y0 + 3);
    c.lineTo(xb + w * 0.54, y0 + 3);
    c.quadraticCurveTo((xa + xb) / 2 + w * 0.44, (y + y0) / 2, xa + w * 0.54, y);
    c.fill();
    // Pincel seco a lo largo.
    for (let i = 0; i < 5; i++) {
      const u = (rnd() - 0.5) * w * 0.8;
      c.strokeStyle = rnd() < 0.5 ? rgba("#c9d8c8", 0.16 * ink) : rgba(INK, 0.3 * ink);
      c.lineWidth = 0.6 + rnd() * 1.6;
      c.beginPath();
      c.moveTo(xa + u, y - rnd() * len * 0.3);
      c.lineTo(xb + u, y0 + rnd() * len * 0.4);
      c.stroke();
    }
    c.strokeStyle = rgba(INK, ink);
    c.lineWidth = Math.max(1.4, w * 0.11);
    c.beginPath();
    c.moveTo(xb - w * 0.6, y0 + 2);
    c.quadraticCurveTo(xb, y0 + 5, xb + w * 0.6, y0 + 2);
    c.stroke();
    c.strokeStyle = rgba("#cfdccc", 0.4 * ink);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(xb - w * 0.45, y0 + 5.5);
    c.lineTo(xb + w * 0.3, y0 + 6);
    c.stroke();
    nodes.push(y0);
    y = y0;
  }
  // Ramas: mas abundantes arriba.
  for (const ny of nodes) {
    if (rnd() > 0.72 - (ny / h) * 0.6) continue;
    const dir = rnd() < 0.5 ? -1 : 1;
    let bx = at(ny) + dir * w * 0.4;
    let by = ny;
    c.strokeStyle = rgba(INK, 0.85 * ink);
    c.lineWidth = Math.max(1, w * 0.07);
    for (let k = 0; k < 3; k++) {
      const nx = bx + dir * (w * 0.5 + rnd() * w * 0.5);
      const nyy = by - 8 + k * 6 + rnd() * 6;
      c.beginPath();
      c.moveTo(bx, by);
      c.lineTo(nx, nyy);
      c.stroke();
      bx = nx;
      by = nyy;
      for (let l = 0; l < 4; l++) {
        c.fillStyle = rgba(rnd() < 0.6 ? INK : "#39534d", (0.65 + rnd() * 0.35) * ink);
        leaf(c, bx, by, Math.PI / 2 - dir * (0.1 + rnd() * 1.25), w * (1.7 + rnd() * 1.3), w * 0.2);
      }
    }
  }
}

function paintPaper(c: Ctx, w: number, h: number): void {
  const rnd = seeded(3);
  for (let i = 0; i < (w * h) / 420; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    c.strokeStyle = rnd() < 0.5 ? `rgba(255,250,232,${rnd() * 0.13})` : `rgba(16,24,32,${rnd() * 0.1})`;
    c.lineWidth = 0.5 + rnd() * 0.7;
    const a = rnd() * Math.PI;
    const len = 2 + rnd() * 12;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + rnd() * 3, y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
    c.stroke();
  }
  // Borde de la hoja: la tinta se junta.
  const g = c.createRadialGradient(w / 2, h * 0.42, Math.min(w, h) * 0.5, w / 2, h * 0.5, Math.hypot(w, h) * 0.56);
  g.addColorStop(0, "rgba(12,18,28,0)");
  g.addColorStop(1, "rgba(12,18,28,0.5)");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

function paintMoon(c: Ctx): void {
  const rnd = seeded(8);
  const R = MOON_R;
  c.beginPath();
  c.arc(R, R, R, 0, 7);
  c.clip();
  for (let i = 0; i < 22; i++) {
    const a = rnd() * 7;
    const d = Math.sqrt(rnd()) * R * 0.9;
    const r = 20 + rnd() * 70;
    const x = R + Math.cos(a) * d;
    const y = R + Math.sin(a) * d;
    const g = c.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, `rgba(120,128,120,${0.05 + rnd() * 0.08})`);
    g.addColorStop(0.85, `rgba(120,128,120,${0.05 + rnd() * 0.08})`);
    g.addColorStop(1, "rgba(120,128,120,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, R * 2, R * 2);
  }
  const rim = c.createRadialGradient(R, R, R * 0.7, R, R, R);
  rim.addColorStop(0, "rgba(90,100,100,0)");
  rim.addColorStop(1, "rgba(90,100,100,0.22)");
  c.fillStyle = rim;
  c.fillRect(0, 0, R * 2, R * 2);
}

/** Montes: el filo cargado de tinta y el cuerpo que se disuelve hacia abajo. */
function paintHills(c: Ctx, w: number): void {
  for (const [seed, base, amp, alpha] of [
    [2, 74, 60, 0.3],
    [9, 150, 48, 0.42],
  ]) {
    const ridge = wobble(seeded(seed), 9);
    for (let x = 0; x < w; x += 2) {
      const t = x / 1300;
      const y = base + ridge(t) * amp - Math.abs(ridge(t * 3 + 0.2)) * 14;
      const g = c.createLinearGradient(0, y, 0, y + 170);
      g.addColorStop(0, rgba(INK, alpha));
      g.addColorStop(0.16, rgba(INK, alpha * 0.55));
      g.addColorStop(1, rgba(INK, 0));
      c.fillStyle = g;
      c.fillRect(x, y, 2.4, 180);
    }
  }
}

function paintFog(c: Ctx): void {
  const rnd = seeded(14);
  for (let i = 0; i < 60; i++) {
    const x = rnd() * 900;
    const y = 130 + (rnd() - 0.5) * 120;
    const rx = 70 + rnd() * 130;
    for (const dx of [-900, 0, 900]) {
      c.save();
      c.translate(x + dx, y);
      c.scale(1, 0.34);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, "rgba(222,230,220,0.28)");
      g.addColorStop(1, "rgba(222,230,220,0)");
      c.fillStyle = g;
      c.fillRect(-rx, -rx, rx * 2, rx * 2);
      c.restore();
    }
  }
}

/** La tarima del dojo, donde espera el kunai. */
function paintDeck(c: Ctx, w: number): void {
  const rnd = seeded(6);
  const g = c.createLinearGradient(0, 0, 0, 320);
  g.addColorStop(0, "#3a3430");
  g.addColorStop(0.12, "#2a2829");
  g.addColorStop(1, "#14181f");
  c.fillStyle = g;
  c.fillRect(0, 0, w, 320);
  c.fillStyle = "rgba(240,228,200,0.5)";
  c.fillRect(0, 0, w, 1.6);
  c.fillStyle = "rgba(12,14,20,0.8)";
  c.fillRect(0, 9, w, 2.4);
  const mid = w / 2;
  for (let i = -26; i <= 26; i++) {
    const x = i * 34;
    c.strokeStyle = "rgba(10,12,18,0.75)";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(mid + x, 11);
    c.lineTo(mid + x * 2.4, 320);
    c.stroke();
    for (let k = 0; k < 5; k++) {
      const u = x + 4 + rnd() * 26;
      const y0 = 12 + rnd() * 160;
      const y1 = y0 + 20 + rnd() * 110;
      c.strokeStyle = rnd() < 0.5 ? "rgba(190,168,140,0.10)" : "rgba(8,10,16,0.35)";
      c.lineWidth = 0.8 + rnd() * 1.4;
      c.beginPath();
      c.moveTo(mid + u * (1 + (1.4 * y0) / 320), y0);
      c.lineTo(mid + u * (1 + (1.4 * y1) / 320), y1);
      c.stroke();
    }
  }
  // Reflejo de la luna en la madera encerada.
  const shine = c.createRadialGradient(mid, 40, 4, mid, 40, 260);
  shine.addColorStop(0, "rgba(236,228,206,0.26)");
  shine.addColorStop(1, "rgba(236,228,206,0)");
  c.fillStyle = shine;
  c.fillRect(0, 11, w, 300);
}

/** Farol de papel: 70 x 110, cuelga del punto (35, 4). */
function paintLantern(c: Ctx): void {
  const cx = 35;
  c.fillStyle = INK;
  c.fillRect(cx - 11, 4, 22, 6);
  const g = c.createRadialGradient(cx - 3, 44, 4, cx, 40, 34);
  g.addColorStop(0, "#fff3cd");
  g.addColorStop(0.5, "#ffc873");
  g.addColorStop(1, "#d9662e");
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(cx, 40, 26, 31, 0, 0, 7);
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = "rgba(120,44,20,0.45)";
  c.lineWidth = 1;
  for (let y = 12; y < 72; y += 5.4) {
    c.beginPath();
    c.ellipse(cx, y - 2, 27, 4, 0, 0, Math.PI);
    c.stroke();
  }
  // Tres pinceladas, a modo de emblema.
  c.strokeStyle = "rgba(60,16,16,0.85)";
  c.lineCap = "round";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(cx - 9, 31);
  c.lineTo(cx + 9, 29);
  c.moveTo(cx, 25);
  c.lineTo(cx - 1, 54);
  c.moveTo(cx - 2, 40);
  c.quadraticCurveTo(cx - 8, 48, cx - 12, 51);
  c.moveTo(cx + 2, 40);
  c.quadraticCurveTo(cx + 7, 48, cx + 12, 50);
  c.stroke();
  c.restore();
  c.fillStyle = INK;
  c.fillRect(cx - 11, 69, 22, 5);
  c.fillStyle = LACQUER;
  c.fillRect(cx - 1.5, 74, 3, 10);
  c.fillRect(cx - 4, 82, 8, 4);
  c.strokeStyle = LACQUER;
  c.lineWidth = 1.4;
  for (let i = -3; i <= 3; i++) {
    c.beginPath();
    c.moveTo(cx + i, 86);
    c.lineTo(cx + i * 1.5, 104);
    c.stroke();
  }
}

/** Torii a lo lejos, medio comido por la niebla. */
function paintGate(c: Ctx): void {
  c.fillStyle = "#8f2f2d";
  c.beginPath();
  c.moveTo(4, 24);
  c.quadraticCurveTo(95, 42, 186, 24);
  c.lineTo(180, 42);
  c.quadraticCurveTo(95, 56, 10, 42);
  c.fill();
  c.fillStyle = "#2a2f38";
  c.beginPath();
  c.moveTo(0, 16);
  c.quadraticCurveTo(95, 36, 190, 16);
  c.lineTo(186, 26);
  c.quadraticCurveTo(95, 44, 4, 26);
  c.fill();
  c.fillStyle = "#7d2a2a";
  c.fillRect(24, 68, 142, 9);
  c.fillRect(88, 48, 14, 22);
  for (const [x, lean] of [
    [40, -5],
    [138, 5],
  ]) {
    c.beginPath();
    c.moveTo(x, 44);
    c.lineTo(x + 12, 44);
    c.lineTo(x + 12 + lean, 210);
    c.lineTo(x + lean, 210);
    c.fill();
  }
  const g = c.createLinearGradient(0, 90, 0, 210);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,1)");
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = g;
  c.fillRect(0, 0, 190, 210);
  c.fillStyle = "rgba(0,0,0,0.25)";
  c.fillRect(0, 0, 190, 210);
}

/** El dojo, a la izquierda: alero curvo, vigas de laca y shoji con la luz prendida. */
function paintDojo(c: Ctx, w: number): void {
  const rnd = seeded(12);
  const wallTop = 236;
  const wall = w - 24;
  // Paneles de papel.
  const lit = c.createLinearGradient(0, wallTop, 0, 746);
  lit.addColorStop(0, "#8a4f2c");
  lit.addColorStop(0.3, "#e2a25c");
  lit.addColorStop(0.62, "#ffd796");
  lit.addColorStop(1, "#c57a3e");
  c.fillStyle = lit;
  c.fillRect(0, wallTop, wall, 512);
  for (let i = 0; i < 500; i++) {
    c.strokeStyle = `rgba(255,244,214,${rnd() * 0.2})`;
    c.lineWidth = 0.7;
    const x = rnd() * wall;
    const y = wallTop + rnd() * 500;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (rnd() - 0.5) * 14, y + (rnd() - 0.5) * 14);
    c.stroke();
  }
  // El maestro, tomando te detras del papel.
  const mx = wall * 0.46;
  c.fillStyle = "rgba(72,34,26,0.62)";
  c.beginPath();
  c.ellipse(mx, 522, 23, 27, 0, 0, 7);
  c.fill();
  c.beginPath();
  c.ellipse(mx - 3, 492, 8, 9, 0, 0, 7);
  c.fill();
  c.fillRect(mx - 6, 498, 5, 8);
  c.beginPath();
  c.moveTo(mx - 15, 545);
  c.quadraticCurveTo(mx - 62, 562, mx - 66, 640);
  c.lineTo(mx - 92, 682);
  c.quadraticCurveTo(mx, 700, mx + 92, 682);
  c.lineTo(mx + 66, 640);
  c.quadraticCurveTo(mx + 62, 562, mx + 15, 545);
  c.fill();
  c.beginPath();
  c.moveTo(mx + 44, 572);
  c.quadraticCurveTo(mx + 84, 604, mx + 58, 566);
  c.lineTo(mx + 46, 552);
  c.lineTo(mx + 30, 560);
  c.fill();
  c.fillRect(mx + 34, 536, 18, 15);

  // Marcos del shoji.
  const panel = Math.max(96, wall / Math.round(wall / 124));
  for (let x = wall; x > -panel; x -= panel) {
    c.strokeStyle = "rgba(40,22,20,0.82)";
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 1; i < 3; i++) {
      c.moveTo(x - (panel * i) / 3, wallTop);
      c.lineTo(x - (panel * i) / 3, 650);
    }
    for (let y = wallTop + 50; y < 650; y += 60) {
      c.moveTo(x - panel, y);
      c.lineTo(x, y);
    }
    c.stroke();
    c.fillStyle = "#2b1a1a";
    c.fillRect(x - panel - 4, wallTop, 8, 512);
    c.fillStyle = "#3a2420";
    c.fillRect(x - panel + 4, 650, panel - 8, 90);
    c.strokeStyle = "rgba(200,140,90,0.22)";
    c.lineWidth = 1.4;
    c.strokeRect(x - panel + 11, 659, panel - 22, 72);
  }
  // Viga y columna de laca.
  c.fillStyle = "#1c1519";
  c.fillRect(0, wallTop - 14, wall + 14, 30);
  c.fillStyle = "#8e2325";
  c.fillRect(0, wallTop - 12, wall + 12, 12);
  c.fillStyle = "rgba(255,200,160,0.35)";
  c.fillRect(0, wallTop - 12, wall + 12, 1.8);
  const post = c.createLinearGradient(wall - 8, 0, wall + 14, 0);
  post.addColorStop(0, "#5a1719");
  post.addColorStop(0.35, "#b8332f");
  post.addColorStop(1, "#4a1216");
  c.fillStyle = post;
  c.fillRect(wall - 8, wallTop, 22, 512);
  c.fillStyle = "#1c1519";
  c.fillRect(wall - 12, wallTop + 14, 30, 7);
  c.fillRect(wall - 12, 730, 30, 16);

  // Techo: curva que levanta en la punta, con tejas.
  const roof = (): void => {
    c.beginPath();
    c.moveTo(-10, 60);
    c.quadraticCurveTo(w * 0.55, 150, w + 26, 152);
    c.quadraticCurveTo(w + 50, 150, w + 58, 126);
    c.quadraticCurveTo(w + 50, 192, w - 6, 196);
    c.lineTo(-10, 214);
    c.closePath();
  };
  roof();
  const tiles = c.createLinearGradient(0, 60, 0, 210);
  tiles.addColorStop(0, "#3f525b");
  tiles.addColorStop(1, "#151d26");
  c.fillStyle = tiles;
  c.fill();
  c.save();
  roof();
  c.clip();
  for (let x = -40; x < w + 70; x += 15) {
    c.strokeStyle = "rgba(10,16,22,0.6)";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x - 46, 40);
    c.quadraticCurveTo(x - 8, 130, x + 8, 216);
    c.stroke();
    c.strokeStyle = "rgba(205,222,214,0.16)";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(x - 41, 40);
    c.quadraticCurveTo(x - 3, 130, x + 13, 216);
    c.stroke();
  }
  c.restore();
  c.strokeStyle = "rgba(226,232,216,0.5)";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-10, 60);
  c.quadraticCurveTo(w * 0.55, 150, w + 26, 152);
  c.quadraticCurveTo(w + 50, 150, w + 58, 126);
  c.stroke();
  // Cabezas de las vigas bajo el alero.
  for (let x = 8; x < w; x += 30) {
    c.fillStyle = "#1c1519";
    c.fillRect(x, 206 - (x / w) * 10, 12, 20);
    c.fillStyle = "rgba(236,226,200,0.55)";
    c.fillRect(x + 1.5, 220 - (x / w) * 10, 9, 4);
  }
  // La casa queda en penumbra: la escena es la luna.
  const dim = c.createLinearGradient(0, 0, w, 0);
  dim.addColorStop(0, "rgba(14,20,30,0.55)");
  dim.addColorStop(1, "rgba(14,20,30,0.14)");
  c.globalCompositeOperation = "source-atop";
  c.fillStyle = dim;
  c.fillRect(-10, 0, w + 80, 760);
}
