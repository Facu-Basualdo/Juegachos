import { LANE_X, MAX_BALL_X } from "./constants";
import type { Steering } from "./Run";

/** Parte del ancho (y tope en px) que hay que recorrer del centro a un carril de afuera. */
const SPAN_RATIO = 0.36;
const SPAN_MAX_PX = 280;

/**
 * Manejo lateral. Teclado: mantener izquierda / derecha. Mouse o dedo: la bola va hacia
 * donde esta el puntero. Gana lo ultimo que se uso: tocar una tecla suelta al puntero
 * hasta que se vuelva a mover (si no, al soltar la tecla la bola volveria al cursor).
 *
 * Escucha el puntero en el `container` y no en el canvas: el dedo que arranca la partida
 * se apoya sobre el overlay, y sus movimientos siguen llegando desde ahi.
 */
export class InputController {
  readonly steering: Steering = { dir: 0, target: null };
  private left = false;
  private right = false;

  constructor(container: HTMLElement) {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    container.addEventListener("pointerdown", this.onPointer);
    container.addEventListener("pointermove", this.onPointer);
  }

  /** Al largar: el toque que arranco la partida no cuenta como un destino. */
  reset(): void {
    this.steering.target = null;
  }

  private setKey(code: string, down: boolean): boolean {
    const isLeft = code === "ArrowLeft" || code === "KeyA";
    if (!isLeft && code !== "ArrowRight" && code !== "KeyD") return false;
    if (isLeft) this.left = down;
    else this.right = down;
    // Con las dos apretadas manda la ultima.
    if (down) this.steering.dir = isLeft ? -1 : 1;
    else this.steering.dir = this.left ? -1 : this.right ? 1 : 0;
    return true;
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat || e.target instanceof HTMLInputElement || !this.setKey(e.code, true)) return;
    e.preventDefault();
    this.steering.target = null;
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.setKey(e.code, false);
  };

  private readonly onBlur = (): void => {
    this.left = this.right = false;
    this.steering.dir = 0;
  };

  private readonly onPointer = (e: PointerEvent): void => {
    const span = Math.min(window.innerWidth * SPAN_RATIO, SPAN_MAX_PX);
    const x = ((e.clientX - window.innerWidth / 2) / span) * LANE_X;
    this.steering.target = Math.max(-MAX_BALL_X, Math.min(MAX_BALL_X, x));
  };
}
