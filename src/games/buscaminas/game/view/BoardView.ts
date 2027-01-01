import type { Board } from "../sim/Board";
import {
  CELL_MAX,
  CELL_MIN_MOUSE,
  CELL_MIN_TOUCH,
  LONG_PRESS_MS,
  TAP_SLOP_PX,
} from "../constants";

export interface BoardCallbacks {
  /** Clic o toque corto sobre una casilla (cerrada o un numero ya abierto). */
  onPrimary(i: number, touch: boolean): void;
  /** Clic derecho, o dejar apretado con el dedo. */
  onFlag(i: number): void;
  /** Hay una casilla apretada: la carita se asusta. */
  onPressing(pressing: boolean): void;
  /** El mouse paso por esta casilla (la F marca ahi). */
  onHover(i: number): void;
}

/** Lo que se destapa cuando se pierde. */
export interface Explosion {
  boom: number;
  /** Minas ya descubiertas. */
  shown: ReadonlySet<number>;
  /** Marcar las banderas que no tenian mina. */
  showWrong: boolean;
}

/**
 * El tablero: una casilla por `<div>` y todo el input por delegacion. Solo toca las
 * casillas cuya clase cambio, asi redibujar un Experto entero es barato.
 *
 * Con el dedo, el tablero que no entra se desplaza con el scroll del navegador: cuando el
 * navegador decide que el gesto es un arrastre manda `pointercancel`, que aca anula la
 * casilla apretada. Por eso mover el tablero nunca abre nada.
 */
export class BoardView {
  /** El marco hundido, que es tambien el area con scroll. */
  readonly root = document.createElement("div");
  private readonly grid = document.createElement("div");
  private cells: HTMLDivElement[] = [];
  private classes: string[] = [];
  private board: Board | null = null;
  private cellSize = CELL_MAX;

  private explosion: Explosion | null = null;
  private cursor: number | null = null;
  private enabled = false;

  /** Gesto en curso. */
  private press: { id: number; i: number; x: number; y: number; touch: boolean } | null = null;
  private longPress = 0;

  private readonly cb: BoardCallbacks;

  constructor(cb: BoardCallbacks) {
    this.cb = cb;
    this.root.className = "field";
    this.grid.className = "field__grid";
    this.root.append(this.grid);

    this.grid.addEventListener("pointerdown", this.onDown);
    this.grid.addEventListener("pointermove", this.onMove);
    this.grid.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("pointerup", this.onUp);
    window.addEventListener("pointercancel", this.onCancel);
  }

  setBoard(board: Board): void {
    this.board = board;
    this.explosion = null;
    this.cursor = null;
    this.endPress();
    this.grid.style.setProperty("--cols", String(board.cols));
    this.cells = Array.from({ length: board.size }, () => document.createElement("div"));
    this.classes = new Array<string>(board.size).fill("");
    this.grid.replaceChildren(...this.cells);
    this.root.scrollTo(0, 0);
    this.render();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.endPress();
  }

  /** Elige el lado de la casilla segun el lugar que hay (en px, para el tablero entero). */
  fit(width: number, height: number): void {
    if (!this.board) return;
    const min = matchMedia("(pointer: coarse)").matches ? CELL_MIN_TOUCH : CELL_MIN_MOUSE;
    const room = Math.floor(Math.min(width / this.board.cols, height / this.board.rows));
    this.cellSize = Math.max(min, Math.min(CELL_MAX, room));
    // Cada "pixel" del dibujo mide una cantidad entera de pixeles reales: si no, las
    // patas de un numero salen unas mas gordas que otras.
    const dpr = window.devicePixelRatio || 1;
    const unit = Math.max(1, Math.round((this.cellSize / 15) * dpr)) / dpr;
    this.grid.style.setProperty("--cell", `${this.cellSize}px`);
    this.grid.style.setProperty("--unit", `${unit}px`);
  }

  setExplosion(explosion: Explosion | null): void {
    this.explosion = explosion;
    this.render();
  }

  /** Cursor del teclado; null lo esconde. */
  setCursor(i: number | null): void {
    this.cursor = i;
    this.render();
    if (i !== null) this.cells[i]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  /** Deja una casilla a la vista en el medio (la zona inicial de una sala). */
  centerOn(i: number): void {
    this.cells[i]?.scrollIntoView({ block: "center", inline: "center" });
  }

  render(): void {
    const board = this.board;
    if (!board) return;
    const pressed = this.pressedCells(board);
    for (let i = 0; i < board.size; i++) {
      let cls = this.cellClass(board, i, pressed);
      if (i === this.cursor) cls += " is-cursor";
      if (cls === this.classes[i]) continue;
      this.classes[i] = cls;
      this.cells[i].className = cls;
    }
  }

  private cellClass(board: Board, i: number, pressed: ReadonlySet<number>): string {
    const boom = this.explosion;
    if (boom) {
      if (i === boom.boom) return "cell is-open has-mine is-boom";
      if (boom.shown.has(i)) return "cell is-open has-mine";
      if (boom.showWrong && board.flag[i] && !board.mine[i]) return "cell is-open has-mine is-wrong";
    }
    if (board.open[i]) return board.count[i] > 0 ? `cell is-open n${board.count[i]}` : "cell is-open";
    if (board.flag[i]) return "cell has-flag";
    return pressed.has(i) ? "cell is-open" : "cell";
  }

  /** La casilla apretada se hunde; sobre un numero se hunden las vecinas cerradas. */
  private pressedCells(board: Board): ReadonlySet<number> {
    const i = this.press?.i;
    if (i === undefined || i < 0) return new Set();
    return new Set(board.open[i] ? board.neighbors[i] : [i]);
  }

  private indexAt(e: PointerEvent): number {
    if (!this.board) return -1;
    const rect = this.grid.getBoundingClientRect();
    const c = Math.floor((e.clientX - rect.left) / this.cellSize);
    const r = Math.floor((e.clientY - rect.top) / this.cellSize);
    if (c < 0 || r < 0 || c >= this.board.cols || r >= this.board.rows) return -1;
    return r * this.board.cols + c;
  }

  private onDown = (e: PointerEvent): void => {
    if (!this.enabled || this.press) return;
    const i = this.indexAt(e);
    if (i < 0) return;
    const touch = e.pointerType !== "mouse";
    if (!touch && e.button === 2) {
      this.cb.onFlag(i);
      return;
    }
    if (!touch && e.button !== 0) return;

    this.press = { id: e.pointerId, i, x: e.clientX, y: e.clientY, touch };
    if (touch) {
      this.longPress = window.setTimeout(() => {
        this.endPress();
        navigator.vibrate?.(15);
        this.cb.onFlag(i);
      }, LONG_PRESS_MS);
    } else {
      // Asi se entera si el mouse se va del tablero con el boton apretado.
      this.grid.setPointerCapture(e.pointerId);
    }
    this.cb.onPressing(true);
    this.render();
  };

  private onMove = (e: PointerEvent): void => {
    const press = this.press;
    if (!press) {
      if (this.enabled && e.pointerType === "mouse") {
        const i = this.indexAt(e);
        if (i >= 0) this.cb.onHover(i);
      }
      return;
    }
    if (press.id !== e.pointerId) return;
    if (press.touch) {
      // Con el dedo no se "resbala" a la casilla de al lado: moverse es arrepentirse.
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP_PX) this.endPress();
      return;
    }
    const i = this.indexAt(e);
    if (i === press.i) return;
    press.i = i;
    this.render();
  };

  private onUp = (e: PointerEvent): void => {
    const press = this.press;
    if (!press || press.id !== e.pointerId) return;
    // Con el mouse vale donde se suelta: salirse del tablero antes de soltar cancela.
    const i = press.touch ? press.i : this.indexAt(e);
    this.endPress();
    if (i >= 0) this.cb.onPrimary(i, press.touch);
  };

  private onCancel = (e: PointerEvent): void => {
    if (this.press?.id === e.pointerId) this.endPress();
  };

  private endPress(): void {
    window.clearTimeout(this.longPress);
    if (!this.press) return;
    this.press = null;
    this.cb.onPressing(false);
    this.render();
  }
}
