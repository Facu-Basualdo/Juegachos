/** Lo que lleva este atributo salta en vez de girar. */
export const JUMP_ATTRIBUTE = "data-jump";

/**
 * Teclado y puntero. Girar: flechas / A D, o mantener apretado un lado de la pantalla.
 * Saltar: Espacio (o arriba / W), o el boton en pantalla.
 *
 * El salto tactil es un boton y no un toque corto: en el juego rapido las correcciones
 * son toques de una decima, y cada una seria un salto sin querer.
 */
export class InputController {
  private leftHeld = false;
  private rightHeld = false;
  /** Dedos apoyados, en orden: manda el ultimo, y al soltarlo vuelve a valer el anterior. */
  private readonly pointers: { id: number; side: -1 | 1 }[] = [];
  private jumpQueued = false;

  constructor(target: HTMLElement) {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.release);
    target.addEventListener("pointerdown", this.onPointerDown);
    // Mantener apretado para girar no puede abrir el menu contextual.
    target.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);
  }

  get direction(): number {
    if (this.pointers.length > 0) return this.pointers[this.pointers.length - 1].side;
    if (this.leftHeld === this.rightHeld) return 0;
    return this.leftHeld ? -1 : 1;
  }

  /** true una vez por pedido de salto. */
  consumeJump(): boolean {
    const queued = this.jumpQueued;
    this.jumpQueued = false;
    return queued;
  }

  private readonly release = (): void => {
    this.leftHeld = false;
    this.rightHeld = false;
    this.pointers.length = 0;
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") this.leftHeld = true;
    else if (e.code === "ArrowRight" || e.code === "KeyD") this.rightHeld = true;
    else if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      if (!e.repeat) this.jumpQueued = true;
      // Sin esto Espacio tambien aprieta el boton que haya quedado enfocado.
      if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") this.leftHeld = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") this.rightHeld = false;
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (e.target instanceof Element && e.target.closest(`[${JUMP_ATTRIBUTE}]`)) {
      this.jumpQueued = true;
      return;
    }
    this.pointers.push({ id: e.pointerId, side: e.clientX < window.innerWidth / 2 ? -1 : 1 });
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    const i = this.pointers.findIndex((p) => p.id === e.pointerId);
    if (i >= 0) this.pointers.splice(i, 1);
  };
}
