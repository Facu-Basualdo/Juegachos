import { BoardView, type CellHandler } from "./BoardView";
import { measure, paintText } from "./brush";
import { BEST_KEY_PREFIX, DEFAULT_GRID_SIZE, GRID_SIZES, REVEAL_MS } from "./constants";
import { paintPanel } from "./panelArt";
import { Patio } from "./patio";
import { letterTile } from "./tileArt";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** Chapa esmaltada del HUD: rótulo chico y valor grande. */
function plate(className: string, label: string): { root: HTMLDivElement; value: HTMLSpanElement } {
  const root = el("div", `plate ${className}`);
  const value = el("span", "plate__value");
  root.append(el("span", "plate__label", label), value);
  return { root, value };
}

export class Hud {
  private readonly container: HTMLElement;
  private readonly leaderboard = new LeaderboardPanel();
  private readonly board: BoardView;

  private readonly hudBar = el("div", "hud-bar hidden");
  private readonly movesPlate = plate("hud-bar__moves", "Movimientos");
  private readonly sizePlate = plate("hud-bar__size", "Panel");
  private readonly timePlate = plate("hud-bar__time", "Tiempo");

  private readonly overlayEl = el("div", "overlay");
  private readonly slotEl = el("div", "overlay__panel");
  private readonly titleEl = el("h1", "overlay__title");
  private readonly subtitleEl = el("p", "overlay__subtitle");
  private readonly statsLineEl = el("div", "overlay__score");
  private readonly ratingEl = el("div", "overlay__rating");
  private readonly sizeSelectorContainer = el("div", "overlay__size-selector");
  private readonly bestScoresEl = el("div", "overlay__bests");
  private readonly hintEl = el("div", "overlay__hint");

  private readonly countdownEl = el("div", "countdown");
  private readonly countdownCanvas = el("canvas", "countdown__brush");
  private readonly countdownText = el("span", "sr-only");

  private currentGridSize = DEFAULT_GRID_SIZE;
  private currentSizeCallback?: (size: number) => void;
  private revealTimer = 0;
  private shownMoves = "";
  private shownTime = "";

  constructor(container: HTMLElement) {
    this.container = container;
    new Patio(container);

    this.hudBar.append(this.movesPlate.root, this.sizePlate.root, this.timePlate.root);
    const wrapper = el("div", "board-wrapper");
    this.board = new BoardView(wrapper);

    const content = el("div", "overlay__content");
    content.append(
      this.titleEl,
      this.subtitleEl,
      this.statsLineEl,
      this.ratingEl,
      this.sizeSelectorContainer,
      this.bestScoresEl,
      this.hintEl,
    );
    this.leaderboard.mount(content);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("sliding-puzzle").follow(this.leaderboard);
    this.leaderboard.clear();
    this.overlayEl.append(this.slotEl, content);

    this.countdownCanvas.setAttribute("aria-hidden", "true");
    this.countdownEl.append(this.countdownCanvas, this.countdownText);
    this.container.append(this.hudBar, wrapper, this.overlayEl, this.countdownEl);
  }

  showStart(onSelectSize: (size: number) => void): void {
    this.currentSizeCallback = onSelectSize;
    this.overlayEl.classList.remove("hidden", "overlay--victory");
    this.hudBar.classList.add("hidden");
    this.board.show(false);

    this.titleEl.replaceChildren(...[..."NUMERIX"].map((ch, i) => letterTile(ch, 128, i)));
    this.titleEl.setAttribute("aria-label", "Numerix");
    this.subtitleEl.textContent = "Ordená los números y el panel vuelve a cerrar su dibujo.";
    this.statsLineEl.style.display = "none";
    this.ratingEl.style.display = "none";

    this.sizeSelectorContainer.style.display = "flex";
    this.sizeSelectorContainer.replaceChildren(...GRID_SIZES.map((size) => this.sizeButton(size)));

    this.updateBestScoreDisplay(this.currentGridSize);
    this.hintEl.textContent = "Tocá la pantalla o presioná ENTER para comenzar";
    this.leaderboard.clear();
  }

  /** Opción de tamaño: el panel terminado en miniatura, con sus juntas. */
  private sizeButton(size: number): HTMLButtonElement {
    const btn = el("button", "size-btn");
    btn.type = "button";
    const thumb = paintPanel(size, 184);
    const ctx = thumb.getContext("2d")!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.strokeStyle = "#8d8371";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 1; i < size; i++) {
      const p = (i * thumb.width) / size;
      ctx.moveTo(p, 0);
      ctx.lineTo(p, thumb.height);
      ctx.moveTo(0, p);
      ctx.lineTo(thumb.width, p);
    }
    ctx.stroke();
    thumb.className = "size-btn__thumb";
    btn.append(thumb, el("span", "size-btn__label", `${size}x${size}`));
    const active = size === this.currentGridSize;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
    btn.addEventListener("click", () => {
      this.currentGridSize = size;
      for (const b of this.sizeSelectorContainer.querySelectorAll(".size-btn")) {
        b.classList.toggle("active", b === btn);
        b.setAttribute("aria-pressed", String(b === btn));
      }
      this.updateBestScoreDisplay(size);
      this.currentSizeCallback?.(size);
    });
    return btn;
  }

  /** Muestra el ranking global (menos movimientos = mejor) por tamano de tablero. */
  showRanking(gameId: string, moves: number, size: number): void {
    void this.leaderboard.render(gameId, { score: moves, variant: String(size) });
  }

  private updateBestScoreDisplay(size: number): void {
    const moves = localStorage.getItem(`${BEST_KEY_PREFIX}${size}_moves`);
    const time = localStorage.getItem(`${BEST_KEY_PREFIX}${size}_time`);
    this.bestScoresEl.style.display = "block";
    this.bestScoresEl.textContent =
      moves && time
        ? `Tu récord en ${size}x${size}: ${parseInt(moves, 10)} movimientos, ${this.formatTime(parseFloat(time))}`
        : `Todavía no tenés récord en ${size}x${size}`;
  }

  showCountdown(text: string | null): void {
    if (text === null) {
      this.countdownEl.classList.remove("is-shown");
      this.countdownText.textContent = "";
      return;
    }
    if (this.countdownText.textContent === text) return;
    this.countdownText.textContent = text;
    this.paintCountdown(text);
    this.countdownEl.classList.remove("is-shown");
    // Force DOM reflow to restart animation
    void this.countdownEl.offsetWidth;
    this.countdownEl.classList.add("is-shown");
  }

  private paintCountdown(text: string): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const h = Math.min(window.innerWidth * 0.42, window.innerHeight * 0.34, 260);
    const pad = h * 0.3;
    const w = measure(text, h) + pad * 2;
    const c = this.countdownCanvas;
    c.width = Math.round(w * dpr);
    c.height = Math.round((h + pad * 2) * dpr);
    c.style.width = `${w}px`;
    c.style.height = `${h + pad * 2}px`;
    const ctx = c.getContext("2d")!;
    ctx.scale(dpr, dpr);
    paintText(ctx, text, w / 2, h / 2 + pad, h, { weight: 0.105, halo: h * 0.05 });
  }

  hideOverlay(): void {
    window.clearTimeout(this.revealTimer);
    this.overlayEl.classList.add("hidden");
    this.board.undock();
    this.board.show(true);
    this.hudBar.classList.remove("hidden");
  }

  setupBoard(size: number, onTileClick: CellHandler): void {
    this.board.setup(size, onTileClick);
    this.sizePlate.value.textContent = `${size}x${size}`;
    this.updateStats(0, 0);
  }

  renderBoard(grid: number[][]): { moved: number; seated: boolean } {
    return this.board.render(grid);
  }

  rejectTile(row: number, col: number): void {
    this.board.reject(row, col);
  }

  updateStats(moves: number, timeSeconds: number): void {
    const m = String(moves);
    const t = this.formatTime(timeSeconds);
    // Se llama en cada cuadro: el DOM se toca solo si cambió lo que se lee.
    if (m !== this.shownMoves) this.movesPlate.value.textContent = this.shownMoves = m;
    if (t !== this.shownTime) this.timePlate.value.textContent = this.shownTime = t;
  }

  showVictory(
    moves: number,
    timeSeconds: number,
    isNewBestMoves: boolean,
    isNewBestTime: boolean,
    bestMoves: number,
    bestTime: number,
    size: number,
  ): void {
    this.titleEl.textContent = isNewBestMoves || isNewBestTime ? "¡Nuevo récord!" : "¡Panel completo!";
    this.titleEl.removeAttribute("aria-label");
    this.subtitleEl.textContent = `Resolviste el rompecabezas de ${size}x${size}.`;

    this.statsLineEl.style.display = "";
    const time = plate("", "Tiempo");
    time.value.textContent = this.formatTime(timeSeconds);
    const count = plate("", "Movimientos");
    count.value.textContent = String(moves);
    this.statsLineEl.replaceChildren(time.root, count.root);

    this.ratingEl.style.display = "";
    this.ratingEl.textContent = this.getRatingLabel(moves, size);

    this.sizeSelectorContainer.style.display = "none";
    this.bestScoresEl.style.display = "block";
    this.bestScoresEl.textContent = `Tu récord en ${size}x${size}: ${bestMoves} movimientos, ${this.formatTime(bestTime)}`;
    this.hintEl.textContent = "Tocá la pantalla o presioná ENTER para volver a jugar";

    // Primero se ve el panel cerrar su dibujo; los resultados llegan después. No
    // bloquea nada: ENTER en el medio arranca otra partida y cancela el pase.
    this.board.complete();
    window.clearTimeout(this.revealTimer);
    this.revealTimer = window.setTimeout(() => {
      this.hudBar.classList.add("hidden");
      this.overlayEl.classList.remove("hidden");
      this.overlayEl.classList.add("overlay--victory");
      this.overlayEl.scrollTop = 0;
      this.board.dock(this.slotEl);
    }, REVEAL_MS);
  }

  private formatTime(totalSeconds: number): string {
    const mins = Math.floor(totalSeconds / 60);
    const secs = Math.floor(totalSeconds % 60);
    const pad = (num: number) => num.toString().padStart(2, "0");
    return `${pad(mins)}:${pad(secs)}`;
  }

  private getRatingLabel(moves: number, size: number): string {
    const scale = (size * size) / 16;
    if (moves < 40 * scale) return "Cerebro Galáctico";
    if (moves < 80 * scale) return "Maestro del Orden";
    if (moves < 150 * scale) return "Veloz";
    return "Paciente";
  }
}
