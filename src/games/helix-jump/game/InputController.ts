import { DRAG_GAIN, RING_OUTER } from "./constants";
import type { SimInput } from "./sim/Simulation";

const LEFT = ["ArrowLeft", "KeyA"];
const RIGHT = ["ArrowRight", "KeyD"];

/**
 * Teclado y arrastre. El arrastre es 1 a 1 con el dedo (por una ganancia fija) y se
 * mide contra el tamano real de la torre en pantalla: gira igual en un celu que en un
 * monitor. Se cuelga del contenedor, que incluye la pantalla de inicio.
 */
export class InputController implements SimInput {
  private readonly container: HTMLElement;
  private readonly onActivate: () => void;
  private readonly pixelsPerUnit: () => number;

  private pointerId: number | null = null;
  private lastX = 0;
  private dragged = 0;
  private readonly held = new Set<string>();
  /** La ultima tecla apretada manda: cambiar de lado no espera a soltar la otra. */
  private latest = 0;

  constructor(container: HTMLElement, pixelsPerUnit: () => number, onActivate: () => void) {
    this.container = container;
    this.pixelsPerUnit = pixelsPerUnit;
    this.onActivate = onActivate;

    this.container.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", (e) => this.held.delete(e.code));
    window.addEventListener("blur", () => this.held.clear());
  }

  get direction(): number {
    const left = LEFT.some((k) => this.held.has(k));
    const right = RIGHT.some((k) => this.held.has(k));
    if (left && right) return this.latest;
    return left ? -1 : right ? 1 : 0;
  }

  takeDrag(): number {
    const d = this.dragged;
    this.dragged = 0;
    return d;
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Un segundo dedo no roba el giro ni pega un salto.
    if (this.pointerId === null) {
      this.pointerId = e.pointerId;
      this.lastX = e.clientX;
    }
    this.onActivate();
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.pointerId) return;
    this.dragged += ((e.clientX - this.lastX) * DRAG_GAIN) / (this.pixelsPerUnit() * RING_OUTER);
    this.lastX = e.clientX;
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.pointerId) this.pointerId = null;
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === "Enter" || e.code === "Space") {
      if (!e.repeat) this.onActivate();
      if (e.code === "Space") e.preventDefault();
      return;
    }
    const dir = LEFT.includes(e.code) ? -1 : RIGHT.includes(e.code) ? 1 : 0;
    if (dir === 0) return;
    e.preventDefault();
    if (!e.repeat) this.latest = dir;
    this.held.add(e.code);
  };
}
