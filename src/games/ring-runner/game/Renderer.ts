import {
  FONT, R_INNER, R_OUTER, R_PLATE, R_SUB, STREAK_MAX, SUB_RADIUS, TAU, W_INNER, W_OUTER,
} from "./constants";
import { bakeDial, SUB_ANGLES, type DialArt } from "./DialArt";
import type { Effects } from "./Effects";
import { GearTrain } from "./GearTrain";
import type { Layout } from "./Layout";
import type { Mechanism, RingIndex, TapResult, Zone } from "./Mechanism";
import {
  BRASS, BRASS_DARK, BRASS_LIT, BRASS_MID, INK, IVORY, IVORY_SHADE, RUBY, RUBY_DARK, RUBY_LIT, STEEL, STEEL_DARK,
  STEEL_LIT,
} from "./palette";
import { STAGE_DOUBLE, STAGE_MOON, STAGE_RETRO, STAGE_RUBY, STAGE_SWING, STAGE_TWO_RINGS } from "./stages";

export interface Scene {
  mech: Mechanism;
  /** Instante de la simulacion que se dibuja. */
  time: number;
  showZones: boolean;
  showScore: boolean;
  /** Error que termino la partida, mientras se muestra. */
  miss: TapResult | null;
  /** 1 recien acertado, baja a 0: late el puntaje. */
  pulse: number;
  /** Golpe de las campanas de la soneria, 1 -> 0. */
  bell: number;
  shake: number;
}

/** Cuanto giran las ruedas del fondo por cada radian de aguja. */
const GEAR_RATIO = 0.1;
const GEAR_RESPONSE = 14;
/** Etapa que abre cada subesfera (mismo orden que SUB_ANGLES). */
const SUB_STAGES = [STAGE_RUBY, STAGE_SWING, STAGE_DOUBLE, STAGE_RETRO, STAGE_MOON];
const ZONE_OPEN_S = 0.14;

const ringRadius = (r: RingIndex): number => (r === 0 ? R_OUTER : R_INNER);
export const ringWidth = (r: RingIndex): number => (r === 0 ? W_OUTER : W_INNER);

export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly gears = new GearTrain();
  private art!: DialArt;
  private layout!: Layout;
  private backdrop!: CanvasGradient;
  private moonlight!: CanvasGradient;
  private vignette!: CanvasGradient;
  private gearSpeed = 0;
  private clock = 0;
  private readonly open = SUB_STAGES.map(() => 0);
  private innerOpen = 0;

  private readonly canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }

  resize(layout: Layout): void {
    this.layout = layout;
    const { canvas, ctx } = this;
    canvas.width = Math.floor(layout.width * layout.dpr);
    canvas.height = Math.floor(layout.height * layout.dpr);
    canvas.style.width = `${layout.width}px`;
    canvas.style.height = `${layout.height}px`;
    this.art = bakeDial(layout.scale * layout.dpr);
    this.gears.build(layout);

    const { width: w, height: h } = layout;
    this.backdrop = ctx.createLinearGradient(0, 0, w, h);
    this.backdrop.addColorStop(0, "#15233f");
    this.backdrop.addColorStop(1, "#04070f");
    this.moonlight = ctx.createLinearGradient(0, 0, w, h);
    this.moonlight.addColorStop(0, "rgba(16,30,62,0.34)");
    this.moonlight.addColorStop(0.45, "rgba(7,13,30,0.62)");
    this.moonlight.addColorStop(1, layout.side ? "rgba(2,4,11,0.86)" : "rgba(2,4,11,0.72)");
    const reach = Math.hypot(w, h) / 2;
    this.vignette = ctx.createRadialGradient(layout.cx, layout.cy, reach * 0.45, layout.cx, layout.cy, reach * 1.05);
    this.vignette.addColorStop(0, "rgba(2,4,10,0)");
    this.vignette.addColorStop(1, "rgba(2,4,10,0.72)");
  }

  /** Deja las tapas como corresponde a una partida nueva. */
  closeCovers(): void {
    this.open.fill(0);
    this.innerOpen = 0;
  }

  /** `drive`: velocidad con signo de la aguja en juego (0 = reloj parado). */
  update(dt: number, stage: number, drive: number): void {
    this.clock += dt;
    this.gearSpeed += (drive * GEAR_RATIO - this.gearSpeed) * (1 - Math.exp(-GEAR_RESPONSE * dt));
    this.gears.angle += this.gearSpeed * dt;
    const k = 1 - Math.exp(-4.5 * dt);
    for (let i = 0; i < SUB_STAGES.length; i++) this.open[i] += ((stage >= SUB_STAGES[i] ? 1 : 0) - this.open[i]) * k;
    this.innerOpen += ((stage >= STAGE_TWO_RINGS ? 1 : 0) - this.innerOpen) * k;
  }

  draw(scene: Scene, fx: Effects): void {
    const { ctx, layout } = this;
    const px = layout.dpr;
    ctx.setTransform(px, 0, 0, px, 0, 0);
    ctx.fillStyle = this.backdrop;
    ctx.fillRect(0, 0, layout.width, layout.height);

    const k = px * layout.scale;
    const ox = (layout.cx + Math.sin(this.clock * 71) * scene.shake * 9) * px;
    const oy = (layout.cy + Math.cos(this.clock * 83) * scene.shake * 7) * px;
    ctx.setTransform(k, 0, 0, k, ox, oy);
    this.gears.draw(ctx);

    ctx.setTransform(px, 0, 0, px, 0, 0);
    ctx.fillStyle = this.moonlight;
    ctx.fillRect(0, 0, layout.width, layout.height);
    ctx.fillStyle = this.vignette;
    ctx.fillRect(0, 0, layout.width, layout.height);

    ctx.setTransform(k, 0, 0, k, ox, oy);
    this.drawDial(scene, fx);
  }

  private sprite(img: HTMLCanvasElement, size: number): void {
    this.ctx.drawImage(img, -size / 2, -size / 2, size, size);
  }

  private drawDial(scene: Scene, fx: Effects): void {
    const { ctx, art } = this;
    const { mech, time } = scene;
    const ring = mech.active;
    this.sprite(art.dial, art.dialSize);
    this.drawSubdials(scene);

    if (this.innerOpen < 0.99) {
      ctx.globalAlpha = 1 - this.innerOpen;
      this.sprite(art.innerCover, art.innerCoverSize);
      ctx.globalAlpha = 1;
    }
    if (this.innerOpen > 0.02) this.dimRing(ring === 0 ? 1 : 0, this.innerOpen);

    if (scene.showZones) {
      if (mech.pin !== null) this.drawPin(mech.pin, ring, mech.dir);
      for (const z of mech.zones) if (!z.hit) this.drawZone(z, ring, mech, time);
    }
    if (scene.miss) this.drawMiss(scene.miss);

    this.drawHands(scene);
    this.drawPlate(scene);
    fx.draw(ctx);
  }

  /** El aro que no esta en juego se apaga; el que si, queda con el filo encendido. */
  private dimRing(ring: RingIndex, amount: number): void {
    const { ctx } = this;
    const r = ringRadius(ring);
    ctx.globalAlpha = 0.62 * amount;
    ctx.strokeStyle = "#060c1c";
    ctx.lineWidth = ringWidth(ring) + 9;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
    const on: RingIndex = ring === 0 ? 1 : 0;
    ctx.globalAlpha = amount;
    ctx.strokeStyle = BRASS_LIT;
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(0, 0, ringRadius(on) + side * (ringWidth(on) / 2 + 2), 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private arc(r: number, from: number, to: number, width: number, color: string): void {
    const { ctx } = this;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, from, to);
    ctx.stroke();
  }

  private drawZone(z: Zone, ring: RingIndex, mech: Mechanism, t: number): void {
    const { ctx } = this;
    const r = ringRadius(ring);
    const w = ringWidth(ring);
    const c = mech.zoneAngle(z, t);
    const grow = Math.min(1, Math.max(0.05, (t - z.shown) / ZONE_OPEN_S));
    const half = z.half * grow;
    ctx.lineCap = "butt";

    if (z.amp > 0) {
      // Por donde va a pasar: recorrido completo, con un tope en cada punta.
      const reach = z.amp + z.half;
      ctx.globalAlpha = 0.5;
      this.arc(r, z.base - reach, z.base + reach, 2, IVORY_SHADE);
      for (const end of [z.base - reach, z.base + reach]) this.radial(end, r - 6, r + 6, 2.4, IVORY_SHADE);
      ctx.globalAlpha = 1;
      this.drawChevrons(c, half, r, mech.zoneVelocity(z, t) / (z.amp * Math.abs(z.rate)));
    }

    const frame = 3.2 / r;
    this.arc(r, c - half - frame, c + half + frame, w + 5, INK);
    this.arc(r, c - half - frame * 0.7, c + half + frame * 0.7, w + 2.6, BRASS);
    this.arc(r, c - half, c + half, w - 2, IVORY);
    this.arc(r + w / 2 - 2.2, c - half, c + half, 2.4, IVORY_SHADE);
    this.arc(r - w / 2 + 2.2, c - half, c + half, 2.4, "#fffaf0");

    if (z.perfectHalf > 0) {
      const p = z.perfectHalf * grow;
      this.arc(r, c - p, c + p, w - 2, RUBY);
      this.arc(r + w / 2 - 3.5, c - p, c + p, 5, RUBY_DARK);
      this.arc(r - w / 2 + 4, c - p, c + p, 4, RUBY_LIT);
      // Muesca: el centro se ubica tambien sin distinguir el color.
      const base = r + w / 2 + 12;
      const tip = r + w / 2 + 3;
      const da = 7 / base;
      ctx.fillStyle = RUBY;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(c) * tip, Math.sin(c) * tip);
      ctx.lineTo(Math.cos(c - da) * base, Math.sin(c - da) * base);
      ctx.lineTo(Math.cos(c + da) * base, Math.sin(c + da) * base);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  private radial(a: number, r0: number, r1: number, width: number, color: string): void {
    const { ctx } = this;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }

  /** Puntas de flecha delante de la ventana: hacia donde se esta moviendo. */
  private drawChevrons(c: number, half: number, r: number, v: number): void {
    const { ctx } = this;
    const sign = v >= 0 ? 1 : -1;
    ctx.globalAlpha = Math.min(1, Math.abs(v) * 1.3);
    ctx.strokeStyle = IVORY;
    ctx.lineWidth = 2.6;
    ctx.lineJoin = "round";
    for (let i = 0; i < 2; i++) {
      const a = c + sign * (half + (9 + i * 8) / r);
      const back = a - (sign * 6) / r;
      ctx.beginPath();
      ctx.moveTo(Math.cos(back) * (r - 7), Math.sin(back) * (r - 7));
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(back) * (r + 7), Math.sin(back) * (r + 7));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Tope de la retrograda: cunia de acero y, encima, la flecha de la vuelta. */
  private drawPin(pin: number, ring: RingIndex, dir: number): void {
    const { ctx } = this;
    const r = ringRadius(ring);
    const w = ringWidth(ring);
    ctx.save();
    ctx.rotate(pin);
    if (dir < 0) ctx.scale(1, -1);
    // Cara plana en y = 0 (de ahi viene la aguja), lomo hacia +y.
    ctx.beginPath();
    ctx.moveTo(r - w / 2 - 3, 2.5);
    ctx.lineTo(r + w / 2 + 8, 2.5);
    ctx.lineTo(r + w / 2 + 8, 12);
    ctx.lineTo(r, 19);
    ctx.lineTo(r - w / 2 - 3, 12);
    ctx.closePath();
    ctx.fillStyle = STEEL;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = STEEL_LIT;
    ctx.fillRect(r - w / 2 - 3, 2.5, w + 11, 3.4);
    ctx.fillStyle = STEEL_DARK;
    ctx.beginPath();
    ctx.arc(r, 11, 2.6, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Flecha de vuelta, del lado que no tapan ni los numerales ni el collar.
    const ra = ring === 0 ? r - w / 2 - 12 : r + w / 2 + 16;
    const a0 = pin - (dir * 4) / ra;
    const a1 = pin - (dir * 40) / ra;
    ctx.lineCap = "round";
    for (const [width, color] of [[7, INK], [3.4, IVORY]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(0, 0, ra, a0, a1, dir > 0);
      const b = a1 + (dir * 9) / ra;
      ctx.moveTo(Math.cos(b) * (ra - 7), Math.sin(b) * (ra - 7));
      ctx.lineTo(Math.cos(a1) * ra, Math.sin(a1) * ra);
      ctx.lineTo(Math.cos(b) * (ra + 7), Math.sin(b) * (ra + 7));
      ctx.stroke();
    }
    ctx.lineCap = "butt";
  }

  /** Lo que falto: tramo punteado entre la aguja y el borde de la ventana, y una cruz. */
  private drawMiss(m: TapResult): void {
    const { ctx } = this;
    const r = ringRadius(m.ring);
    const w = ringWidth(m.ring);
    let d = (m.zoneAngle - m.angle) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    const edge = m.angle + d - Math.sign(d) * m.zoneHalf;
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = IVORY;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, m.angle, edge, d < 0);
    ctx.stroke();
    ctx.setLineDash([]);
    const x = Math.cos(m.angle) * (r + w / 2 + 20);
    const y = Math.sin(m.angle) * (r + w / 2 + 20);
    ctx.lineCap = "round";
    for (const [width, color] of [[9, INK], [4.6, IVORY]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 8);
      ctx.lineTo(x + 8, y + 8);
      ctx.moveTo(x + 8, y - 8);
      ctx.lineTo(x - 8, y + 8);
      ctx.stroke();
    }
    ctx.lineCap = "butt";
  }

  private drawHands(scene: Scene): void {
    const { art } = this;
    const { mech, time } = scene;
    const outer = mech.handAngle(0, time);
    const inner = mech.handAngle(1, time);
    if (this.innerOpen > 0.02) this.hand(art.handInner, art.shadowInner, inner, (mech.active === 1 ? 1 : 0.4) * this.innerOpen);
    this.hand(art.handOuter, art.shadowOuter, outer, mech.active === 0 ? 1 : 0.4);
    const { ctx } = this;
    ctx.save();
    ctx.rotate(mech.active === 0 ? outer : inner);
    this.sprite(art.collar, art.collarSize);
    ctx.restore();
  }

  private hand(img: HTMLCanvasElement, shadow: HTMLCanvasElement, angle: number, alpha: number): void {
    const { ctx, art } = this;
    ctx.globalAlpha = alpha;
    ctx.save();
    ctx.translate(4, 7);
    ctx.rotate(angle);
    this.sprite(shadow, art.handSize);
    ctx.restore();
    ctx.save();
    ctx.rotate(angle);
    this.sprite(img, art.handSize);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  private drawPlate(scene: Scene): void {
    const { ctx } = this;
    if (scene.mech.streak >= STREAK_MAX && scene.showScore) this.arc(R_PLATE - 3, 0, TAU, 3, RUBY);
    if (!scene.showScore) return;
    const s = 1 + scene.pulse * 0.16;
    ctx.save();
    ctx.scale(s, s);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${scene.mech.score > 99 ? 76 : 92}px ${FONT}`;
    ctx.fillStyle = "rgba(0,2,8,0.6)";
    ctx.fillText(String(scene.mech.score), 2, 8);
    ctx.fillStyle = IVORY;
    ctx.fillText(String(scene.mech.score), 0, 5);
    ctx.restore();
  }

  // --- Subesferas ---

  private drawSubdials(scene: Scene): void {
    const { ctx, art } = this;
    for (let i = 0; i < SUB_ANGLES.length; i++) {
      const open = this.open[i];
      ctx.save();
      ctx.translate(Math.cos(SUB_ANGLES[i]) * R_SUB, Math.sin(SUB_ANGLES[i]) * R_SUB);
      if (open > 0.02) {
        if (i === 0) this.subRuby(scene.mech.streak);
        else if (i === 1) this.subBalance();
        else if (i === 2) this.subBells(scene.bell);
        else if (i === 3) this.subRetro();
        else this.subMoon(scene.mech.hits);
      }
      if (open < 0.985) {
        // La chapa se corre de costado y se esconde debajo de la esfera.
        ctx.beginPath();
        ctx.arc(0, 0, SUB_RADIUS - 3, 0, TAU);
        ctx.clip();
        ctx.translate(open * SUB_RADIUS * 2.1, 0);
        ctx.rotate(open * 1.6);
        this.sprite(art.cover, art.coverSize);
      }
      ctx.restore();
    }
  }

  private disc(x: number, y: number, r: number, color: string): void {
    const { ctx } = this;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  /** Tres rubies engarzados: uno por perfecto seguido. */
  private subRuby(streak: number): void {
    for (let i = 0; i < STREAK_MAX; i++) {
      const a = (i / STREAK_MAX) * TAU - Math.PI / 2;
      const x = Math.cos(a) * 12;
      const y = Math.sin(a) * 12;
      const lit = i < streak;
      this.disc(x, y, 8.4, BRASS_MID);
      this.disc(x, y, 6.6, lit ? RUBY : "#1a0a12");
      if (lit) this.disc(x - 1.8, y - 2, 2.2, RUBY_LIT);
    }
  }

  private subBalance(): void {
    const { ctx } = this;
    ctx.save();
    ctx.rotate(Math.sin(this.clock * 5) * 1.5);
    this.arc(19, 0, TAU, 3.4, BRASS);
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-19, 0);
    ctx.lineTo(19, 0);
    ctx.stroke();
    for (let i = 0; i < 6; i++) this.disc(Math.cos((i / 6) * TAU) * 21, Math.sin((i / 6) * TAU) * 21, 1.9, BRASS_LIT);
    ctx.restore();
    // Espiral del volante: respira con la oscilacion.
    const breathe = 1 + Math.sin(this.clock * 5) * 0.1;
    ctx.strokeStyle = STEEL;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * TAU * 3;
      const r = (2 + i * 0.25) * breathe;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.stroke();
    this.disc(0, 0, 2.6, RUBY);
  }

  private subBells(hit: number): void {
    const { ctx } = this;
    const ring = Math.sin(this.clock * 60) * hit * 1.4;
    for (const side of [-1, 1]) {
      const x = side * 10.5 + ring * side;
      this.disc(x, -4, 9.4, BRASS_DARK);
      this.disc(x, -4, 8.2, BRASS);
      this.disc(x - 2.6, -6.8, 3, BRASS_LIT);
      this.disc(x, -4, 1.5, INK);
    }
    ctx.save();
    ctx.translate(0, 18);
    ctx.rotate(hit > 0.05 ? Math.sin(hit * 12) * 0.5 : 0);
    ctx.strokeStyle = STEEL;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -17);
    ctx.stroke();
    this.disc(0, -17, 3.4, STEEL_LIT);
    ctx.restore();
  }

  /** Escala retrograda: la agujita avanza y al llegar al final vuelve de un salto. */
  private subRetro(): void {
    const { ctx } = this;
    const from = Math.PI * 1.15;
    const span = Math.PI * 0.7;
    ctx.save();
    ctx.translate(0, 11);
    this.arc(24, from, from + span, 2, BRASS);
    for (let i = 0; i <= 6; i++) this.radial(from + (span * i) / 6, 19, 24, 1.3, BRASS_LIT);
    const k = (this.clock * 0.45) % 1;
    const at = k < 0.86 ? k / 0.86 : 1 - (k - 0.86) / 0.14;
    this.radial(from + span * at, 0, 22, 2.2, STEEL_LIT);
    this.disc(0, 0, 3.2, BRASS);
    ctx.restore();
  }

  private subMoon(hits: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, SUB_RADIUS - 4, 0, TAU);
    ctx.clip();
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      this.disc(Math.cos(a) * (6 + i * 2.1), Math.sin(a) * (6 + i * 2.1), 1 + (i % 3) * 0.4, BRASS_LIT);
    }
    this.disc(0, 0, 14, "#e8dcb8");
    this.disc(-4, -3, 2.8, "#cdbb8c");
    this.disc(4, 5, 2, "#cdbb8c");
    this.disc(5, -5, 1.5, "#cdbb8c");
    // La fase crece con los aciertos.
    const phase = ((hits - 48) % 30) / 30;
    this.disc(6 + Math.max(0, phase) * 30, 0, 14.5, "#0b1735");
    ctx.restore();
  }
}

/** Punto de la pantalla (en unidades de esfera) donde la aguja cruza el carril. */
export function onRing(ring: RingIndex, angle: number, offset = 0): { x: number; y: number; r: number } {
  const r = ringRadius(ring) + offset;
  return { x: Math.cos(angle) * r, y: Math.sin(angle) * r, r };
}
