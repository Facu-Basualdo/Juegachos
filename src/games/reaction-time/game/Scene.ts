import { drawFoul, drawGantry, drawGo, drawWait } from "./gantry";
import { computeLayout } from "./layout";
import { drawTrack } from "./track";

const MAX_PIXELS = 3_200_000;

/**
 * La pista y el portico. Cada estado de las luces es una capa ya dibujada que vive
 * encima de la base: cambiar de estado es mostrar otra capa (una clase en el card), no
 * dibujar. Asi el cuadro en el que arranca la medicion no carga ningun trabajo.
 */
export class Scene {
  private readonly layers: Record<"base" | "wait" | "go" | "foul", HTMLCanvasElement>;
  private readonly host: HTMLElement;
  private frame = 0;

  /** `card` recibe los canvas; `host`, las variables CSS con la posicion de cada pieza. */
  constructor(card: HTMLElement, host: HTMLElement) {
    this.host = host;
    const make = (name: string): HTMLCanvasElement => {
      const canvas = document.createElement("canvas");
      canvas.className = `scene scene--${name}`;
      canvas.setAttribute("aria-hidden", "true");
      card.append(canvas);
      return canvas;
    };
    this.layers = { base: make("base"), wait: make("wait"), go: make("go"), foul: make("foul") };
    this.draw();
    window.addEventListener("resize", this.onResize);
  }

  private onResize = (): void => {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.draw());
  };

  private draw(): void {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    const l = computeLayout(w, h);
    const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h)));
    const paint = (canvas: HTMLCanvasElement, fn: (ctx: CanvasRenderingContext2D) => void): void => {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext("2d")!;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      fn(ctx);
    };
    paint(this.layers.base, (ctx) => { drawTrack(ctx, l); drawGantry(ctx, l); });
    paint(this.layers.wait, (ctx) => drawWait(ctx, l));
    paint(this.layers.go, (ctx) => drawGo(ctx, l));
    paint(this.layers.foul, (ctx) => drawFoul(ctx, l));

    const s = this.host.style;
    for (const [name, r] of [["beam", l.beam], ["sign", l.sign]] as const) {
      s.setProperty(`--${name}-x`, `${r.x}px`);
      s.setProperty(`--${name}-y`, `${r.y}px`);
      s.setProperty(`--${name}-w`, `${r.w}px`);
      s.setProperty(`--${name}-h`, `${r.h}px`);
    }
    s.setProperty("--pods-end", `${l.podY + l.podH}px`);
  }

  dispose(): void {
    window.removeEventListener("resize", this.onResize);
  }
}
