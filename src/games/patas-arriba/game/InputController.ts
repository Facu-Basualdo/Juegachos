/**
 * Un solo boton: espacio, flechas, click o un toque en cualquier lado. Se manda el
 * `timeStamp` del evento y no la hora en que lo atiende el juego: asi la inversion
 * cae en el paso exacto en que se apreto, aunque la pantalla vaya a 30 Hz.
 *
 * El `pointerdown` cuelga del CONTAINER, nunca del canvas: la pantalla de inicio lo
 * tapa y en un celular el toque moria ahi (ver el CLAUDE.md raiz).
 */
export class InputController {
  private readonly target: HTMLElement;
  private readonly onPress: (at: number) => void;

  constructor(target: HTMLElement, onPress: (at: number) => void) {
    this.target = target;
    this.onPress = onPress;
    window.addEventListener("keydown", this.onKeyDown);
    target.addEventListener("pointerdown", this.onPointerDown);
    target.addEventListener("contextmenu", this.onContextMenu);
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    this.target.removeEventListener("pointerdown", this.onPointerDown);
    this.target.removeEventListener("contextmenu", this.onContextMenu);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    switch (e.code) {
      case "Space":
      case "Enter":
      case "NumpadEnter":
      case "ArrowUp":
      case "ArrowDown":
      case "KeyW":
        e.preventDefault();
        if (!e.repeat) this.onPress(e.timeStamp);
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    this.onPress(e.timeStamp);
  };

  private onContextMenu = (e: Event): void => {
    e.preventDefault();
  };
}
