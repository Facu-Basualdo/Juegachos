/**
 * El papel: recorta piezas con filo, sombra propia y grano, y las guarda ya dibujadas.
 * Las sombras suaves del canvas son caras, asi que cada pieza se hornea una vez en su
 * propio canvas y por cuadro solo se copia.
 */

/** Caja de un recorte en unidades logicas, alrededor de su origen: [izq, arriba, der, abajo]. */
export type Box = readonly [number, number, number, number];

export interface SpriteDef {
  box: Box;
  draw: (s: Sheet) => void;
}

export interface Sprite {
  img: HTMLCanvasElement;
  /** Esquina superior izquierda de la imagen respecto del origen, en unidades. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Aire alrededor de la caja para que entre la sombra. */
const PAD = 14;

export type Shape = Path2D;

/** Mesa de corte: un contexto ya escalado a unidades logicas. */
export class Sheet {
  readonly g: CanvasRenderingContext2D;
  /** Pixeles reales por unidad: la sombra del canvas ignora la transformacion. */
  private readonly k: number;

  constructor(g: CanvasRenderingContext2D, k: number) {
    this.g = g;
    this.k = k;
  }

  /** Recorta una hoja: color plano, sombra hacia abajo a la derecha y filo de luz. */
  cut(color: string, shape: Shape, depth = 4): void {
    const { g, k } = this;
    g.save();
    if (depth > 0) {
      g.shadowColor = `rgba(24, 14, 44, ${Math.min(0.42, 0.24 + depth * 0.018)})`;
      g.shadowBlur = depth * 1.1 * k;
      g.shadowOffsetX = depth * 0.45 * k;
      g.shadowOffsetY = depth * 0.75 * k;
    }
    g.fillStyle = color;
    g.fill(shape, "evenodd");
    g.restore();
    g.save();
    g.clip(shape, "evenodd");
    g.lineWidth = 1.6;
    g.translate(0.6, 0.7);
    g.strokeStyle = "rgba(255, 255, 255, 0.34)";
    g.stroke(shape);
    g.translate(-1.2, -1.4);
    g.strokeStyle = "rgba(20, 10, 40, 0.13)";
    g.stroke(shape);
    g.restore();
  }

  /** Marca impresa (sin sombra): lineas y detalles sobre una hoja. */
  ink(color: string, shape: Shape): void {
    this.g.fillStyle = color;
    this.g.fill(shape, "evenodd");
  }

  line(color: string, width: number, shape: Shape): void {
    const { g } = this;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.stroke(shape);
  }

  /** Hilo del que cuelga una pieza. */
  thread(x: number, y0: number, y1: number, color = "rgba(255, 255, 255, 0.4)"): void {
    const p = new Path2D();
    p.moveTo(x, y0);
    p.lineTo(x, y1);
    this.line(color, 0.9, p);
  }

  at(x: number, y: number, rot: number, scale: number, draw: () => void): void {
    this.g.save();
    this.g.translate(x, y);
    this.g.rotate(rot);
    this.g.scale(scale, scale);
    draw();
    this.g.restore();
  }
}

// --- Formas ---

export function poly(...pts: number[]): Shape {
  const p = new Path2D();
  p.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
  p.closePath();
  return p;
}

export function rect(x: number, y: number, w: number, h: number): Shape {
  const p = new Path2D();
  p.rect(x, y, w, h);
  return p;
}

export function round(x: number, y: number, w: number, h: number, r: number): Shape {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
}

export function disc(x: number, y: number, rx: number, ry = rx): Shape {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  return p;
}

export function curve(d: string): Shape {
  return new Path2D(d);
}

export function join(...shapes: Shape[]): Shape {
  const p = new Path2D();
  for (const s of shapes) p.addPath(s);
  return p;
}

export function star(x: number, y: number, r: number, points = 5, inner = 0.46, rot = -Math.PI / 2): Shape {
  const pts: number[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = rot + (i * Math.PI) / points;
    const q = i % 2 === 0 ? r : r * inner;
    pts.push(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  return poly(...pts);
}

/** Ruido repetible 0..1 a partir de un entero. */
export function noise(n: number): number {
  let t = (n * 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// --- Grano ---

const GRAIN_SIZE = 192;
let grainTile: HTMLCanvasElement | null = null;

/** Fibra del papel: puntos y pelitos claros y oscuros, casi invisibles. */
export function grain(): HTMLCanvasElement {
  if (grainTile) return grainTile;
  const c = document.createElement("canvas");
  c.width = GRAIN_SIZE;
  c.height = GRAIN_SIZE;
  const g = c.getContext("2d")!;
  const img = g.createImageData(GRAIN_SIZE, GRAIN_SIZE);
  for (let i = 0; i < GRAIN_SIZE * GRAIN_SIZE; i++) {
    const v = noise(i + 11);
    const light = v > 0.5;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = light ? 255 : 30;
    img.data[i * 4 + 3] = Math.abs(v - 0.5) * (light ? 26 : 30);
  }
  g.putImageData(img, 0, 0);
  g.lineWidth = 0.7;
  for (let i = 0; i < 90; i++) {
    const x = noise(i * 3 + 7) * GRAIN_SIZE;
    const y = noise(i * 3 + 8) * GRAIN_SIZE;
    const a = noise(i * 3 + 9) * Math.PI;
    g.strokeStyle = i % 2 ? "rgba(255,255,255,0.13)" : "rgba(40,20,30,0.08)";
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
    g.stroke();
  }
  grainTile = c;
  return c;
}

// --- Horno ---

/** Guarda los recortes ya dibujados a la escala de la pantalla. */
export class PaperStock {
  private scale = 1;
  private readonly cache = new Map<SpriteDef, Sprite>();
  private queue: SpriteDef[] = [];

  /** Cambia la resolucion (resize): lo horneado deja de servir. */
  setScale(pxPerUnit: number): void {
    if (Math.abs(pxPerUnit - this.scale) < 0.01) return;
    this.scale = pxPerUnit;
    const again = [...this.cache.keys()];
    this.cache.clear();
    this.queue = [...again, ...this.queue];
  }

  /** Encola recortes para hornearlos de a poco, antes de que hagan falta. */
  prepare(defs: readonly SpriteDef[]): void {
    this.queue.push(...defs);
  }

  /** Hornea como mucho uno; se llama una vez por cuadro. */
  work(): void {
    while (this.queue.length > 0) {
      const def = this.queue.shift()!;
      if (this.cache.has(def)) continue;
      this.get(def);
      return;
    }
  }

  get(def: SpriteDef): Sprite {
    const hit = this.cache.get(def);
    if (hit) return hit;
    const [l, t, r, b] = def.box;
    const k = this.scale;
    const w = r - l + PAD * 2;
    const h = b - t + PAD * 2;
    const img = document.createElement("canvas");
    img.width = Math.max(1, Math.ceil(w * k));
    img.height = Math.max(1, Math.ceil(h * k));
    const g = img.getContext("2d")!;
    g.setTransform(k, 0, 0, k, (PAD - l) * k, (PAD - t) * k);
    def.draw(new Sheet(g, k));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = g.createPattern(grain(), "repeat")!;
    g.fillRect(0, 0, img.width, img.height);
    const sprite: Sprite = { img, x: l - PAD, y: t - PAD, w, h };
    this.cache.set(def, sprite);
    return sprite;
  }
}
