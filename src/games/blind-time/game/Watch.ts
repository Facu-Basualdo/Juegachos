import { drawCase, drawCrown, drawGlass, drawHand, drawLid, drawLidInside, drawMarks } from "./watchArt";
import { DIAL_SECONDS } from "./constants";

/** Lado de los canvas en radios de la caja: deja lugar a la corona y la argolla. */
const BOX = 3;

/**
 * El cronometro: capas de canvas ya dibujadas que el navegador solo mueve. La aguja es
 * una rotacion; la tapa, otra (abierta o cerrada segun la clase `state-*` del card).
 *
 * Con la tapa cerrada nadie debe llamar a `setTime`: nada de lo que hay abajo se
 * actualiza hasta frenar, ni siquiera lo que no se ve.
 */
export class Watch {
  readonly root = document.createElement("div");
  private readonly canvases = new Map<string, { canvas: HTMLCanvasElement; draw: (ctx: CanvasRenderingContext2D) => void }>();
  private readonly hands: HTMLElement[] = [];
  private readonly digits = document.createElement("div");
  private readonly lid = document.createElement("div");
  private r = 100;
  private target = 0;
  private stopped: number | null = null;

  constructor() {
    this.root.className = "watch";
    this.digits.className = "watch__digits";
    this.lid.className = "watch__lid";
    this.add("crown", drawCrown);
    this.add("case", drawCase);
    this.add("marks", (ctx) => { if (this.target > 0) drawMarks(ctx, this.target, this.stopped); });
    this.root.append(this.digits);
    this.hands.push(this.add("hand-shadow", (ctx) => drawHand(ctx, true)), this.add("hand", (ctx) => drawHand(ctx, false)));
    this.add("glass", drawGlass);
    this.root.append(this.lid);
    this.add("lid-in", drawLidInside, this.lid);
    this.add("lid-out", drawLid, this.lid);
    this.setTime(0, 2);
  }

  private add(name: string, draw: (ctx: CanvasRenderingContext2D) => void, parent: HTMLElement = this.root): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.className = `watch__layer watch__${name}`;
    canvas.setAttribute("aria-hidden", "true");
    parent.append(canvas);
    this.canvases.set(name, { canvas, draw });
    return canvas;
  }

  resize(r: number): void {
    this.r = r;
    for (const name of this.canvases.keys()) this.paint(name);
  }

  private paint(name: string): void {
    const { canvas, draw } = this.canvases.get(name)!;
    const px = Math.round(this.r * BOX * Math.min(window.devicePixelRatio || 1, 2));
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(px / BOX, 0, 0, px / BOX, px / 2, px / 2);
    draw(ctx);
  }

  /** La marca bermellon del objetivo; `stopped` agrega el sector del error. */
  setMarks(target: number, stopped: number | null): void {
    this.target = target;
    this.stopped = stopped;
    this.paint("marks");
  }

  setTime(sec: number, decimals: number): void {
    const turn = `rotate(${(sec / DIAL_SECONDS) * 360}deg)`;
    this.hands[0].style.transform = `translate(${0.014 * this.r}px, ${0.024 * this.r}px) ${turn}`;
    this.hands[1].style.transform = turn;
    this.digits.textContent = sec.toFixed(decimals);
  }
}
