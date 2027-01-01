/**
 * Un solo boton: teclado, clic o toque terminan en `onPress`, con la hora exacta del evento
 * (el encastre se juzga a esa hora y no a la del proximo cuadro).
 */
export class InputController {
  private readonly target: HTMLElement;
  private readonly onPress: (at: number) => void;

  constructor(target: HTMLElement, onPress: (at: number) => void) {
    this.target = target;
    this.onPress = onPress;
    window.addEventListener("keydown", this.onKeyDown);
    target.addEventListener("pointerdown", this.onPointerDown);
    target.addEventListener("click", this.onClick);
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    this.target.removeEventListener("pointerdown", this.onPointerDown);
    this.target.removeEventListener("click", this.onClick);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code !== "Space" && e.code !== "ArrowUp" && e.code !== "KeyW" && e.code !== "Enter" && e.code !== "NumpadEnter") return;
    e.preventDefault();
    // Dejar la tecla apretada no suelta un bloque atras de otro.
    if (!e.repeat) this.onPress(e.timeStamp);
  };

  /** Una tarjeta que se desplaza usa el `click`: apoyar el dedo para desplazarla no reinicia. */
  private scrolls(e: Event): boolean {
    const card = (e.target as Element | null)?.closest?.(".card");
    return !!card && card.scrollHeight > card.clientHeight + 2;
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 || this.scrolls(e)) return;
    e.preventDefault();
    this.onPress(e.timeStamp);
  };

  private onClick = (e: MouseEvent): void => {
    if (this.scrolls(e)) this.onPress(e.timeStamp);
  };
}
