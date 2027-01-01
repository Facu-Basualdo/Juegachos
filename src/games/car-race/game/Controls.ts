import type { CarInput } from "./Car";

/** Teclas de manejo, por `code` (posicion fisica: WASD anda en cualquier teclado). */
const KEYS: Record<string, keyof CarInput> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "drift",
  ShiftLeft: "drift",
  ShiftRight: "drift",
};

const none = (): CarInput => ({ up: false, down: false, left: false, right: false, drift: false });

/**
 * Teclado y botones en pantalla, juntos en un solo `CarInput`.
 *
 * En el celular el auto ACELERA SOLO: son dos pulgares, uno para el volante y otro para
 * derrapar o frenar, y mantener apretado un acelerador todo el tiempo ocupaba el pulgar
 * que hace falta para el derrape. El freno manda sobre el acelerador automatico. Se
 * apaga en cuanto se toca una tecla de manejo (tableta con teclado, ventana angosta).
 */
export class Controls {
  private readonly keys = none();
  private readonly touch = none();
  private readonly out = none();
  private autoGas = window.matchMedia("(pointer: coarse)").matches;
  private readonly driftBtn: HTMLElement;

  constructor(container: HTMLElement) {
    const root = document.createElement("div");
    root.className = "pad";
    root.innerHTML = `
      <div class="pad__wheel" role="group" aria-label="Doblar">
        <span class="pad__side" data-k="left">${ARROW}</span>
        <span class="pad__side pad__side--right" data-k="right">${ARROW}</span>
      </div>
      <div class="pad__right">
        <div class="pad__btn pad__btn--brake" data-k="down">FRENO</div>
        <div class="pad__btn pad__btn--drift" data-k="drift"><i class="pad__ring"></i><span>DERRAPE</span></div>
      </div>`;
    container.append(root);
    this.driftBtn = root.querySelector(".pad__btn--drift")!;
    this.bindWheel(root.querySelector(".pad__wheel")!);
    for (const el of root.querySelectorAll<HTMLElement>(".pad__btn")) this.bindButton(el, el.dataset.k as keyof CarInput);
    root.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("blur", () => this.release());
  }

  /** Volante: un solo pulgar que se desliza de un lado al otro sin levantarse. */
  private bindWheel(wheel: HTMLElement): void {
    const sides = [...wheel.querySelectorAll<HTMLElement>(".pad__side")];
    let id: number | null = null;
    const set = (dir: number): void => {
      this.touch.left = dir < 0;
      this.touch.right = dir > 0;
      sides[0].classList.toggle("on", dir < 0);
      sides[1].classList.toggle("on", dir > 0);
    };
    const move = (e: PointerEvent): void => {
      const r = wheel.getBoundingClientRect();
      set(e.clientX < r.left + r.width / 2 ? -1 : 1);
    };
    wheel.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      id = e.pointerId;
      wheel.setPointerCapture(id);
      this.autoGas = true;
      move(e);
    });
    wheel.addEventListener("pointermove", (e) => {
      if (e.pointerId === id) move(e);
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerId !== id) return;
      id = null;
      set(0);
    };
    wheel.addEventListener("pointerup", end);
    wheel.addEventListener("pointercancel", end);
  }

  private bindButton(el: HTMLElement, key: keyof CarInput): void {
    const set = (on: boolean): void => {
      this.touch[key] = on;
      el.classList.toggle("on", on);
    };
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      this.autoGas = true;
      set(true);
    });
    el.addEventListener("pointerup", () => set(false));
    el.addEventListener("pointercancel", () => set(false));
  }

  /** Devuelve true si la tecla era de manejo (hay que cancelar su accion del navegador). */
  key(code: string, down: boolean): boolean {
    const k = KEYS[code];
    if (!k) return false;
    this.keys[k] = down;
    if (down) this.autoGas = false;
    return true;
  }

  /** Suelta todo: al perder el foco no llega el keyup. */
  release(): void {
    Object.assign(this.keys, none());
    Object.assign(this.touch, none());
    for (const el of document.querySelectorAll(".pad .on")) el.classList.remove("on");
  }

  read(): CarInput {
    const { keys, touch, out } = this;
    out.down = keys.down || touch.down;
    out.up = keys.up || (this.autoGas && !out.down);
    out.left = keys.left || touch.left;
    out.right = keys.right || touch.right;
    out.drift = keys.drift || touch.drift;
    return out;
  }

  /** Anillo de carga alrededor del boton de derrape: lo que se mira con el pulgar. */
  setCharge(charge: number, level: number): void {
    this.driftBtn.style.setProperty("--charge", charge.toFixed(3));
    this.driftBtn.dataset.level = String(level);
  }
}

const ARROW = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M26 7 L12 20 L26 33" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="square"/></svg>`;
