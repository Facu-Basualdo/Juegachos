import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import { ChalkBoard } from "./ChalkBoard";
import { ChalkText } from "./ChalkText";
import { CHALKS, RESULT_HOLD_MS, WHITE } from "./constants";
import { tally } from "./glyphs";
import type { Cell, Player } from "./logic";
import { textScale } from "./slate";
import { SoundEffects } from "./SoundEffects";

/** Ancho desde el que la racha y el record van a los costados de la cuadricula. */
const WIDE = 1000;
const [YELLOW, PINK] = CHALKS;

export interface RenderOptions {
  /** Casilla que esta por desaparecer (la ficha mas vieja del que va a jugar). */
  removable?: number | null;
  /** Linea ganadora a resaltar, o null. */
  winningLine?: readonly number[] | null;
  /** Segundos que se mira el tablero terminado antes de borrarlo. */
  sweepAfter?: number;
}

/** Entrada del marcador por jugador (modo sala). */
export interface PlayerPanelEntry {
  player: string;
  colorIdx: number;
  isTurn: boolean;
  isMe: boolean;
}

function el(className: string): HTMLDivElement {
  const node = document.createElement("div");
  node.className = className;
  return node;
}

/** DOM del juego: carteles de tiza, botones de casilla y pantallas. El pizarron es `ChalkBoard`. */
export class Hud {
  private readonly container: HTMLElement;
  private readonly leaderboard = new LeaderboardPanel();
  private readonly board = new ChalkBoard({
    strike: () => SoundEffects.playStrike(),
    wipe: () => SoundEffects.playRemove(),
    sweep: () => SoundEffects.playSweep(),
  });

  private readonly hudBar = el("hud-bar hidden");
  private readonly score = new ChalkText("hud-bar__score");
  private readonly tallyMarks = new ChalkText("hud-bar__tally");
  private readonly status = new ChalkText("hud-bar__status");
  private readonly best = new ChalkText("hud-bar__best");

  private readonly playersPanel = el("players-panel hidden");
  private readonly boardEl = el("ttt-board is-locked");
  private readonly cells: HTMLButtonElement[] = [];

  private readonly overlayEl = el("overlay");
  private readonly title = new ChalkText("overlay__title");
  private readonly subtitleEl = el("overlay__subtitle");
  private readonly scoreLine = new ChalkText("overlay__score");
  private readonly hintEl = el("overlay__hint");
  private readonly countdownEl = el("countdown");
  private readonly countdownText = new ChalkText("countdown__text");

  private roomMode = false;
  private wide = false;
  private scale = 1;
  /** Lo ultimo escrito en cada cartel, para reescribirlo al cambiar de tamano. */
  private readonly written = new Map<string, () => void>();
  /** Lo que llego mientras se retiene un resultado (lo ultimo de cada tipo), o null. */
  private held: Map<string, () => void> | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.buildMarkup();
    window.addEventListener("resize", this.layout);
    this.layout();
  }

  private buildMarkup(): void {
    this.status.root.setAttribute("role", "status");
    this.tallyMarks.root.setAttribute("aria-hidden", "true");
    this.hudBar.append(this.score.root, this.tallyMarks.root, this.status.root, this.best.root);

    for (let i = 0; i < 9; i++) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.dataset.cell = String(i);
      cell.setAttribute("aria-label", `Casilla ${i + 1}`);
      this.cells.push(cell);
      this.boardEl.append(cell);
    }

    const sheet = el("overlay__sheet");
    sheet.append(this.title.root, this.subtitleEl, this.scoreLine.root, this.hintEl);
    this.leaderboard.mount(sheet);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("tic-tac-toe").follow(this.leaderboard);
    this.leaderboard.clear();
    this.overlayEl.append(sheet);
    this.countdownEl.append(this.countdownText.root);

    this.container.append(
      this.board.canvas,
      this.boardEl,
      this.hudBar,
      this.playersPanel,
      this.overlayEl,
      this.countdownEl,
    );
  }

  /** Reparte la pantalla y calza los botones sobre la cuadricula dibujada. */
  private readonly layout = (): void => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    this.wide = w >= WIDE && w > h * 1.15;
    this.scale = textScale(w, h);
    this.container.classList.toggle("is-wide", this.wide);
    const L = this.board.resize(w, h, this.wide, this.roomMode);
    const side = L.cell * 3;
    Object.assign(this.boardEl.style, {
      left: `${L.gx}px`, top: `${L.gy}px`, width: `${side}px`, height: `${side}px`,
    });
    for (const [name, px] of [["f", L.f], ["gx", L.gx], ["gy", L.gy], ["side", side], ["tray", h - L.tray]] as const) {
      this.container.style.setProperty(`--${name}`, `${px}px`);
    }
    this.written.forEach((write) => write());
  };

  get overlay(): HTMLDivElement {
    return this.overlayEl;
  }

  /** Registra el handler de clic de cada casilla (recibe su indice 0-8). */
  bindCells(onPress: (index: number) => void): void {
    this.cells.forEach((cell, i) => {
      cell.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        onPress(i);
      });
      cell.addEventListener("pointerenter", () => this.board.setHover(i));
      cell.addEventListener("pointerleave", () => this.board.setHover(null));
    });
  }

  /**
   * Deja el tablero terminado y sus carteles a la vista un momento: lo que se dibuje
   * despues (la proxima mesa para mirar) espera. No frena la logica de la sala.
   */
  holdResult(): void {
    if (this.held) return;
    this.held = new Map();
    window.setTimeout(() => {
      const queue = this.held!;
      this.held = null;
      queue.forEach((paint) => paint());
    }, RESULT_HOLD_MS);
  }

  /** True si hay un resultado retenido: `paint` queda para despues. */
  private later(key: string, paint: () => void): boolean {
    this.held?.set(key, paint);
    return this.held !== null;
  }

  /** Escribe un cartel y lo recuerda para el proximo cambio de tamano. */
  private write(key: string, paint: () => void): void {
    this.written.set(key, paint);
    paint();
  }

  // ---------- Tablero ----------

  /** Dibuja el estado actual del tablero (marcas, ficha por eliminar, linea ganadora). */
  renderBoard(cells: Cell[], opts: RenderOptions = {}): void {
    if (this.later("board", () => this.renderBoard(cells, opts))) return;
    this.board.setGrid(true);
    this.board.show(cells, opts.removable ?? null, opts.winningLine ?? null, opts.sweepAfter ?? 1);
  }

  /** Habilita o bloquea los clics (bloqueado fuera del turno propio). `player` es quien juega. */
  setInteractive(enabled: boolean, player: Player = 0): void {
    this.boardEl.classList.toggle("is-locked", !enabled);
    this.board.setPreview(enabled ? player : null);
  }

  // ---------- Carteles ----------

  /** `streak` se anota ademas en palitos, si hay lugar al costado. */
  setScore(text: string, streak = 0): void {
    if (this.later("score", () => this.setScore(text, streak))) return;
    this.write("score", () => {
      this.score.set(text, { size: this.wide ? 24 * this.scale : 15, weight: 0.15, write: true });
      this.tallyMarks.set(this.wide ? tally(streak) : "", {
        size: 40 * this.scale, maxWidth: this.boardEl.offsetLeft * 0.62, color: YELLOW, weight: 0.09, write: true,
      });
    });
  }

  /** `player` pinta el cartel con la tiza de quien juega (o gano). */
  setStatus(text: string, mine = false, player: Player | null = null): void {
    if (this.later("status", () => this.setStatus(text, mine, player))) return;
    this.write("status", () => this.status.set(text, {
      size: this.wide ? 32 * this.scale : 25,
      maxWidth: this.container.clientWidth - 60,
      color: mine && player !== null ? CHALKS[player] : WHITE,
      underline: mine,
      weight: 0.15,
      write: true,
    }));
  }

  setBest(text: string): void {
    if (this.later("best", () => this.setBest(text))) return;
    this.write("best", () => this.best.set(text, { size: this.wide ? 24 * this.scale : 15, weight: 0.15, write: true }));
  }

  // ---------- Marcador de sala ----------

  showPlayers(entries: PlayerPanelEntry[] | null): void {
    if (this.later("players", () => this.showPlayers(entries))) return;
    this.playersPanel.classList.toggle("hidden", !entries);
    if (!entries) return;
    this.playersPanel.textContent = "";
    for (const entry of entries) {
      const chip = el("player-chip");
      chip.classList.toggle("is-turn", entry.isTurn);
      chip.style.setProperty("--player-color", CHALKS[entry.colorIdx]);
      const mark = new ChalkText("player-chip__mark");
      mark.set(entry.colorIdx === 0 ? "X" : "O", { size: 17, color: CHALKS[entry.colorIdx], weight: 0.16 });
      const name = el("player-chip__name");
      name.textContent = entry.isMe ? `${entry.player} (vos)` : entry.player;
      chip.append(mark.root, name);
      this.playersPanel.append(chip);
    }
  }

  // ---------- Pantallas ----------

  private showOverlay(): void {
    this.overlayEl.classList.remove("hidden");
    this.hudBar.classList.add("hidden");
    this.board.clear();
  }

  private writeTitle(text: string, colors: string[] | undefined, size: number): void {
    this.write("title", () => this.title.set(text, {
      size: this.wide ? size * this.scale : size * 0.72,
      maxWidth: Math.min(this.container.clientWidth - 64, 640 * this.scale),
      colors, weight: 0.13, write: true,
    }));
  }

  private writeScoreLine(text: string): void {
    this.write("scoreLine", () => this.scoreLine.set(text, {
      size: 26 * this.scale, maxWidth: this.container.clientWidth - 64, color: YELLOW, weight: 0.15, write: true,
    }));
  }

  showStart(best: number | null, roomMode: boolean): void {
    this.roomMode = roomMode;
    this.container.classList.toggle("is-room", roomMode);
    this.layout();
    this.showOverlay();
    this.playersPanel.classList.add("hidden");

    this.writeTitle("TA-TE-TI", [YELLOW, YELLOW, WHITE, WHITE, WHITE, WHITE, PINK, PINK], 92);
    this.subtitleEl.textContent = roomMode
      ? "Sin empates: al poner tu cuarta marca se borra la primera. Gana quien arma una línea de tres."
      : "Sin empates y contra una IA difícil: al poner tu cuarta marca se borra la primera. Cada victoria suma a tu racha.";
    this.writeScoreLine(!roomMode && best !== null ? `MEJOR RACHA: ${best}` : "");
    this.hintEl.textContent = "Presioná ENTER o tocá para empezar";
    this.leaderboard.clear();
  }

  /** Fin del modo solo: la racha lograda y su mejor marca. */
  showGameOver(streak: number, isNewBest: boolean, best: number): void {
    this.showOverlay();
    this.writeTitle(isNewBest && streak > 0 ? "¡NUEVO RÉCORD!" : "PERDISTE", undefined, 64);
    this.subtitleEl.textContent = "La IA no perdona: pensá las dobles amenazas para llegar más lejos.";
    this.writeScoreLine(`RACHA: ${streak}`);
    this.hintEl.textContent = `Mejor racha: ${best}. ENTER o tocá para jugar de nuevo`;
  }

  /** Ranking global (mayor racha = mejor) al terminar el modo solo. */
  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  hideOverlay(): void {
    this.overlayEl.classList.add("hidden");
    this.hudBar.classList.remove("hidden");
    this.board.setGrid(true);
  }

  showCountdown(text: string | null): void {
    if (text === null) {
      this.countdownEl.classList.remove("is-shown");
      this.countdownText.set("", { size: 1 });
      return;
    }
    if (this.countdownText.text === text) return;
    this.countdownText.set(text, { size: this.wide ? 190 * this.scale : 140, weight: 0.13, write: true });
    this.countdownEl.classList.remove("is-shown");
    void this.countdownEl.offsetWidth; // reflow para reiniciar la animacion
    this.countdownEl.classList.add("is-shown");
  }
}
