/** Direccion de cada tecla: 0 arriba, 1 derecha, 2 abajo, 3 izquierda. */
const ARROWS: Record<string, number> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
const WASD: Record<string, number> = { KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3 };

export interface InputHooks {
  held(player: number, dir: number): void;
  tap(player: number, dir: number): void;
  act(player: number): void;
  /** Se esta jugando: fuera de eso el dedo no crea el joystick. */
  live(): boolean;
}

/** Cuanto hay que correr el dedo para que cuente como direccion, en px. */
const STICK_DEAD = 13;
/** Mas alla de esto el centro sigue al dedo: cambiar de lado es siempre un gesto corto. */
const STICK_MAX = 42;

/**
 * Teclado y dedo. Las teclas mantenidas son una pila por jugador: manda la ultima que
 * se apreto y, al soltarla, vuelve la anterior. En el celu el joystick nace donde se
 * apoya el dedo.
 */
export class Input {
  /** Con dos jugadores, WASD es del primero y las flechas del segundo. */
  duo = false;
  private readonly stacks: string[][] = [[], []];
  private stickId = -1;
  private sx = 0;
  private sy = 0;
  private stickDir = -1;
  private readonly hooks: InputHooks;
  private readonly stick = document.createElement("div");
  private readonly knob = document.createElement("div");

  constructor(container: HTMLElement, button: HTMLElement, hooks: InputHooks) {
    this.hooks = hooks;
    this.stick.className = "hr-stick";
    this.knob.className = "hr-stick__knob";
    this.stick.append(this.knob);
    this.stick.hidden = true;
    container.append(this.stick);

    window.addEventListener("keydown", (e) => this.onKey(e, true));
    window.addEventListener("keyup", (e) => this.onKey(e, false));
    window.addEventListener("blur", () => this.reset());
    container.addEventListener("pointerdown", (e) => this.onDown(e));
    window.addEventListener("pointermove", (e) => this.onMove(e));
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.stickId) return;
      this.endStick();
    };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    button.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.hooks.act(0);
    });
    button.addEventListener("click", (e) => e.stopPropagation());
  }

  reset(): void {
    this.stacks[0].length = this.stacks[1].length = 0;
    this.endStick();
    this.hooks.held(0, -1);
    this.hooks.held(1, -1);
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    // Escribiendo el nombre en el ranking las teclas son letras.
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const arrow = ARROWS[e.code];
    const dir = arrow ?? WASD[e.code];
    if (dir !== undefined) {
      if (this.hooks.live()) e.preventDefault();
      const player = this.duo && arrow !== undefined ? 1 : 0;
      const stack = this.stacks[player];
      const i = stack.indexOf(e.code);
      if (down && i >= 0) return;
      if (i >= 0) stack.splice(i, 1);
      if (down) {
        stack.push(e.code);
        this.hooks.tap(player, dir);
      }
      const top = stack[stack.length - 1];
      this.hooks.held(player, top === undefined ? -1 : (ARROWS[top] ?? WASD[top]));
      return;
    }
    if (!down || e.repeat || !this.hooks.live()) return;
    if (e.code === "Space") {
      e.preventDefault();
      this.hooks.act(0);
    } else if (this.duo && (e.code === "Enter" || e.code === "NumpadEnter" || e.code === "ShiftRight")) {
      e.preventDefault();
      this.hooks.act(1);
    }
  }

  private onDown(e: PointerEvent): void {
    if (e.pointerType === "mouse" || !this.hooks.live() || this.stickId >= 0) return;
    this.stickId = e.pointerId;
    this.sx = e.clientX;
    this.sy = e.clientY;
    this.stick.hidden = false;
    this.paint(0, 0);
  }

  private onMove(e: PointerEvent): void {
    if (e.pointerId !== this.stickId) return;
    let dx = e.clientX - this.sx;
    let dy = e.clientY - this.sy;
    const d = Math.hypot(dx, dy);
    if (d > STICK_MAX) {
      const k = (d - STICK_MAX) / d;
      this.sx += dx * k;
      this.sy += dy * k;
      dx -= dx * k;
      dy -= dy * k;
    }
    this.paint(dx, dy);
    let dir = this.stickDir;
    if (d < STICK_DEAD) dir = -1;
    else {
      // El eje en uso se queda con las diagonales: sin eso titila entre dos lados.
      const bias = dir < 0 ? 1 : dir % 2 === 1 ? 1.25 : 0.8;
      dir = Math.abs(dx) * bias > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
    }
    if (dir === this.stickDir) return;
    this.stickDir = dir;
    if (dir >= 0) this.hooks.tap(0, dir);
    this.hooks.held(0, dir);
  }

  private endStick(): void {
    if (this.stickId < 0) return;
    this.stickId = -1;
    this.stickDir = -1;
    this.stick.hidden = true;
    this.hooks.held(0, -1);
  }

  private paint(dx: number, dy: number): void {
    this.stick.style.transform = `translate(${this.sx}px, ${this.sy}px)`;
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
}
