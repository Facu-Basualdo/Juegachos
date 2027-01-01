import { BIRD_RADIUS, MAX_FALL_TILT_SPEED, TILT_DOWN, TILT_UP } from "../constants";
import { css, hex, shade } from "./color";
import { litFront, type Light } from "./light";

export type Mood = "vuela" | "sube" | "cae" | "golpe";

const INK = "#2b1d2b";
const TAU = Math.PI * 2;

/** El benteveo: antifaz, panza amarilla, bufanda de viaje. Mira hacia la derecha. */
export class BirdView {
  /** Segundos desde el ultimo aleteo. */
  private sinceFlap = 9;
  private clock = 0;
  private blink = 2;
  private tilt = 0;
  private crest = 0;
  private trail = 0;
  /** Aleteo suave de la pantalla de inicio y la cuenta. */
  hovering = true;

  flap(): void {
    this.sinceFlap = 0;
  }

  reset(): void {
    this.sinceFlap = 9;
    this.tilt = 0;
    this.crest = 0;
  }

  update(dt: number, v: number, mood: Mood): void {
    this.clock += dt;
    this.sinceFlap += dt;
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 1.6 + (this.clock % 1.7);
    if (this.hovering && this.sinceFlap > 0.52) this.sinceFlap = 0;
    const t = Math.max(-1, Math.min(1, v / MAX_FALL_TILT_SPEED));
    const goal = this.hovering ? 0 : t < 0 ? TILT_UP * -t : TILT_DOWN * t * t;
    this.tilt += (goal - this.tilt) * (1 - Math.exp(-16 * dt));
    this.crest += ((mood === "cae" || mood === "golpe" ? 1 : 0) - this.crest) * (1 - Math.exp(-12 * dt));
    this.trail += (Math.max(-1, Math.min(1, -v / 600)) - this.trail) * (1 - Math.exp(-7 * dt));
  }

  /** `spin` se suma a la inclinacion (la vuelta en el aire despues del choque). */
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, mood: Mood, light: Light, spin: number): void {
    const r = BIRD_RADIUS;
    const yellow = litFront(light, "#f9c81e", 0.12);
    const brown = litFront(light, "#8c5731", 0.12);
    const red = litFront(light, "#dd3b33", 0.12);
    const white = css(litFront(light, "#fff6e0", 0.2));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.tilt + spin);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    this.drawHalo(ctx, r);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;

    // Cola: tres plumas que se abren al caer.
    const fan = 0.1 + this.crest * 0.16;
    for (let k = -1; k <= 1; k++) {
      ctx.save();
      ctx.translate(-r * 0.85, r * 0.02);
      ctx.rotate(k * fan - this.trail * 0.2);
      ctx.beginPath();
      ctx.moveTo(0, -3.4);
      ctx.lineTo(-r * 1.02, -4.2);
      ctx.quadraticCurveTo(-r * 1.2, 0, -r * 1.02, 3.6);
      ctx.lineTo(0, 3.6);
      ctx.fillStyle = css(shade(brown, k * 0.14));
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Bufanda al viento, por detras del cuerpo.
    for (let k = 0; k < 2; k++) {
      const wave = Math.sin(this.clock * 11 + k * 1.6) * 3;
      const lift = -this.trail * 10 + k * 5;
      ctx.beginPath();
      ctx.moveTo(-1, 1 + k * 2);
      ctx.quadraticCurveTo(-r * 0.9, -4 + lift * 0.4 + wave, -r * (1.75 - k * 0.3), lift - wave * 0.8);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8.4;
      ctx.stroke();
      ctx.strokeStyle = css(shade(red, k ? 0 : -0.24));
      ctx.lineWidth = 4.6;
      ctx.stroke();
    }

    // Cuerpo: lomo pardo arriba, panza amarilla abajo.
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-1, 0, r * 1.14, r, 0.04, 0, TAU);
    ctx.fillStyle = css(yellow);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.ellipse(-6, -r * 1.06, r * 1.25, r * 0.84, 0.1, 0, TAU);
    ctx.fillStyle = css(brown);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = css(shade(yellow, 0.5));
    ctx.beginPath();
    ctx.moveTo(-2, r * 0.48);
    ctx.quadraticCurveTo(r * 0.4, r * 0.66, r * 0.8, r * 0.3);
    ctx.stroke();
    ctx.strokeStyle = css(shade(yellow, -0.2));
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, r * 0.56);
    ctx.quadraticCurveTo(-r * 0.3, r * 0.96, r * 0.4, r * 0.9);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-1, 0, r * 1.14, r, 0.04, 0, TAU);
    ctx.stroke();

    this.drawHead(ctx, r, mood, white, css(yellow));

    // Nudo de la bufanda.
    ctx.beginPath();
    ctx.moveTo(-r * 0.12, -r * 0.1);
    ctx.quadraticCurveTo(r * 0.3, r * 0.58, r * 0.98, r * 0.42);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7.4;
    ctx.stroke();
    ctx.strokeStyle = css(red);
    ctx.lineWidth = 4;
    ctx.stroke();

    this.drawWing(ctx, r, css(brown), css(shade(brown, 0.34)), css(litFront(light, "#d98a4a", 0.12)));
    ctx.restore();
  }

  /** Papel sin pintar alrededor: lo despega de cualquier fondo, tambien de noche. */
  private drawHalo(ctx: CanvasRenderingContext2D, r: number): void {
    ctx.strokeStyle = "rgba(255,246,222,0.92)";
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.ellipse(-1, 0, r * 1.14 + 4, r + 4, 0.04, 0, TAU);
    ctx.arc(r * 0.5, -r * 0.36, r * 0.68 + 4, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, 0);
    ctx.rotate(-this.trail * 0.2);
    ctx.lineTo(-r * 1.7, 0);
    ctx.rotate(this.trail * 0.2);
    ctx.stroke();
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(r, -r * 0.3);
    ctx.lineTo(r * 1.88, -r * 0.24);
    ctx.stroke();
  }

  private drawHead(ctx: CanvasRenderingContext2D, r: number, mood: Mood, white: string, yellow: string): void {
    ctx.save();
    ctx.translate(r * 0.5, -r * 0.36);
    // Cresta: se para del susto.
    for (let k = 0; k < 3; k++) {
      ctx.save();
      ctx.rotate(-0.75 - k * 0.34 + this.crest * 0.3);
      ctx.beginPath();
      const len = r * (0.72 + this.crest * 0.42);
      ctx.moveTo(-3, -2);
      ctx.quadraticCurveTo(-1, -len * 0.9, 2, -len);
      ctx.quadraticCurveTo(4, -len * 0.5, 4, -2);
      ctx.fillStyle = k === 1 ? yellow : INK;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // Cabeza blanca con corona y antifaz negros.
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, 0, TAU);
    ctx.fillStyle = white;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(-2, -r * 0.66, r * 0.86, r * 0.34, 0.06, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-1, r * 0.1, r * 0.9, r * 0.28, 0.06, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, 0, TAU);
    ctx.lineWidth = 2.2;
    ctx.stroke();

    this.drawBeak(ctx, r, mood);
    this.drawEye(ctx, r, mood, white);
    ctx.restore();
  }

  private drawBeak(ctx: CanvasRenderingContext2D, r: number, mood: Mood): void {
    const open = mood === "cae" ? 0.34 : mood === "golpe" ? 0.5 : mood === "sube" ? 0.05 : 0.1;
    ctx.save();
    ctx.translate(r * 0.56, r * 0.04);
    ctx.fillStyle = "#f08a24";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.lineTo(r * 0.66, r * open);
    ctx.lineTo(0, r * (0.3 + open * 0.4));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffab3d";
    ctx.beginPath();
    ctx.moveTo(-2, -r * 0.26);
    ctx.quadraticCurveTo(r * 0.5, -r * 0.24, r * 0.92, r * (0.08 - open * 0.3));
    ctx.quadraticCurveTo(r * 0.4, r * 0.16, -1, r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawEye(ctx: CanvasRenderingContext2D, r: number, mood: Mood, white: string): void {
    const ex = r * 0.14;
    const ey = -r * 0.05;
    if (mood === "golpe") {
      ctx.strokeStyle = white;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex - 4, ey - 4);
      ctx.lineTo(ex + 4, ey + 4);
      ctx.moveTo(ex + 4, ey - 4);
      ctx.lineTo(ex - 4, ey + 4);
      ctx.stroke();
      ctx.strokeStyle = INK;
      return;
    }
    const wide = mood === "cae" ? 1.24 : 1;
    const lid = this.blink < 0 ? 0.14 : mood === "sube" ? 0.8 : 1;
    const er = r * 0.37 * wide;
    ctx.beginPath();
    ctx.ellipse(ex, ey, er, er * lid, 0, 0, TAU);
    ctx.fillStyle = "#fffdf4";
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (lid < 0.3) return;
    ctx.beginPath();
    ctx.arc(ex + er * 0.32, ey + (mood === "cae" ? er * 0.34 : 0), er * (mood === "cae" ? 0.36 : 0.52), 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + er * 0.48, ey - er * 0.2, er * 0.17, 0, TAU);
    ctx.fillStyle = "#fffdf4";
    ctx.fill();
  }

  private drawWing(ctx: CanvasRenderingContext2D, r: number, fill: string, edge: string, rufous: string): void {
    // Un golpe seco hacia abajo y una vuelta mas lenta.
    const t = this.sinceFlap;
    const down = Math.min(1, t / 0.07);
    const back = Math.min(1, Math.max(0, (t - 0.09) / 0.2));
    const angle = -0.95 + 1.85 * down - 1.15 * (1 - Math.pow(1 - back, 2)) + this.crest * -0.5;
    ctx.save();
    ctx.translate(-r * 0.3, -r * 0.24);
    ctx.rotate(angle);
    ctx.scale(0.82, 0.82);
    ctx.beginPath();
    ctx.moveTo(r * 0.3, -2);
    ctx.quadraticCurveTo(-r * 0.3, -r * 0.5, -r * 1.16, -r * 0.1);
    ctx.quadraticCurveTo(-r * 1.02, r * 0.06, -r * 1.02, r * 0.14);
    ctx.quadraticCurveTo(-r * 0.84, r * 0.22, -r * 0.78, r * 0.32);
    ctx.quadraticCurveTo(-r * 0.56, r * 0.36, -r * 0.48, r * 0.46);
    ctx.quadraticCurveTo(r * 0.16, r * 0.5, r * 0.34, 1);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = rufous;
    ctx.beginPath();
    ctx.moveTo(-r * 0.84, 1);
    ctx.lineTo(-r * 0.26, r * 0.14);
    ctx.moveTo(-r * 0.62, r * 0.22);
    ctx.lineTo(-r * 0.14, r * 0.26);
    ctx.stroke();
    ctx.strokeStyle = edge;
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -r * 0.16);
    ctx.quadraticCurveTo(-r * 0.3, -r * 0.26, r * 0.04, -r * 0.06);
    ctx.stroke();
    ctx.restore();
  }
}

/** Colores de las plumas que suelta. */
export const FEATHERS = [hex("#f9c81e"), hex("#8c5731"), hex("#fff6e0"), hex("#2b1d2b")];
