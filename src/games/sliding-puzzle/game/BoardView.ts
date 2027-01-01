import { CLACK_MS, SLIDE_MS } from "./constants";
import { paintFrame, paintMortar } from "./patio";
import { paintPanel } from "./panelArt";
import { artLayer, numberLayer, sprigLayer } from "./tileArt";

/** Fracción del ancho total que ocupa la madera de cada lado. */
const FRAME = 0.052;

interface TileView {
  root: HTMLDivElement;
  body: HTMLDivElement;
  row: number;
  col: number;
}

/** Devuelve true si el juego tomó el toque (estaba en partida). */
export type CellHandler = (row: number, col: number) => boolean;

/**
 * El panel de azulejos: marco, lecho de mezcla y fichas. Solo dibuja y anima lo que la
 * grilla del juego ya resolvió; el toque se mapea por celda sobre el tablero entero, así
 * una ficha a mitad de camino nunca frena la jugada siguiente.
 */
export class BoardView {
  readonly root = document.createElement("div");
  private readonly frame = document.createElement("canvas");
  private readonly board = document.createElement("div");
  private readonly mortar = document.createElement("canvas");
  private readonly tiles = new Map<number, TileView>();
  private readonly home: HTMLElement;
  private readonly reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  private size = 0;
  private onCell: CellHandler | null = null;
  private missing: HTMLDivElement | null = null;
  private first = true;

  constructor(home: HTMLElement) {
    this.home = home;
    this.root.className = "puzzle-frame hidden";
    this.root.style.setProperty("--frame", String(FRAME));
    this.frame.className = "puzzle-frame__wood";
    this.board.className = "puzzle-board";
    this.mortar.className = "puzzle-board__mortar";
    this.root.append(this.frame, this.board);
    home.append(this.root);
    this.board.addEventListener("pointerdown", this.onPointerDown);
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 || !this.onCell) return;
    const rect = this.board.getBoundingClientRect();
    const col = Math.floor(((e.clientX - rect.left) / rect.width) * this.size);
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * this.size);
    if (row < 0 || row >= this.size || col < 0 || col >= this.size) return;
    // Sin esto, el toque que gana seguiría hasta el container y arrancaría otra partida.
    if (this.onCell(row, col)) {
      e.stopPropagation();
      e.preventDefault();
    }
  };

  show(visible: boolean): void {
    this.root.classList.toggle("hidden", !visible);
  }

  setup(size: number, onCell: CellHandler): void {
    this.undock();
    this.size = size;
    this.onCell = onCell;
    this.first = true;
    this.tiles.clear();
    this.board.replaceChildren(this.mortar);
    this.board.style.setProperty("--grid-size", String(size));
    this.root.classList.remove("is-complete");

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const outer = Math.round((this.root.clientWidth || 360) * dpr);
    const inner = outer * (1 - FRAME * 2);
    const tilePx = Math.round(inner / size);
    paintFrame(this.frame, outer, outer * FRAME);
    paintMortar(this.mortar, Math.round(inner), size);
    const panel = paintPanel(size, tilePx * size);
    const sprig = sprigLayer(tilePx);

    for (let value = 1; value <= size * size; value++) {
      const row = Math.floor((value - 1) / size);
      const col = (value - 1) % size;
      const root = document.createElement("div");
      root.className = "puzzle-tile";
      root.dataset.value = String(value);
      const body = document.createElement("div");
      body.className = "puzzle-tile-inner";
      body.append(artLayer(panel, size, row, col, tilePx));
      if (value === size * size) {
        // La pieza que falta: entra recién cuando el panel queda ordenado.
        root.classList.add("is-missing");
        root.style.setProperty("--x", String(col));
        root.style.setProperty("--y", String(row));
        this.missing = root;
      } else {
        const own = document.createElement("canvas");
        own.width = own.height = tilePx;
        own.className = "tile-sprig";
        own.getContext("2d")!.drawImage(sprig, 0, 0);
        body.append(numberLayer(value, tilePx), own);
        this.tiles.set(value, { root, body, row: -1, col: -1 });
      }
      const gloss = document.createElement("div");
      gloss.className = "tile-gloss";
      body.append(gloss);
      root.append(body);
      this.board.append(root);
    }
  }

  /** Lleva cada ficha a su celda. Devuelve cuántas se movieron y si alguna quedó asentada. */
  render(grid: number[][]): { moved: number; seated: boolean } {
    let moved = 0;
    let seated = false;
    let emptyRow = 0;
    let emptyCol = 0;
    grid.forEach((cells, r) => {
      const c = cells.indexOf(0);
      if (c >= 0) {
        emptyRow = r;
        emptyCol = c;
      }
    });
    grid.forEach((cells, row) =>
      cells.forEach((value, col) => {
        const tile = this.tiles.get(value);
        if (!tile) return;
        tile.root.classList.toggle("is-movable", (row === emptyRow) !== (col === emptyCol));
        const correct = value === row * this.size + col + 1;
        tile.root.classList.toggle("is-correct", correct);
        if (tile.row === row && tile.col === col) return;
        const dx = Math.sign(col - tile.col);
        const dy = Math.sign(row - tile.row);
        tile.row = row;
        tile.col = col;
        tile.root.style.setProperty("--x", String(col));
        tile.root.style.setProperty("--y", String(row));
        if (this.first) return;
        moved++;
        if (correct) seated = true;
        this.knock(tile.body, dx, dy);
      }),
    );
    this.first = false;
    return { moved, seated };
  }

  /** El golpe de llegada: un retroceso de un pelo contra la dirección de marcha. */
  private knock(body: HTMLElement, dx: number, dy: number): void {
    if (this.reduced.matches) return;
    body.animate(
      [
        { translate: "0 0", offset: 0 },
        { translate: "0 0", offset: 0.02 },
        { translate: `${-dx * 1.8}% ${-dy * 1.8}%`, offset: 0.45 },
        { translate: "0 0", offset: 1 },
      ],
      { duration: SLIDE_MS * 0.75, delay: CLACK_MS, easing: "ease-out" },
    );
  }

  /** Toque a una ficha trabada: tiembla en el lugar, sin consumir nada. */
  reject(row: number, col: number): void {
    for (const t of this.tiles.values()) {
      if (t.row !== row || t.col !== col) continue;
      t.body.animate([{ translate: "0 0" }, { translate: "-2% 0" }, { translate: "2% 0" }, { translate: "-1% 0" }, { translate: "0 0" }], { duration: 170 });
      return;
    }
  }

  /** Cae la última pieza y los números se borran: queda el dibujo entero. */
  complete(): void {
    this.missing?.classList.remove("is-missing");
    this.root.classList.add("is-complete");
  }

  /** Cuelga el panel en la pantalla de resultados, viajando desde donde estaba. */
  dock(slot: HTMLElement): void {
    const from = this.root.getBoundingClientRect();
    slot.append(this.root);
    const to = this.root.getBoundingClientRect();
    if (this.reduced.matches || !to.width || !from.width) return;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    this.root.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})` }, { transform: "none" }], {
      duration: 620,
      easing: "cubic-bezier(0.3, 0, 0.15, 1)",
    });
  }

  undock(): void {
    if (this.root.parentElement !== this.home) this.home.append(this.root);
  }
}
