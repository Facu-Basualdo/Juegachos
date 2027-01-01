import { POWER_KINDS, POWER_LABEL, POWER_TIME, SHIP_SIZE } from "../constants";
import type { World } from "../sim/World";
import type { BeamRenderer, Rgb } from "./BeamRenderer";
import { GIFT, MATTER, SHIP, THREAT } from "./palette";
import { CAPSULE_HULL, POWER_GLYPH, SHIP_HULL } from "./shapes";
import { drawText, textWidth } from "./VectorFont";

interface Banner {
  title: string;
  sub: string;
  age: number;
  life: number;
  color: Rgb;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  age: number;
  color: Rgb;
}

/** El HUD, escrito por el mismo haz adentro del tubo. Se mide en pixeles de CSS (`px`). */
export class TubeHud {
  private readonly beam: BeamRenderer;
  private banner: Banner | null = null;
  private popups: Popup[] = [];
  private shownScore = 0;
  private bump = 0;
  px = 1;
  /** Margen de arriba en pixeles (baja cuando la sala pone su tira). */
  top = 22;
  /** Donde arranca la columna izquierda: abajo del boton de menu. */
  leftTop = 62;
  /** Aire extra abajo, para los botones que flotan en el celu acostado. */
  bottom = 26;
  narrow = false;

  constructor(beam: BeamRenderer) {
    this.beam = beam;
  }

  reset(): void {
    this.banner = null;
    this.popups = [];
    this.shownScore = 0;
  }

  announce(title: string, sub: string, color: "ship" | "threat" | "gift" = "ship", life = 2.6): void {
    this.banner = { title, sub, age: 0, life, color: color === "threat" ? THREAT : color === "gift" ? GIFT : SHIP };
  }

  popup(x: number, y: number, text: string, kind: "matter" | "threat" | "gift" = "matter"): void {
    if (this.popups.length > 14) this.popups.shift();
    this.popups.push({ x, y, text, age: 0, color: kind === "matter" ? MATTER : kind === "threat" ? THREAT : GIFT });
  }

  update(dt: number, score: number): void {
    if (score !== this.shownScore) {
      // Sin numeros corriendo: con la persistencia del tubo se pisarian unos a otros.
      this.shownScore = score;
      this.bump = 1;
    }
    this.bump *= Math.exp(-7 * dt);
    if (this.banner && (this.banner.age += dt) > this.banner.life) this.banner = null;
    for (const p of this.popups) p.age += dt;
    if (this.popups.some((p) => p.age > 0.9)) this.popups = this.popups.filter((p) => p.age <= 0.9);
  }

  draw(world: World, best: number): void {
    const { beam, px } = this;
    const right = world.w - (this.narrow ? 18 : 30) * px;
    const left = (this.narrow ? 18 : 30) * px;
    const big = (this.narrow ? 23 : 30) * px;
    const small = (this.narrow ? 8.5 : 11) * px;
    beam.setWidth(px * (this.narrow ? 1.15 : 1.3));
    drawText(beam, String(this.shownScore), right, this.top * px, big, SHIP, 1.15 + this.bump * 0.6, 1);
    beam.setWidth(px * 0.95);
    let y = this.top * px + big + 12 * px;
    if (best > 0) {
      drawText(beam, `RÉCORD ${Math.max(best, this.shownScore)}`, right, y, small, SHIP, 0.6, 1);
      y += small + 14 * px;
    }
    const size = (this.narrow ? 7 : 8.5) * px;
    for (let i = 0; i < world.lives; i++) {
      beam.shape(SHIP_HULL, right - size * 0.8 - i * size * 2.5, y + size * 0.6, -Math.PI / 2, size, SHIP, 1);
    }

    if (world.wave > 0) {
      const name = `OLEADA ${world.wave}`;
      drawText(beam, name, left, this.leftTop * px, small * 1.1, SHIP, 0.8);
      drawText(beam, world.waveName, left, this.leftTop * px + small * 2.3, small * 0.9, MATTER, 0.55);
    }
    this.drawPowers(world);

    for (const p of this.popups) {
      const k = p.age / 0.9;
      drawText(beam, p.text, p.x, p.y - (26 + k * 26) * px, 11 * px, p.color, 1.1 * (1 - k * k), 0.5);
    }
    if (this.banner) this.drawBanner(world, this.banner);
    beam.setWidth(px * 1.3);
  }

  private drawPowers(world: World): void {
    const { beam } = this;
    const px = this.px * (this.narrow ? 1 : 1.35);
    let count = 0;
    for (const k of POWER_KINDS) if (world.power[k] > 0) count++;
    if (count === 0) return;
    const wide = 112 * px;
    let x = world.w / 2 - ((count - 1) * wide) / 2 - 38 * px;
    const y = world.h - this.bottom * this.px;
    for (const k of POWER_KINDS) {
      const left = world.power[k];
      if (left <= 0) continue;
      const blink = left < 2 && Math.floor(left * 7) % 2 === 0 ? 0.35 : 1;
      beam.shape(CAPSULE_HULL, x, y, 0, 13 * px, GIFT, 0.8 * blink);
      beam.shape(POWER_GLYPH[k], x, y, 0, 11 * px, GIFT, 1.2 * blink);
      const cells = 10;
      const on = Math.ceil((left / POWER_TIME[k]) * cells);
      for (let i = 0; i < cells; i++) {
        const bx = x + (21 + i * 6) * px;
        beam.stroke(bx, y - 1 * px, bx, y + 8 * px, GIFT, i < on ? 1 * blink : 0.14);
      }
      drawText(beam, POWER_LABEL[k] === "CÁMARA LENTA" ? "LENTO" : POWER_LABEL[k], x + 20 * px, y - 12 * px, 6.5 * px, GIFT, 0.75 * blink);
      x += wide;
    }
  }

  private drawBanner(world: World, b: Banner): void {
    const { beam, px } = this;
    const out = Math.min(1, (b.life - b.age) / 0.35);
    const reveal = Math.min(1, b.age / 0.35);
    let size = (this.narrow ? 22 : 34) * px;
    const room = world.w - 44 * px;
    const wide = textWidth(b.title, size);
    if (wide > room) size *= room / wide;
    const y = world.h * 0.2;
    beam.setWidth(px * 1.5);
    drawText(beam, b.title, world.w / 2, y, size, b.color, (this.narrow ? 0.9 : 1.1) * out, 0.5, reveal);
    beam.setWidth(px * 1);
    if (b.sub) {
      let sub = (this.narrow ? 8.5 : 10.5) * px;
      const subWide = textWidth(b.sub, sub);
      if (subWide > room) sub *= room / subWide;
      drawText(beam, b.sub, world.w / 2, y + size + 16 * px, sub, b.color, 0.75 * out, 0.5, Math.min(1, Math.max(0, b.age - 0.2) / 0.4));
    }
    // Linea que barre debajo, como si el haz volviera a su lugar.
    const half = Math.min(1, b.age / 0.5) * SHIP_SIZE * 7;
    const ly = y - 14 * px;
    beam.stroke(world.w / 2 - half, ly, world.w / 2 + half, ly, b.color, 0.3 * out);
  }
}
