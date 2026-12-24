import { DRAG_SLOP, LOUPE_HOLD_MS, TAP_MAX_MS } from "./constants";

/**
 * Traduce mouse, dedos y teclado a gestos del juego. Los listeners van sobre el canvas:
 * los botones del HUD quedan arriba y se quedan con sus propios toques.
 *
 * - `paint` (pintarse): en la escena, un toque copia el color, mantener abre la lupa y
 *   arrastrar gira la vista. Sobre el cuerpo depende de la herramienta: con las partes, un
 *   toque pinta la que se toca (al soltar) y arrastrar tambien gira; con el pincel, arrastrar
 *   dibuja. Dos dedos o la rueda acercan. El boton derecho gira siempre.
 * - `watch` (escondido o mirando): arrastrar gira, pellizcar acerca.
 * - `seek` (buscar): primera persona. En compu un clic captura el mouse y despues tira;
 *   el derecho acerca. En el celu, joystick a la izquierda, arrastrar mira y un toque
 *   corto tira adonde se toco.
 */
export type InputMode = "off" | "paint" | "watch" | "seek";

export interface InputEvents {
  /**
   * Que es un gesto que arranca en ese punto: una pincelada, el toque a una parte del cuerpo,
   * o null si ahi no esta el cuerpo.
   */
  touchBody(x: number, y: number, touch: boolean): "stroke" | "press" | null;
  /** Solto la parte del cuerpo que estaba apretando. `commit` false: era otro gesto. */
  pressEnd(commit: boolean): void;
  strokeStart(x: number, y: number): void;
  strokeMove(x: number, y: number): void;
  /** `undo`: era el primer dedo de un pellizco, no una pincelada. */
  strokeEnd(undo: boolean): void;
  /** Toque o clic en la escena. `touch`: con el dedo, que tapa lo que apunta. */
  tap(x: number, y: number, touch: boolean): void;
  loupe(x: number, y: number, step: "open" | "move" | "pick" | "cancel"): void;
  /** Giro de la vista, en pixeles. */
  look(dx: number, dy: number, touch: boolean): void;
  zoom(factor: number): void;
  aim(on: boolean): void;
  key(code: string): void;
  /** Hubo un gesto del usuario (el audio del celu arranca recien ahi). */
  gesture(): void;
}

export interface StickView {
  originX: number;
  originY: number;
  x: number;
  y: number;
}

type FingerKind = "pending" | "stroke" | "press" | "orbit" | "loupe" | "look" | "dead";

interface Finger {
  id: number;
  touch: boolean;
  kind: FingerKind;
  x: number;
  y: number;
  x0: number;
  y0: number;
  t0: number;
  /** Se alejo del punto de partida mas que un toque. */
  moved: boolean;
}

/** Recorrido del joystick, en pixeles. */
export const STICK_RANGE = 46;
const STICK_DEAD = 6;
/** Un segundo dedo que cae antes de esto convierte la pincelada en pellizco. */
const PINCH_MS = 200;
/** Apretando una parte del cuerpo, el dedo puede temblar hasta esto sin que sea un arrastre (px). */
const PRESS_SLOP = 12;

export class InputController {
  /** Donde esta el mouse, para el cursor de pincel / gotero (null con el dedo). */
  hover: { x: number; y: number } | null = null;
  /** Zona del joystick, segun la pantalla. */
  stickZone: (x: number, y: number) => boolean = () => false;

  private mode: InputMode = "off";
  private readonly keys = new Set<string>();
  private readonly fingers = new Map<number, Finger>();
  private stick: (StickView & { id: number }) | null = null;
  private pinch: { a: number; b: number; dist: number; cx: number; cy: number } | null = null;
  private holdTimer: number | null = null;
  private jumpPending = false;
  /** Giro con los botones del HUD: -1, 0 o 1. */
  private turnButton = 0;
  /** El navegador no deja capturar el mouse: se mira arrastrando y se tira con un clic. */
  private lockDenied = false;
  private freedAt = -Infinity;
  private mouseDrag: { x: number; y: number; moved: boolean; t0: number } | null = null;

  private readonly canvas: HTMLElement;
  private readonly on: InputEvents;

  constructor(canvas: HTMLElement, on: InputEvents) {
    this.canvas = canvas;
    this.on = on;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.release());
    window.addEventListener("pointerdown", () => this.on.gesture(), { capture: true });
    canvas.addEventListener("pointerdown", this.onDown);
    canvas.addEventListener("pointermove", this.onMove);
    canvas.addEventListener("pointerup", this.onUp);
    canvas.addEventListener("pointercancel", this.onCancel);
    canvas.addEventListener("pointerleave", () => (this.hover = null));
    canvas.addEventListener("wheel", this.onWheel, { passive: false });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    // El mouse capturado va por eventos de mouse: con un boton ya apretado (el zoom),
    // `pointerdown` no vuelve a salir para el otro.
    canvas.addEventListener("mousedown", this.onMouseDown);
    window.addEventListener("mouseup", this.onMouseUp);
    window.addEventListener("mousemove", this.onMouseMove);
    document.addEventListener("pointerlockerror", this.onLockError);
    document.addEventListener("pointerlockchange", () => {
      if (!this.locked) this.freedAt = performance.now();
    });
    // Safari agranda la pagina con dos dedos aunque el viewport diga que no.
    document.addEventListener("gesturestart", (e) => e.preventDefault());
  }

  setMode(mode: InputMode): void {
    if (mode === this.mode) return;
    this.release();
    this.mode = mode;
    if (mode !== "seek" && this.locked) document.exitPointerLock();
  }

  get locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** Falta el clic que captura el mouse. */
  get needsClick(): boolean {
    return this.mode === "seek" && !this.locked && !this.lockDenied;
  }

  /** Pedido de movimiento relativo a la camara, de largo <= 1. */
  get move(): { side: number; forward: number } {
    if (this.stick) {
      const dx = this.stick.x - this.stick.originX;
      const dy = this.stick.y - this.stick.originY;
      const len = Math.hypot(dx, dy);
      if (len < STICK_DEAD) return { side: 0, forward: 0 };
      const k = Math.min(len, STICK_RANGE) / len / STICK_RANGE;
      return { side: dx * k, forward: -dy * k };
    }
    const has = (...codes: string[]): number => (codes.some((c) => this.keys.has(c)) ? 1 : 0);
    const side = has("KeyD", "ArrowRight") - has("KeyA", "ArrowLeft");
    const forward = has("KeyW", "ArrowUp") - has("KeyS", "ArrowDown");
    const len = Math.hypot(side, forward);
    return len > 1 ? { side: side / len, forward: forward / len } : { side, forward };
  }

  get turn(): number {
    return this.turnButton + (this.keys.has("KeyQ") ? 1 : 0) - (this.keys.has("KeyE") ? 1 : 0);
  }

  setTurn(dir: number): void {
    this.turnButton = dir;
  }

  requestJump(): void {
    this.jumpPending = true;
  }

  consumeJump(): boolean {
    const j = this.jumpPending;
    this.jumpPending = false;
    return j;
  }

  get stickView(): StickView | null {
    return this.stick;
  }

  /** Hay un gesto de ese tipo en curso. */
  doing(kind: "stroke" | "orbit"): boolean {
    for (const f of this.fingers.values()) if (f.kind === kind) return true;
    return false;
  }

  /** Corta todo gesto en curso: cambio de fase, pestaña en segundo plano. */
  private release(): void {
    this.keys.clear();
    this.stick = null;
    this.pinch = null;
    this.jumpPending = false;
    this.turnButton = 0;
    this.mouseDrag = null;
    this.clearHold();
    for (const f of this.fingers.values()) this.finish(f, true);
    this.fingers.clear();
    this.on.aim(false);
  }

  // ---------- Teclado ----------

  private onKeyDown = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "Space" || e.code === "Tab" || e.code.startsWith("Arrow")) e.preventDefault();
    if (e.repeat || this.keys.has(e.code)) return;
    this.keys.add(e.code);
    if (this.mode !== "off") this.on.key(e.code);
  };

  // ---------- Dedos y mouse (menos el mouse al buscar) ----------

  private onDown = (e: PointerEvent): void => {
    const touch = e.pointerType !== "mouse";
    // Corta los eventos de mouse que el navegador inventa despues de un toque.
    if (touch) {
      e.preventDefault();
      this.hover = null;
    }
    if (this.mode === "off" || (!touch && this.mode === "seek")) return;
    const x = e.clientX;
    const y = e.clientY;

    if (touch && !this.stick && this.stickZone(x, y)) {
      this.stick = { id: e.pointerId, originX: x, originY: y, x, y };
      return;
    }
    if (this.mode === "seek") {
      this.fingers.set(e.pointerId, finger(e, touch, "look"));
      return;
    }

    if (!touch) {
      if (this.fingers.size > 0) return;
      this.canvas.setPointerCapture(e.pointerId);
      const kind = e.button !== 0 ? "orbit" : this.first(x, y, touch);
      this.fingers.set(e.pointerId, finger(e, touch, kind));
      if (kind === "stroke") this.on.strokeStart(x, y);
      return;
    }

    const active = [...this.fingers.values()].filter((f) => f.kind !== "dead");
    if (active.length === 1 && !this.pinch) {
      this.startPinch(active[0], finger(e, touch, "dead"));
      return;
    }
    if (active.length > 0 || this.pinch) {
      this.fingers.set(e.pointerId, finger(e, touch, "dead"));
      return;
    }
    const f = finger(e, touch, this.first(x, y, touch));
    this.fingers.set(e.pointerId, f);
    if (f.kind === "stroke") this.on.strokeStart(x, y);
    else if (this.mode === "paint" && f.kind === "pending") {
      this.clearHold();
      this.holdTimer = window.setTimeout(() => {
        if (f.kind !== "pending") return;
        f.kind = "loupe";
        this.on.loupe(f.x, f.y, "open");
      }, LOUPE_HOLD_MS);
    }
  };

  /** Que es el gesto segun donde arranca. */
  private first(x: number, y: number, touch: boolean): FingerKind {
    return (this.mode === "paint" && this.on.touchBody(x, y, touch)) || "pending";
  }

  private startPinch(a: Finger, b: Finger): void {
    this.clearHold();
    if (a.kind === "stroke") this.on.strokeEnd(performance.now() - a.t0 < PINCH_MS);
    else if (a.kind === "press") this.on.pressEnd(false);
    else if (a.kind === "loupe") this.on.loupe(a.x, a.y, "cancel");
    a.kind = "dead";
    this.fingers.set(b.id, b);
    this.pinch = {
      a: a.id,
      b: b.id,
      dist: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)),
      cx: (a.x + b.x) / 2,
      cy: (a.y + b.y) / 2,
    };
  }

  private onMove = (e: PointerEvent): void => {
    if (this.stick?.id === e.pointerId) {
      this.stick.x = e.clientX;
      this.stick.y = e.clientY;
      return;
    }
    if (e.pointerType === "mouse") this.hover = { x: e.clientX, y: e.clientY };
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x;
    const dy = e.clientY - f.y;
    f.x = e.clientX;
    f.y = e.clientY;
    const slop = f.kind === "press" && f.touch ? PRESS_SLOP : DRAG_SLOP;
    if (!f.moved && Math.hypot(f.x - f.x0, f.y - f.y0) > slop) f.moved = true;

    if (this.pinch && (e.pointerId === this.pinch.a || e.pointerId === this.pinch.b)) {
      this.movePinch();
      return;
    }
    switch (f.kind) {
      case "stroke":
        // El dedo manda varios puntos por cuadro: se pinta por todos.
        for (const p of points(e)) this.on.strokeMove(p.clientX, p.clientY);
        break;
      case "loupe":
        this.on.loupe(f.x, f.y, "move");
        break;
      case "press":
      case "pending":
        if (!f.moved) break;
        if (f.kind === "press") this.on.pressEnd(false);
        this.clearHold();
        f.kind = "orbit";
        this.on.look(f.x - f.x0, f.y - f.y0, f.touch);
        break;
      case "orbit":
        this.on.look(dx, dy, f.touch);
        break;
      case "look":
        // El temblor de un toque corto no mueve la mira.
        if (f.moved) this.on.look(dx, dy, f.touch);
        break;
    }
  };

  private movePinch(): void {
    const p = this.pinch!;
    const a = this.fingers.get(p.a);
    const b = this.fingers.get(p.b);
    if (!a || !b) return;
    const dist = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y));
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    this.on.zoom(p.dist / dist);
    this.on.look(cx - p.cx, cy - p.cy, true);
    p.dist = dist;
    p.cx = cx;
    p.cy = cy;
  }

  private onUp = (e: PointerEvent): void => {
    if (this.stick?.id === e.pointerId) {
      this.stick = null;
      return;
    }
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    this.fingers.delete(e.pointerId);
    if (this.pinch && (e.pointerId === this.pinch.a || e.pointerId === this.pinch.b)) {
      // El dedo que queda no hace nada hasta levantarse: soltar un pellizco no copia un color.
      this.pinch = null;
      return;
    }
    this.finish(f, false);
  };

  private onCancel = (e: PointerEvent): void => {
    if (this.stick?.id === e.pointerId) this.stick = null;
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    this.fingers.delete(e.pointerId);
    this.pinch = null;
    this.finish(f, true);
  };

  private finish(f: Finger, cancelled: boolean): void {
    this.clearHold();
    switch (f.kind) {
      case "stroke":
        this.on.strokeEnd(false);
        break;
      case "press":
        this.on.pressEnd(!cancelled);
        break;
      case "loupe":
        this.on.loupe(f.x, f.y, cancelled ? "cancel" : "pick");
        break;
      case "pending":
        if (!cancelled && !f.moved) this.on.tap(f.x, f.y, f.touch);
        break;
      case "look":
        if (!cancelled && !f.moved && performance.now() - f.t0 <= TAP_MAX_MS) this.on.tap(f.x, f.y, f.touch);
        break;
    }
    f.kind = "dead";
  }

  private clearHold(): void {
    if (this.holdTimer !== null) window.clearTimeout(this.holdTimer);
    this.holdTimer = null;
  }

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    if (this.mode === "paint" || this.mode === "watch") this.on.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0035));
  };

  // ---------- Mouse al buscar ----------

  private onMouseDown = (e: MouseEvent): void => {
    if (this.mode !== "seek") return;
    e.preventDefault();
    if (this.locked) {
      if (e.button === 0) this.on.tap(window.innerWidth / 2, window.innerHeight / 2, false);
      else this.on.aim(true);
      return;
    }
    if (e.button !== 0) {
      this.on.aim(true);
      return;
    }
    if (this.lockDenied || !this.canvas.requestPointerLock) {
      this.mouseDrag = { x: e.clientX, y: e.clientY, moved: false, t0: performance.now() };
      return;
    }
    // Segun el navegador devuelve una promesa o nada; en los dos casos puede negarse.
    const asked = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
    asked?.catch?.(this.onLockError);
  };

  /** Recien soltado con Escape, Chrome niega el pedido un segundo y pico: con otro clic anda. */
  private onLockError = (): void => {
    if (performance.now() - this.freedAt > 2500) this.lockDenied = true;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.mode !== "seek") return;
    if (this.locked) {
      // Chrome a veces manda un salto enorme al capturar el mouse.
      if (Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300) this.on.look(e.movementX, e.movementY, false);
      return;
    }
    const d = this.mouseDrag;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) <= DRAG_SLOP) return;
    d.moved = true;
    d.x = e.clientX;
    d.y = e.clientY;
    this.on.look(dx, dy, false);
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (this.mode !== "seek") return;
    if (e.button !== 0) {
      this.on.aim(false);
      return;
    }
    const d = this.mouseDrag;
    this.mouseDrag = null;
    if (d && !d.moved && performance.now() - d.t0 <= TAP_MAX_MS * 1.5) this.on.tap(e.clientX, e.clientY, false);
  };
}

function finger(e: PointerEvent, touch: boolean, kind: FingerKind): Finger {
  return { id: e.pointerId, touch, kind, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: false };
}

function points(e: PointerEvent): PointerEvent[] {
  const list = e.getCoalescedEvents?.() ?? [];
  return list.length > 0 ? list : [e];
}
