/**
 * Teclado, mouse y panel de botones del celu, traducidos a un solo estado. No sabe nada
 * del juego: el juego lo lee una vez por paso.
 *
 * Mouse (escritorio): apuntar, clic dispara, clic derecho acelera. Solo escucha eventos de
 * tipo "mouse", asi el dedo sigue usando los botones.
 */
export class InputController {
  left = false;
  right = false;
  /** Posicion del mouse en la ventana, y si es el mouse el que manda el rumbo. */
  mouseX = 0;
  mouseY = 0;
  aiming = false;
  readonly deck: HTMLElement;

  private keyThrust = false;
  private keyFire = false;
  private mouseThrust = false;
  private mouseFire = false;
  private padLeft = false;
  private padRight = false;
  private padThrust = false;
  private padFire = false;
  /** Un toque mas corto que un cuadro tambien dispara. */
  private tapped = false;
  private readonly buttons: Record<"left" | "right" | "thrust" | "fire", HTMLElement>;
  private readonly fingers = new Map<number, { x: number; y: number }>();

  constructor(canvas: HTMLCanvasElement, container: HTMLElement, onEnter: () => void) {
    window.addEventListener("keydown", (e) => {
      if (isTyping(e.target)) return;
      if (e.key === "Enter") onEnter();
      else if (this.key(e.key, true)) {
        if (e.key.startsWith("Arrow") || e.key === " ") {
          if (!(e.target instanceof HTMLButtonElement)) e.preventDefault();
        }
      }
    });
    window.addEventListener("keyup", (e) => this.key(e.key, false));
    window.addEventListener("blur", () => this.release());

    canvas.addEventListener("pointermove", (e) => this.point(e));
    canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse") return;
      this.point(e);
      if (e.button === 2) this.mouseThrust = true;
      else if (e.button === 0) {
        this.mouseFire = true;
        this.tapped = true;
      }
    });
    window.addEventListener("pointerup", (e) => {
      if (e.pointerType !== "mouse") return;
      if (e.button === 2) this.mouseThrust = false;
      else if (e.button === 0) this.mouseFire = false;
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    // Panel del celu
    this.deck = document.createElement("div");
    this.deck.className = "deck";
    const make = (kind: string, label: string, svg: string): HTMLElement => {
      const el = document.createElement("div");
      el.className = `deck__btn deck__btn--${kind}`;
      el.setAttribute("aria-label", label);
      el.innerHTML = svg;
      return el;
    };
    this.buttons = {
      left: make("left", "girar a la izquierda", icon("M15 5 7 12l8 7")),
      right: make("right", "girar a la derecha", icon("m9 5 8 7-8 7")),
      thrust: make("thrust", "acelerar", icon("m5 14 7-8 7 8M5 20l7-8 7 8")),
      fire: make("fire", "disparar", icon("M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12M12 2v6M12 16v6M2 12h6M16 12h6")),
    };
    const turn = document.createElement("div");
    turn.className = "deck__turn";
    turn.append(this.buttons.left, this.buttons.right);
    const act = document.createElement("div");
    act.className = "deck__act";
    act.append(this.buttons.thrust, this.buttons.fire);
    this.deck.append(turn, act);
    container.append(this.deck);

    this.deck.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.deck.setPointerCapture(e.pointerId);
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.readDeck();
    });
    this.deck.addEventListener("pointermove", (e) => {
      const f = this.fingers.get(e.pointerId);
      if (!f) return;
      f.x = e.clientX;
      f.y = e.clientY;
      this.readDeck();
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      this.deck.addEventListener(type, (e) => {
        if (this.fingers.delete(e.pointerId)) this.readDeck();
      });
    }
    this.deck.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  get turn(): number {
    return (this.right || this.padRight ? 1 : 0) - (this.left || this.padLeft ? 1 : 0);
  }

  get thrust(): boolean {
    return this.keyThrust || this.mouseThrust || this.padThrust;
  }

  /** Gatillo de este cuadro; consume el toque corto. */
  takeFire(): boolean {
    const fire = this.tapped || this.keyFire || this.mouseFire || this.padFire;
    this.tapped = false;
    return fire;
  }

  release(): void {
    this.left = this.right = this.keyThrust = this.keyFire = false;
    this.mouseThrust = this.mouseFire = this.tapped = false;
    this.fingers.clear();
    this.readDeck();
  }

  private point(e: PointerEvent): void {
    if (e.pointerType !== "mouse") return;
    this.mouseX = e.clientX;
    this.mouseY = e.clientY;
    this.aiming = true;
  }

  private key(key: string, down: boolean): boolean {
    switch (key) {
      case "ArrowLeft":
      case "a":
      case "A":
        this.left = down;
        break;
      case "ArrowRight":
      case "d":
      case "D":
        this.right = down;
        break;
      case "ArrowUp":
      case "w":
      case "W":
        this.keyThrust = down;
        return true;
      case " ":
        if (down && !this.keyFire) this.tapped = true;
        this.keyFire = down;
        return true;
      default:
        return false;
    }
    // El que gira con teclas deja de apuntar con el mouse hasta volver a moverlo.
    if (down) this.aiming = false;
    return true;
  }

  /**
   * El panel se lee por cercania, no por elemento: el pulgar puede resbalar de un boton a
   * otro sin levantarse, y apoyado entre acelerar y disparar aprieta los dos.
   */
  private readDeck(): void {
    const hit = { left: false, right: false, thrust: false, fire: false };
    const names = Object.keys(this.buttons) as (keyof typeof hit)[];
    const boxes = this.fingers.size > 0 ? names.map((n) => this.buttons[n].getBoundingClientRect()) : [];
    for (const f of this.fingers.values()) {
      let nearest = -1;
      let gap = Infinity;
      names.forEach((n, i) => {
        const b = boxes[i];
        const d = Math.hypot(f.x - (b.left + b.width / 2), f.y - (b.top + b.height / 2)) - b.width / 2;
        if (d < SLOP) hit[n] = true;
        if (d < gap) {
          gap = d;
          nearest = i;
        }
      });
      if (gap >= SLOP && gap < 46) hit[names[nearest]] = true;
    }
    if (hit.left && hit.right) hit.left = hit.right = false;
    if (hit.fire && !this.padFire) this.tapped = true;
    this.padLeft = hit.left;
    this.padRight = hit.right;
    this.padThrust = hit.thrust;
    this.padFire = hit.fire;
    for (const n of names) this.buttons[n].classList.toggle("is-down", hit[n]);
  }
}

/** Pixeles de gracia alrededor de cada boton: entre dos, aprieta los dos. */
const SLOP = 15;

const icon = (d: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
}
