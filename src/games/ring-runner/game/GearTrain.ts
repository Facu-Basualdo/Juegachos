import { R_WHEEL, TAU } from "./constants";
import type { Layout } from "./Layout";
import { BRASS, BRASS_DARK, BRASS_LIT, BRASS_MID, INK, RUBY, RUBY_DARK, STEEL, STEEL_LIT } from "./palette";

/**
 * Tren de engranajes que llena el fondo. Engrana de verdad: todas las ruedas
 * comparten modulo, la distancia entre ejes es la suma de radios y el angulo de
 * cada una se deriva del de la que la mueve, con el desfase de medio diente.
 */
interface GearSpec {
  teeth: number;
  /** 0 = atras (mas oscura), 1 = adelante. */
  layer: 0 | 1;
  /** Engrana con esta rueda... */
  mesh?: number;
  /** ...hacia este angulo (grados, desde el eje de la otra). */
  at?: number;
  /** O va montada en el mismo eje que esta otra. */
  on?: number;
}

const WHEEL_TEETH = 120;
/** Modulo: radio primitivo = MODULE * dientes / 2. */
const MODULE = (2 * (R_WHEEL - 5)) / WHEEL_TEETH;

const LANDSCAPE: readonly GearSpec[] = [
  { teeth: WHEEL_TEETH, layer: 1 },
  { mesh: 0, at: -32, teeth: 30, layer: 1 },
  { on: 1, teeth: 80, layer: 0 },
  { mesh: 2, at: 35, teeth: 44, layer: 0 },
  { on: 3, teeth: 16, layer: 1 },
  { mesh: 4, at: 100, teeth: 60, layer: 1 },
  { mesh: 0, at: 150, teeth: 48, layer: 1 },
  { mesh: 6, at: -110, teeth: 36, layer: 1 },
  { on: 7, teeth: 90, layer: 0 },
  { mesh: 8, at: -75, teeth: 34, layer: 0 },
  { on: 9, teeth: 50, layer: 1 },
  { mesh: 0, at: 48, teeth: 26, layer: 1 },
];

const PORTRAIT: readonly GearSpec[] = [
  { teeth: WHEEL_TEETH, layer: 1 },
  { mesh: 0, at: -118, teeth: 40, layer: 1 },
  { on: 1, teeth: 90, layer: 0 },
  { mesh: 1, at: -25, teeth: 56, layer: 1 },
  { mesh: 3, at: -10, teeth: 30, layer: 1 },
  { on: 4, teeth: 70, layer: 0 },
  { mesh: 0, at: 62, teeth: 34, layer: 1 },
  { on: 6, teeth: 84, layer: 0 },
  { mesh: 6, at: 149, teeth: 60, layer: 1 },
  { mesh: 8, at: 165, teeth: 30, layer: 1 },
  { on: 9, teeth: 76, layer: 0 },
];

interface Gear {
  spec: GearSpec;
  x: number;
  y: number;
  radius: number;
  sprite: HTMLCanvasElement;
  size: number;
}

export class GearTrain {
  private gears: Gear[] = [];
  private order: number[] = [];
  private angles: number[] = [];
  /** Angulo de la rueda grande. */
  angle = 0;

  build(layout: Layout): void {
    const specs = layout.side ? LANDSCAPE : PORTRAIT;
    const px = layout.scale * layout.dpr;
    const cache = new Map<string, HTMLCanvasElement>();
    this.gears = [];
    for (const spec of specs) {
      const radius = (MODULE * spec.teeth) / 2;
      let x = 0;
      let y = 0;
      if (spec.on !== undefined) {
        x = this.gears[spec.on].x;
        y = this.gears[spec.on].y;
      } else if (spec.mesh !== undefined) {
        const parent = this.gears[spec.mesh];
        const a = (spec.at! * Math.PI) / 180;
        x = parent.x + Math.cos(a) * (parent.radius + radius);
        y = parent.y + Math.sin(a) * (parent.radius + radius);
      }
      const size = (radius + MODULE * 2) * 2;
      const key = `${spec.teeth}:${spec.layer}`;
      let sprite = cache.get(key);
      if (!sprite) {
        sprite = drawGear(spec.teeth, radius, size, px, spec.layer);
        cache.set(key, sprite);
      }
      this.gears.push({ spec, x, y, radius, sprite, size });
    }
    this.angles = specs.map(() => 0);
    this.order = specs.map((_, i) => i).sort((a, b) => specs[a].layer - specs[b].layer);
  }

  /** Dibuja el tren con el origen ya puesto en el centro de la esfera. */
  draw(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.gears.length; i++) {
      const spec = this.gears[i].spec;
      if (spec.on !== undefined) this.angles[i] = this.angles[spec.on];
      else if (spec.mesh !== undefined) {
        const parent = this.gears[spec.mesh].spec.teeth;
        const phi = (spec.at! * Math.PI) / 180;
        this.angles[i] = phi + Math.PI + Math.PI / spec.teeth - ((this.angles[spec.mesh] - phi) * parent) / spec.teeth;
      } else this.angles[i] = this.angle;
    }
    for (const i of this.order) {
      const g = this.gears[i];
      if (g.spec.layer === 1) {
        // Sombra sobre la rueda de atras: un disco fijo corrido, no gira con la pieza.
        ctx.globalAlpha = 0.34;
        ctx.fillStyle = "#01030a";
        ctx.beginPath();
        ctx.arc(g.x + 7, g.y + 10, g.radius + 3, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(this.angles[i]);
      ctx.drawImage(g.sprite, -g.size / 2, -g.size / 2, g.size, g.size);
      ctx.restore();
    }
  }
}

/** Contorno dentado: diente trapezoidal con la punta centrada en k * paso. */
function toothPath(ctx: CanvasRenderingContext2D, teeth: number, pitch: number): void {
  const root = pitch - MODULE * 1.15;
  const tip = pitch + MODULE * 0.9;
  const step = TAU / teeth;
  for (let k = 0; k < teeth; k++) {
    const a = k * step;
    ctx.lineTo(Math.cos(a - step * 0.31) * root, Math.sin(a - step * 0.31) * root);
    ctx.lineTo(Math.cos(a - step * 0.23) * pitch, Math.sin(a - step * 0.23) * pitch);
    ctx.lineTo(Math.cos(a - step * 0.11) * tip, Math.sin(a - step * 0.11) * tip);
    ctx.lineTo(Math.cos(a + step * 0.11) * tip, Math.sin(a + step * 0.11) * tip);
    ctx.lineTo(Math.cos(a + step * 0.23) * pitch, Math.sin(a + step * 0.23) * pitch);
    ctx.lineTo(Math.cos(a + step * 0.31) * root, Math.sin(a + step * 0.31) * root);
  }
  ctx.closePath();
}

function drawGear(teeth: number, pitch: number, size: number, px: number, layer: 0 | 1): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.max(8, Math.ceil(size * px));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / size, canvas.width / size);
  ctx.translate(size / 2, size / 2);

  const rim = pitch - Math.max(9, pitch * 0.13);
  const hub = Math.max(9, pitch * 0.2);
  const spokes = teeth >= 70 ? 6 : teeth >= 44 ? 5 : teeth >= 30 ? 4 : 0;

  ctx.beginPath();
  toothPath(ctx, teeth, pitch);
  // Ventanas entre rayos, curvas como en una rueda de reloj.
  for (let k = 0; k < spokes; k++) {
    const a0 = (k / spokes) * TAU;
    const a1 = ((k + 1) / spokes) * TAU;
    const inner = hub + 5;
    const padOut = (pitch * 0.045 + 2.5) / rim;
    const padIn = (pitch * 0.055 + 3) / inner;
    if (a1 - a0 <= padIn * 2) continue;
    ctx.moveTo(Math.cos(a0 + padOut) * rim, Math.sin(a0 + padOut) * rim);
    ctx.arc(0, 0, rim, a0 + padOut, a1 - padOut);
    ctx.lineTo(Math.cos(a1 - padIn) * inner, Math.sin(a1 - padIn) * inner);
    ctx.arc(0, 0, inner, a1 - padIn, a0 + padIn, true);
    ctx.closePath();
  }
  const metal = ctx.createRadialGradient(0, 0, hub * 0.4, 0, 0, pitch + MODULE);
  metal.addColorStop(0, BRASS);
  metal.addColorStop(0.5, BRASS_MID);
  metal.addColorStop(0.86, "#a98043");
  metal.addColorStop(0.95, BRASS);
  metal.addColorStop(1, BRASS_LIT);
  ctx.fillStyle = metal;
  ctx.fill("evenodd");
  ctx.lineJoin = "round";
  ctx.strokeStyle = BRASS_DARK;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Torneado: surcos concentricos finos.
  ctx.globalCompositeOperation = "source-atop";
  ctx.lineWidth = 0.6;
  for (let r = hub; r < pitch; r += 3.2) {
    ctx.strokeStyle = r % 2 < 1 ? "rgba(255,232,180,0.16)" : "rgba(40,24,6,0.2)";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
  }
  for (const [r, color, w] of [[rim + 2, "rgba(255,232,180,0.55)", 1], [pitch - MODULE * 1.6, "rgba(40,24,6,0.55)", 1.2]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
  }
  if (layer === 0) {
    ctx.fillStyle = "rgba(6,12,28,0.58)";
    ctx.fillRect(-size / 2, -size / 2, size, size);
  }
  ctx.globalCompositeOperation = "source-over";

  // Eje: buje, tornillos y rubi de apoyo.
  ctx.fillStyle = BRASS_DARK;
  ctx.beginPath();
  ctx.arc(0, 0, hub * 0.72, 0, TAU);
  ctx.fill();
  ctx.fillStyle = STEEL;
  ctx.beginPath();
  ctx.arc(0, 0, hub * 0.56, 0, TAU);
  ctx.fill();
  ctx.fillStyle = RUBY_DARK;
  ctx.beginPath();
  ctx.arc(0, 0, hub * 0.34, 0, TAU);
  ctx.fill();
  ctx.fillStyle = RUBY;
  ctx.beginPath();
  ctx.arc(0, 0, hub * 0.24, 0, TAU);
  ctx.fill();
  if (pitch > 90) {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.5;
      const x = Math.cos(a) * hub * 0.86;
      const y = Math.sin(a) * hub * 0.86;
      ctx.fillStyle = STEEL_LIT;
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x - 2, y - 1);
      ctx.lineTo(x + 2, y + 1);
      ctx.stroke();
    }
  }
  return canvas;
}
