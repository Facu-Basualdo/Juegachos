const KEYS = new Set(["Space", "ArrowUp", "KeyW", "Enter"]);

/** Teclado, mouse o dedo: todo es el mismo "aletear". */
export class InputController {
  private readonly target: HTMLElement;
  private readonly onFlap: () => void;
  /** Con el dedo, si la pantalla actual se puede correr, espera a ver si fue un toque. */
  private readonly scrolls: () => boolean;

  constructor(
    target: HTMLElement,
    onFlap: () => void,
    scrolls: () => boolean,
  ) {
    this.scrolls = scrolls;
    this.onFlap = onFlap;
    this.target = target;
    window.addEventListener("keydown", this.onKeyDown);
    target.addEventListener("pointerdown", this.onPointerDown);
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    this.target.removeEventListener("pointerdown", this.onPointerDown);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!KEYS.has(e.code)) return;
    e.preventDefault();
    // Mantener la tecla apretada no es aletear.
    if (!e.repeat) this.onFlap();
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === "touch" && this.scrolls()) {
      // Si el dedo arrastra, el navegador cancela el puntero y no hay `pointerup`.
      this.target.addEventListener("pointerup", this.onPointerUp, { once: true });
      this.target.addEventListener("pointercancel", this.onCancel, { once: true });
      return;
    }
    e.preventDefault();
    this.onFlap();
  };

  private onPointerUp = (): void => {
    this.target.removeEventListener("pointercancel", this.onCancel);
    this.onFlap();
  };

  private onCancel = (): void => {
    this.target.removeEventListener("pointerup", this.onPointerUp);
  };
}
