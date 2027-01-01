import { TOUCH_GAIN } from "./constants";
import type { Layout } from "./render/layout";

export interface InputHandlers {
  /** true mientras la barra se puede mover. */
  active(): boolean;
  layout(): Layout;
  paddleX(): number;
  setPaddle(x: number): void;
  setDir(dir: number): void;
  release(): void;
  /** Enter o toque en las pantallas de inicio y final. */
  action(): void;
}

const LEFT = new Set(["ArrowLeft", "KeyA"]);
const RIGHT = new Set(["ArrowRight", "KeyD"]);
/** Toque corto y quieto = soltar la pelota; lo demas es arrastre. */
const TAP_MS = 230;
const TAP_PX = 12;

/**
 * Teclado (flechas / A D), mouse (la barra va al cursor) y dedo. El dedo arrastra en
 * relativo desde cualquier parte de la pantalla: se juega con el pulgar abajo, sin tapar
 * la barra.
 */
export class InputController {
  private readonly held = new Set<string>();
  private readonly h: InputHandlers;
  private finger: { id: number; x: number; x0: number; y0: number; t: number } | null = null;

  constructor(container: HTMLElement, h: InputHandlers) {
    this.h = h;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.reset);
    window.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onUp);
    window.addEventListener("pointercancel", this.onUp);
    // Va sobre el container y no sobre el canvas: la pantalla de inicio es un overlay que
    // lo tapa y en celular no hay Enter. Es `pointerdown` porque el panel de ranking corta
    // la propagacion de los suyos.
    container.addEventListener("pointerdown", this.onDown);
  }

  reset = (): void => {
    this.held.clear();
    this.finger = null;
    this.h.setDir(0);
  };

  private applyKeys(): void {
    let dir = 0;
    for (const k of this.held) dir += LEFT.has(k) ? -1 : 1;
    this.h.setDir(Math.sign(dir));
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (LEFT.has(e.code) || RIGHT.has(e.code)) {
      // Escribiendo el nombre en el ranking, la A y la D son letras.
      if (e.target instanceof HTMLInputElement) return;
      this.held.add(e.code);
      if (this.h.active()) this.applyKeys();
    } else if (e.code === "Enter" || e.code === "NumpadEnter") {
      if (!e.repeat) this.h.action();
    } else if (e.code === "Space" || e.code === "ArrowUp") {
      if (!this.h.active()) return;
      e.preventDefault();
      this.h.release();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (this.held.delete(e.code)) this.applyKeys();
  };

  private onDown = (e: PointerEvent): void => {
    if (!this.h.active()) {
      this.h.action();
      return;
    }
    if (e.pointerType === "mouse") {
      this.h.release();
      return;
    }
    this.finger = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, t: performance.now() };
  };

  private onMove = (e: PointerEvent): void => {
    if (!this.h.active()) return;
    const l = this.h.layout();
    if (e.pointerType === "mouse") {
      this.h.setPaddle((e.clientX - l.ox) / l.s);
      return;
    }
    // Un arrastre que venia de antes de la cuenta tambien vale.
    this.finger ??= { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, t: 0 };
    if (e.pointerId !== this.finger.id) return;
    this.h.setPaddle(this.h.paddleX() + ((e.clientX - this.finger.x) / l.s) * TOUCH_GAIN);
    this.finger.x = e.clientX;
  };

  private onUp = (e: PointerEvent): void => {
    const f = this.finger;
    if (!f || e.pointerId !== f.id) return;
    this.finger = null;
    const still = Math.hypot(e.clientX - f.x0, e.clientY - f.y0) < TAP_PX;
    if (e.type === "pointerup" && still && performance.now() - f.t < TAP_MS && this.h.active()) this.h.release();
  };
}
