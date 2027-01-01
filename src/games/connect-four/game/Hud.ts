import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import { BoardView } from "./BoardView";
import { RESULT_HOLD_MS } from "./constants";
import { discCanvas, titleCanvas } from "./disc";
import { COLS, type Cell, type Player } from "./logic";
import { SoundEffects } from "./SoundEffects";

/** Tipografia del titulo de la caja (la misma pila que `--toy-display` en el CSS). */
const TITLE_FONT = 'ui-rounded, "Arial Rounded MT Bold", "Arial Black", "Trebuchet MS", system-ui, sans-serif';

/** Ancho desde el que los carteles entran al costado del boton "menu". */
const WIDE = 900;

export interface RenderOptions {
  /** Linea ganadora a resaltar, o null. */
  winningLine?: readonly number[] | null;
  /** Segundos que se mira el tablero terminado antes de que se abra la traba. */
  releaseAfter?: number;
}

/** Entrada del marcador por jugador (modo sala). */
export interface PlayerPanelEntry {
  player: string;
  colorIdx: number;
  isTurn: boolean;
  isMe: boolean;
}

function el(tag: string, className: string): HTMLDivElement {
  const node = document.createElement(tag) as HTMLDivElement;
  node.className = className;
  return node;
}

/** DOM del juego: carteles, botones de columna y pantallas. El tablero lo dibuja `BoardView`. */
export class Hud {
  private readonly container: HTMLElement;
  private readonly leaderboard = new LeaderboardPanel();
  private readonly view = new BoardView({
    land: (player, speed) => SoundEffects.playLand(player, speed),
    table: (player, speed) => SoundEffects.playTable(player, speed),
    release: () => SoundEffects.playRelease(),
  });

  private readonly hudBar = el("div", "hud-bar hidden");
  private readonly scoreEl = el("div", "hud-bar__score");
  private readonly statusEl = el("div", "hud-bar__status");
  private readonly statusText = el("span", "hud-bar__status-text");
  private readonly bestEl = el("div", "hud-bar__best");

  private readonly playersPanel = el("div", "players-panel hidden");
  private readonly boardEl = el("div", "c4-board is-locked");
  private readonly columns: HTMLButtonElement[] = [];

  private readonly overlayEl = el("div", "overlay");
  private readonly titleEl = el("div", "overlay__title");
  private readonly subtitleEl = el("div", "overlay__subtitle");
  private readonly scoreLineEl = el("div", "overlay__score");
  private readonly hintEl = el("div", "overlay__hint");
  private readonly countdownEl = el("div", "countdown");

  private roomMode = false;
  /** Lo que llego mientras se retiene un resultado (lo ultimo de cada tipo), o null. */
  private held: Map<string, () => void> | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    // Las fichas del DOM (titulo, carteles, cuenta) salen del mismo dibujo que las del tablero.
    for (const p of [0, 1] as const) {
      container.style.setProperty(`--disc-${p}`, `url(${discCanvas(p, 30, 2).toDataURL()})`);
      container.style.setProperty(`--blank-${p}`, `url(${discCanvas(p, 110, 2, true).toDataURL()})`);
    }
    this.buildMarkup();
    window.addEventListener("resize", this.layout);
    this.layout();
  }

  private buildMarkup(): void {
    this.statusEl.append(el("span", "hud-bar__disc"), this.statusText);
    this.statusEl.setAttribute("role", "status");
    this.hudBar.append(this.scoreEl, this.statusEl, this.bestEl);

    for (let c = 0; c < COLS; c++) {
      const column = document.createElement("button");
      column.type = "button";
      column.className = "c4-col";
      column.dataset.col = String(c);
      column.setAttribute("aria-label", `Columna ${c + 1}`);
      this.columns.push(column);
      this.boardEl.append(column);
    }

    const lid = el("div", "overlay__lid");
    lid.append(this.titleEl);
    const body = el("div", "overlay__body");
    body.append(this.subtitleEl, this.scoreLineEl, this.hintEl);
    this.leaderboard.mount(body);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("connect-four").follow(this.leaderboard);
    this.leaderboard.clear();
    const box = el("div", "overlay__box");
    box.append(lid, body);
    this.overlayEl.append(box);

    this.container.append(
      this.view.canvas,
      this.boardEl,
      this.hudBar,
      this.playersPanel,
      this.overlayEl,
      this.countdownEl,
    );
  }

  /** Reparte la pantalla entre los carteles y el juguete, y calza los botones encima. */
  private readonly layout = (): void => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) return;
    // En monitores grandes los carteles van un 30% mas grandes (ver style.css).
    const big = w >= 1600 && h >= 950 ? 1.3 : 1;
    const top = (w < WIDE ? 102 : this.roomMode ? 98 : 70) * big;
    const L = this.view.resize(w, h, top, this.roomMode ? 54 * big : w < WIDE ? 6 : 34);
    const y = L.y - L.c;
    this.boardEl.style.left = `${L.x}px`;
    this.boardEl.style.top = `${y}px`;
    this.boardEl.style.width = `${L.pw}px`;
    this.boardEl.style.height = `${L.baseY + L.baseH - y}px`;
  };

  get overlay(): HTMLDivElement {
    return this.overlayEl;
  }

  /** Registra el handler de clic de cada columna (recibe su indice 0..COLS-1). */
  bindColumns(onPress: (col: number) => void): void {
    this.columns.forEach((column, c) => {
      column.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        onPress(c);
      });
      column.addEventListener("pointerenter", () => this.view.setHover(c));
      column.addEventListener("pointerleave", () => this.view.setHover(null));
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

  // ---------- Tablero ----------

  /** Dibuja el estado actual del tablero (fichas + linea ganadora). */
  renderBoard(cells: Cell[], opts: RenderOptions = {}): void {
    if (this.later("board", () => this.renderBoard(cells, opts))) return;
    this.view.show(cells, opts.winningLine ?? null, opts.releaseAfter ?? 1);
  }

  /** Habilita o bloquea los clics del tablero (bloqueado fuera del turno propio). */
  setInteractive(enabled: boolean): void {
    this.boardEl.classList.toggle("is-locked", !enabled);
  }

  /** Jugador cuya ficha fantasma se muestra sobre la columna elegida, o null. */
  setPreviewColor(colorIdx: number | null): void {
    this.view.setPreview(colorIdx as Player | null);
  }

  // ---------- Carteles ----------

  setScore(text: string): void {
    if (this.later("score", () => this.setScore(text))) return;
    this.scoreEl.textContent = text;
  }

  /** `player` pone su ficha al lado del texto: de quien es el turno (o quien gano). */
  setStatus(text: string, mine = false, player: Player | null = null): void {
    if (this.later("status", () => this.setStatus(text, mine, player))) return;
    this.statusText.textContent = text;
    this.statusEl.classList.toggle("is-mine", mine);
    this.statusEl.classList.toggle("is-blank", text === "");
    if (player === null) delete this.statusEl.dataset.player;
    else this.statusEl.dataset.player = String(player);
  }

  setBest(text: string): void {
    if (this.later("best", () => this.setBest(text))) return;
    this.bestEl.textContent = text;
  }

  // ---------- Marcador de sala ----------

  showPlayers(entries: PlayerPanelEntry[] | null): void {
    if (this.later("players", () => this.showPlayers(entries))) return;
    this.playersPanel.classList.toggle("hidden", !entries);
    if (!entries) return;
    this.playersPanel.textContent = "";
    for (const entry of entries) {
      const chip = el("div", "player-chip");
      chip.classList.toggle("is-turn", entry.isTurn);
      chip.dataset.player = String(entry.colorIdx);
      const name = el("span", "player-chip__name");
      name.textContent = entry.isMe ? `${entry.player} (vos)` : entry.player;
      chip.append(el("span", "player-chip__mark"), name);
      this.playersPanel.append(chip);
    }
  }

  // ---------- Pantallas ----------

  showStart(best: number | null, roomMode: boolean): void {
    this.roomMode = roomMode;
    this.container.classList.toggle("is-room", roomMode);
    this.layout();
    this.overlayEl.classList.remove("hidden");
    this.hudBar.classList.add("hidden");
    this.playersPanel.classList.add("hidden");

    const title = titleCanvas(TITLE_FONT);
    title.setAttribute("role", "img");
    title.setAttribute("aria-label", "Conecta 4");
    this.titleEl.replaceChildren(title);
    this.subtitleEl.textContent = roomMode
      ? "Soltá fichas por turnos y alineá 4 en fila, columna o diagonal antes que tu rival."
      : "Alineá 4 fichas contra una IA difícil: fila, columna o diagonal. Cada victoria suma a tu racha.";

    const showBest = !roomMode && best !== null;
    this.scoreLineEl.style.display = showBest ? "" : "none";
    if (showBest) this.setScoreLine("Mejor racha", best);

    this.hintEl.textContent = "Presioná ENTER o tocá para empezar";
    this.leaderboard.clear();
  }

  /** Fin del modo solo: la racha lograda y su mejor marca. */
  showGameOver(streak: number, isNewBest: boolean, best: number): void {
    this.overlayEl.classList.remove("hidden");
    this.hudBar.classList.add("hidden");

    this.titleEl.textContent = isNewBest && streak > 0 ? "¡Nuevo récord!" : "Perdiste";
    this.subtitleEl.textContent = "La IA no perdona: cuidá las diagonales para llegar más lejos.";

    this.scoreLineEl.style.display = "";
    this.setScoreLine("Racha", streak);

    this.hintEl.textContent = `Mejor racha: ${best}. ENTER o tocá para jugar de nuevo`;
  }

  private setScoreLine(label: string, value: number): void {
    const text = el("span", "overlay__score-label");
    text.textContent = label;
    const num = el("span", "overlay__score-disc");
    num.textContent = String(value);
    this.scoreLineEl.replaceChildren(text, num);
  }

  /** Ranking global (mayor racha = mejor) al terminar el modo solo. */
  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  hideOverlay(): void {
    this.overlayEl.classList.add("hidden");
    this.hudBar.classList.remove("hidden");
  }

  /** Cada numero de la cuenta es una ficha grande, roja y amarilla por turnos. */
  showCountdown(text: string | null): void {
    if (text === null) {
      this.countdownEl.classList.remove("is-shown");
      this.countdownEl.textContent = "";
      return;
    }
    if (this.countdownEl.textContent === text) return;
    const disc = el("span", "countdown__disc");
    disc.dataset.player = text === "2" || text === "YA" ? "1" : "0";
    disc.textContent = text;
    this.countdownEl.replaceChildren(disc);
    this.countdownEl.classList.remove("is-shown");
    void this.countdownEl.offsetWidth; // reflow para reiniciar la animacion
    this.countdownEl.classList.add("is-shown");
  }
}
