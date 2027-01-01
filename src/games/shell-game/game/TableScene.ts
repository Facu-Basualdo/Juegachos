import { bakeCoin, bakeCup, bakeShadow, type CupSprite } from "./cupArt";
import { paintBackdrop, paintDealer, paintGarland, paintLamp, type Bulb } from "./backdrop";
import { computeView, project, type Point, type View } from "./projection";
import { rowLayout, slotX, type RowLayout } from "./rowLayout";
import { paintTable } from "./tableArt";

const TAU = Math.PI * 2;

export type CupMark = "none" | "selected" | "correct" | "wrong";

/** Un vaso sobre la mesa. El juego toca `currentSlot`, `lifted` y `mark`; el resto es de la escena. */
export interface Cup {
  id: number;
  currentSlot: number;
  lifted: boolean;
  mark: CupMark;
  x: number;
  z: number;
  /** 0 apoyado, 1 arriba. */
  rise: number;
  /** Entrada desde arriba de un vaso nuevo: 1 -> 0. */
  drop: number;
  fromX: number;
}

interface Swap {
  cup: Cup;
  from: number;
  to: number;
  lane: number;
  start: number;
  duration: number;
  /** Cantidad de vasos con que arranco: si la mesa cambio, se descarta. */
  active: boolean;
}

/** Donde queda un vaso en la pantalla (px CSS), para colgarle cosas del DOM. */
export interface CupAnchor {
  slot: number;
  x: number;
  y: number;
  width: number;
}

const LIFT_S = 0.34;
const SETTLE_S = 0.34;
/** Altura del vaso levantado, en alturas de vaso. */
const LIFT = 0.92;
const TILT = 0.16;
const TOUCH_PAD = 8;
const COLORS = { selected: "#fff0cf", correct: "#63e08a", wrong: "#ff6a55" } as const;

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Curva (0.4, 0, 0.2, 1) de CSS: la misma con la que se movian los vasos desde siempre. */
function swapEase(x: number): number {
  let t = x;
  for (let i = 0; i < 5; i++) {
    const u = 1 - t;
    const fx = 3 * u * u * t * 0.4 + 3 * u * t * t * 0.2 + t * t * t - x;
    const d = 3 * u * u * 0.4 + 6 * u * t * (0.2 - 0.4) + 3 * t * t * (1 - 0.2);
    if (Math.abs(d) < 1e-4) break;
    t = Math.min(1, Math.max(0, t - fx / d));
  }
  return 3 * (1 - t) * t * t + t * t * t;
}

/**
 * Escena del puesto en un canvas a pantalla completa. Fondo y mesa se hornean una vez
 * por tamanio; por cuadro se dibujan sombras, moneda, vasos, lampara y guirnalda.
 */
export class TableScene {
  readonly canvas = document.createElement("canvas");
  private readonly ctx = this.canvas.getContext("2d", { alpha: false })!;
  private readonly still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private readonly p: Point = { x: 0, y: 0, k: 0 };
  private view!: View;
  private row!: RowLayout;
  private base = document.createElement("canvas");
  private lamp = document.createElement("canvas");
  private lampSize = 0;
  private lampX = 0;
  private bulbs: Bulb[] = [];
  private bulbSprite = document.createElement("canvas");
  private cupSprite!: CupSprite;
  private coinSprite!: CupSprite;
  private readonly shadow = bakeShadow();
  private cups: Cup[] = [];
  /** Los mismos vasos, de atras para adelante. */
  private order: Cup[] = [];
  private readonly swaps: Swap[] = [];
  private coinSlot: number | null = null;
  private coinSince = 0;
  private hover: Cup | null = null;
  private selectable = false;
  private clock = 0;
  private count = 3;
  onLayout: (() => void) | null = null;

  constructor(container: HTMLElement) {
    this.canvas.className = "scene";
    container.append(this.canvas);
    this.resize();
    window.addEventListener("resize", this.resize);
    this.canvas.addEventListener("pointermove", (e) => {
      this.hover = e.pointerType === "mouse" && this.selectable ? this.cupAt(e.clientX, e.clientY) : null;
      this.canvas.style.cursor = this.hover ? "pointer" : "";
    });
  }

  /** Arma la fila. Los vasos que ya estaban se acomodan; los nuevos bajan desde arriba. */
  setBoard(count: number): Cup[] {
    const previous = this.cups;
    this.swaps.length = 0;
    this.count = count;
    this.bakePieces();
    this.cups = [];
    for (let i = 0; i < count; i++) {
      const old = previous.find((c) => c.currentSlot === i);
      const x = slotX(this.row, i);
      this.cups.push({
        id: i, currentSlot: i, lifted: false, mark: "none", x: old ? old.x : x, fromX: old ? old.x : x,
        z: 0, rise: old ? old.rise : 0, drop: 1,
      });
      if (!old) this.cups[i].fromX = NaN;
    }
    this.order = [...this.cups];
    this.setSelectable(false);
    return this.cups;
  }

  setSelectable(on: boolean): void {
    this.selectable = on;
    if (!on) {
      this.hover = null;
      this.canvas.style.cursor = "";
    }
  }

  placeCoin(slot: number): void {
    if (this.coinSlot === null) this.coinSince = this.clock;
    this.coinSlot = slot;
  }

  hideCoin(): void {
    this.coinSlot = null;
  }

  /** Cruza dos vasos en `duration` ms: el que va a la derecha pasa por adelante. */
  swap(a: Cup, b: Cup, slotA: number, slotB: number, duration: number): void {
    const now = performance.now();
    const lane = Math.abs(slotA - slotB) > 1 ? this.row.laneFar : this.row.laneNear;
    const aFront = slotA < slotB ? 1 : -1;
    this.finishSwaps(a, b);
    this.swaps.push(
      { cup: a, from: slotX(this.row, slotA), to: slotX(this.row, slotB), lane: lane * aFront, start: now, duration, active: true },
      { cup: b, from: slotX(this.row, slotB), to: slotX(this.row, slotA), lane: -lane * aFront, start: now, duration, active: true },
    );
  }

  /** Vaso bajo un punto de la pantalla. Sale de la misma proyeccion con la que se dibuja. */
  cupAt(clientX: number, clientY: number): Cup | null {
    const { view, cupSprite: s } = this;
    let hit: Cup | null = null;
    let best = Infinity;
    for (const c of this.cups) {
      const p = project(view, c.x, 0, c.z, this.p);
      const dx = Math.abs(clientX - p.x);
      const top = p.y - s.anchorY * p.k;
      const bottom = p.y + (s.height - s.anchorY) * p.k;
      if (dx > (s.width / 2) * p.k + TOUCH_PAD || clientY < top - TOUCH_PAD || clientY > bottom + TOUCH_PAD) continue;
      if (dx < best) {
        best = dx;
        hit = c;
      }
    }
    return hit;
  }

  anchors(): CupAnchor[] {
    return this.cups.map((c) => {
      const p = project(this.view, slotX(this.row, c.currentSlot), 0, 0, this.p);
      return { slot: c.currentSlot, x: p.x, y: p.y + this.row.radius * this.view.sin * p.k, width: this.row.spacing * p.k };
    });
  }

  private finishSwaps(...cups: Cup[]): void {
    for (let i = this.swaps.length - 1; i >= 0; i--) {
      const s = this.swaps[i];
      if (!cups.includes(s.cup)) continue;
      s.cup.x = s.to;
      s.cup.z = 0;
      this.swaps.splice(i, 1);
    }
  }

  update(dt: number, now: number): void {
    this.clock += dt;
    for (let i = this.swaps.length - 1; i >= 0; i--) {
      const s = this.swaps[i];
      const t = Math.min(1, Math.max(0, (now - s.start) / s.duration));
      const e = swapEase(t);
      s.cup.x = s.from + (s.to - s.from) * e;
      s.cup.z = s.lane * Math.sin(e * Math.PI);
      if (t >= 1) {
        s.cup.z = 0;
        this.swaps.splice(i, 1);
      }
    }
    for (const c of this.cups) {
      if (c.drop > 0) {
        c.drop = Math.max(0, c.drop - dt / SETTLE_S);
        if (!Number.isNaN(c.fromX) && !this.swaps.length) {
          const to = slotX(this.row, c.currentSlot);
          c.x = to + (c.fromX - to) * smooth(c.drop);
        }
      }
      const step = dt / LIFT_S;
      c.rise = c.lifted ? Math.min(1, c.rise + step) : Math.max(0, c.rise - step);
    }
  }

  draw(): void {
    const { ctx, view } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.base, 0, 0);
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);

    for (const c of this.cups) this.drawShadow(c);
    for (const c of this.cups) if (c.mark !== "none") this.drawRing(c);
    if (this.coinSlot !== null) this.drawCoin(this.coinSlot);

    // Insercion: son cinco vasos casi siempre en orden.
    for (let i = 1; i < this.order.length; i++) {
      const c = this.order[i];
      let j = i - 1;
      while (j >= 0 && this.order[j].z > c.z) {
        this.order[j + 1] = this.order[j];
        j--;
      }
      this.order[j + 1] = c;
    }
    for (const c of this.order) this.drawCup(c);
    this.drawLights();
    for (const c of this.cups) if (c.mark === "correct" || c.mark === "wrong") this.drawBadge(c);
    if (this.hover && this.selectable) this.drawPointer(this.hover);
  }

  private lift(c: Cup): number {
    const enter = Number.isNaN(c.fromX) ? c.drop * c.drop * 1.5 : 0;
    return (smooth(c.rise) * LIFT + enter) * this.row.height;
  }

  /** Al levantarse se vuelca hacia el medio: en el celu los de las puntas no se salen. */
  private tilt(c: Cup): number {
    return (c.x < -0.1 ? 1 : -1) * TILT * smooth(c.rise);
  }

  private drawShadow(c: Cup): void {
    const { ctx, view, row } = this;
    const up = this.lift(c) / row.height;
    const p = project(view, c.x * (1 + up * 0.04), 0, c.z + row.radius * 0.16, this.p);
    const fade = Number.isNaN(c.fromX) ? 1 - c.drop : 1;
    // Apoyado: negra y pegada al borde. Arriba: mas grande y mas clara.
    const r = row.radius * (1.3 + up * 0.25) * p.k;
    ctx.globalAlpha = (0.95 - Math.min(up, 1) * 0.62) * fade;
    ctx.drawImage(this.shadow, p.x - r, p.y - r * view.sin, r * 2, r * 2 * view.sin);
    ctx.globalAlpha = 1;
  }

  private drawCup(c: Cup): void {
    const { ctx, view, cupSprite: s } = this;
    const p = project(view, c.x, this.lift(c), c.z, this.p);
    const fade = Number.isNaN(c.fromX) ? 1 - c.drop * c.drop : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(p.x, p.y);
    if (c.rise > 0) ctx.rotate(this.tilt(c));
    ctx.drawImage(s.canvas, (-s.width / 2) * p.k, -s.anchorY * p.k, s.width * p.k, s.height * p.k);
    ctx.restore();
  }

  private drawCoin(slot: number): void {
    const { ctx, view, coinSprite: s } = this;
    const p = project(view, slotX(this.row, slot), 0, 0, this.p);
    ctx.drawImage(s.canvas, p.x - (s.width / 2) * p.k, p.y - s.anchorY * p.k, s.width * p.k, s.height * p.k);
    const cup = this.cups.find((c) => c.currentSlot === slot);
    const shown = cup ? smooth(cup.rise) : 0;
    if (shown < 0.5) return;
    // Destello: una estrella de cuatro puntas que late y un brillo que cruza.
    const age = this.clock - this.coinSince;
    const beat = this.still ? 0.8 : 0.62 + 0.38 * Math.sin(age * 6);
    const size = this.row.radius * 0.8 * p.k * beat * shown;
    ctx.save();
    ctx.translate(p.x - s.width * 0.22 * p.k, p.y - s.height * 0.26 * p.k);
    ctx.rotate(this.still ? 0 : age * 0.5);
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const k = i % 2 ? size * 0.13 : size;
      ctx.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawRing(c: Cup): void {
    const { ctx, view, row } = this;
    const p = project(view, c.x, 0, c.z, this.p);
    const r = row.radius * 1.15 * p.k;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * view.sin, 0, 0, TAU);
    ctx.strokeStyle = "rgba(4,16,12,0.7)";
    ctx.lineWidth = Math.max(5, p.k * 0.17);
    ctx.stroke();
    ctx.strokeStyle = COLORS[c.mark as keyof typeof COLORS];
    ctx.lineWidth = Math.max(3, p.k * 0.1);
    ctx.stroke();
  }

  /** Tilde o cruz arriba del vaso: el resultado no depende del color. */
  private drawBadge(c: Cup): void {
    const { ctx, view, row, cupSprite } = this;
    const p = project(view, c.x, this.lift(c), c.z, this.p);
    const r = Math.max(15, Math.min(26, p.k * 0.42)) * smooth(c.rise);
    if (r < 1) return;
    const x = p.x + Math.sin(this.tilt(c)) * row.height * p.k * 0.8;
    const y = p.y - cupSprite.anchorY * p.k - r * 1.15;
    ctx.fillStyle = COLORS[c.mark as keyof typeof COLORS];
    ctx.strokeStyle = "#12100f";
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = r * 0.26;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    if (c.mark === "correct") {
      ctx.moveTo(x - r * 0.45, y + r * 0.02);
      ctx.lineTo(x - r * 0.1, y + r * 0.38);
      ctx.lineTo(x + r * 0.48, y - r * 0.36);
    } else {
      ctx.moveTo(x - r * 0.36, y - r * 0.36);
      ctx.lineTo(x + r * 0.36, y + r * 0.36);
      ctx.moveTo(x + r * 0.36, y - r * 0.36);
      ctx.lineTo(x - r * 0.36, y + r * 0.36);
    }
    ctx.stroke();
  }

  private drawPointer(c: Cup): void {
    const { ctx, view, cupSprite } = this;
    const p = project(view, c.x, 0, c.z, this.p);
    const s = p.k * 0.28;
    const y = p.y - cupSprite.anchorY * p.k - s * (1.1 + (this.still ? 0 : Math.sin(this.clock * 7) * 0.2));
    ctx.fillStyle = COLORS.selected;
    ctx.strokeStyle = "#12100f";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, y + s);
    ctx.lineTo(p.x - s, y - s * 0.5);
    ctx.lineTo(p.x + s, y - s * 0.5);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }

  private drawLights(): void {
    const { ctx } = this;
    for (const b of this.bulbs) {
      const a = this.still ? 0.9 : 0.82 + 0.18 * Math.sin(this.clock * 1.6 + b.phase);
      ctx.globalAlpha = a;
      const r = b.r * 4.4;
      ctx.drawImage(this.bulbSprite, b.x - r, b.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    const w = this.lamp.width / this.view.dpr;
    const h = this.lamp.height / this.view.dpr;
    ctx.save();
    ctx.translate(this.lampX, -6);
    if (!this.still) ctx.rotate(Math.sin(this.clock * 0.9) * 0.018);
    ctx.drawImage(this.lamp, -w / 2, 0, w, h);
    ctx.restore();
  }

  private bakePieces(): void {
    this.row = rowLayout(this.view, this.count);
    this.cupSprite = bakeCup(this.view, this.row);
    this.coinSprite = bakeCoin(this.view, this.row);
  }

  private resize = (): void => {
    const v = (this.view = computeView(window.innerWidth, window.innerHeight));
    for (const c of [this.canvas, this.base]) {
      c.width = Math.round(v.width * v.dpr);
      c.height = Math.round(v.height * v.dpr);
    }
    this.canvas.style.width = `${v.width}px`;
    this.canvas.style.height = `${v.height}px`;
    const base = this.base.getContext("2d")!;
    base.scale(v.dpr, v.dpr);
    paintBackdrop(base, v);
    this.bulbs = paintGarland(base, v);
    paintDealer(base, v);
    paintTable(base, v);

    this.lampSize = Math.min(v.width * 0.13, v.height * 0.085);
    this.lampX = v.portrait ? v.width * 0.27 : v.width * 0.33;
    const drop = v.height * (v.portrait ? 0.15 : 0.06);
    this.lamp.width = Math.ceil(this.lampSize * 6 * v.dpr);
    this.lamp.height = Math.ceil((drop + this.lampSize * 3.7) * v.dpr);
    const lamp = this.lamp.getContext("2d")!;
    lamp.scale(v.dpr, v.dpr);
    lamp.translate(this.lampSize * 3, 0);
    paintLamp(lamp, drop, this.lampSize);

    this.bulbSprite.width = this.bulbSprite.height = 96;
    const b = this.bulbSprite.getContext("2d")!;
    const g = b.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, "#fffbe8");
    g.addColorStop(0.16, "#ffe3a0");
    g.addColorStop(0.24, "rgba(255,186,92,0.5)");
    g.addColorStop(1, "rgba(255,160,70,0)");
    b.fillStyle = g;
    b.fillRect(0, 0, 96, 96);

    // Los vasos se reubican en la fila nueva; un cruce a medias termina en el acto.
    for (const s of this.swaps) s.cup.z = 0;
    this.swaps.length = 0;
    this.bakePieces();
    for (const c of this.cups) {
      c.x = slotX(this.row, c.currentSlot);
      if (!Number.isNaN(c.fromX)) c.fromX = c.x;
      c.z = 0;
    }
    this.onLayout?.();
  };

  dispose(): void {
    window.removeEventListener("resize", this.resize);
    this.canvas.remove();
  }
}
