import { WHITE } from "./constants";
import { ChalkSprite, layer, line, seeded, trace, type Stroke } from "./chalk";
import { letter } from "./glyphs";

export interface ChalkTextStyle {
  /** Alto de las mayusculas en px. */
  size: number;
  /** Ancho maximo: si no entra, se escribe mas chico. */
  maxWidth?: number;
  color?: string;
  /** Un color por letra del texto original (el titulo). */
  colors?: string[];
  underline?: boolean;
  /** Grosor de la tiza respecto del alto. */
  weight?: number;
  /** Escribir al aparecer (si no, aparece escrito). */
  write?: boolean;
}

const PAD_TOP = 0.42; // lugar para las tildes
const PAD = 0.22;

/** Un texto escrito con tiza en el DOM: un canvas mas el texto real para quien no lo ve. */
export class ChalkText {
  readonly root: HTMLDivElement;
  private readonly label = document.createElement("span");
  private canvas: HTMLCanvasElement | null = null;
  private key = "";
  private raf = 0;

  constructor(className: string) {
    this.root = document.createElement("div");
    this.root.className = `chalk ${className}`;
    this.label.className = "chalk__label";
    this.root.append(this.label);
  }

  get text(): string {
    return this.label.textContent ?? "";
  }

  set(text: string, style: ChalkTextStyle): void {
    const key = JSON.stringify([text, style]);
    if (key === this.key) return;
    this.key = key;
    cancelAnimationFrame(this.raf);
    this.label.textContent = text;
    this.canvas?.remove();
    this.canvas = null;
    if (!text) return;

    const art = letter(text);
    const fit = (style.maxWidth ?? Infinity) / (art.width + 28 * PAD);
    const scale = Math.min(style.size / 14, fit);
    const cap = scale * 14;
    const width = Math.max(1.7, cap * (style.weight ?? 0.12));
    const rnd = seeded(text.length * 131 + text.charCodeAt(0) * 7 + Math.round(cap));
    const ox = cap * PAD;
    const oy = cap * PAD_TOP;
    const strokes: Stroke[] = [];
    const colors: string[] = [];
    const base = style.color ?? WHITE;
    for (const s of art.strokes) {
      strokes.push(trace(s.d, scale, ox + s.x * scale, oy, cap * 0.008, rnd));
      colors.push(style.colors?.[Math.min(style.colors.length - 1, this.letterAt(text, s.x))] ?? base);
    }
    const w = art.width * scale + ox * 2;
    const h = oy + cap * (1 + PAD) + (style.underline ? cap * 0.3 : 0);
    if (style.underline) {
      strokes.push(line(ox * 0.6, oy + cap * 1.34, w - ox * 0.6, oy + cap * 1.27, cap * 0.03, rnd));
      colors.push(base);
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { canvas, ctx } = layer(w, h, dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.setAttribute("aria-hidden", "true");
    this.canvas = canvas;
    this.root.append(canvas);

    const sprite = new ChalkSprite(strokes, width, colors, dpr, rnd);
    const finish = (): void => {
      ctx.clearRect(0, 0, w, h);
      sprite.draw(ctx);
      ctx.fillStyle = base;
      ctx.font = `${cap * 1.1}px ${getComputedStyle(this.root).fontFamily}`;
      for (const c of art.loose) ctx.fillText(c.ch, ox + c.x * scale, oy + cap);
    };
    if (!style.write || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    const time = Math.min(0.55, 0.12 + sprite.route.total / (cap * 90)) * 1000;
    const start = performance.now();
    const step = (now: number): void => {
      const t = (now - start) / time;
      if (t >= 1) {
        finish();
        return;
      }
      ctx.clearRect(0, 0, w, h);
      sprite.draw(ctx, t);
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  /** Que letra del texto (sin contar espacios de mas) cae en la posicion `x`. */
  private letterAt(text: string, x: number): number {
    for (let i = text.length - 1; i > 0; i--) {
      if (letter(text.slice(0, i) + "-").width - 4.5 <= x + 0.01) return i;
    }
    return 0;
  }
}
