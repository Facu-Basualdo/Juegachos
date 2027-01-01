import { HowToPanel } from "../../../shared/HowToPanel";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { formatClock } from "../../../shared/scoring";
import { encodeTime, LEVEL_IDS, LEVELS, type Level, type LevelId } from "../rules";
import { BEST_KEY_PREFIX, GAME_ID, TAP_SLOP_PX } from "./constants";
import type { Board } from "./sim/Board";
import { BoardView, type BoardCallbacks } from "./view/BoardView";
import { Led } from "./view/Led";
import { FLAG_SVG, installPixels, MINE_SVG, type FaceMood } from "./view/pixels";

export interface HudCallbacks extends BoardCallbacks {
  /** Toque en el cartel de inicio o de fin (fuera de los controles). */
  onStart(): void;
  /** La carita: partida nueva. */
  onRestart(): void;
  /** Volver a la pantalla de inicio a elegir nivel. */
  onMenu(): void;
  onLevel(level: LevelId): void;
}

export interface Result {
  level: Level;
  outcome: "won" | "lost" | "timeout";
  seconds: number;
  cleared: number;
  /** Donde estaba la mina pisada, contando desde 1. */
  boomAt?: { row: number; col: number };
  newBest: boolean;
}

/** Lugar que ocupan los bordes de la ventana y del marco hundido alrededor del tablero. */
const WINDOW_EDGES = 26;

const SPADE_SVG =
  `<svg viewBox="0 0 10 10" shape-rendering="crispEdges"><path fill="#000080" d="M7 0h3v3h-1v1h-1v1h-1v-1h-1v-1h-1v-1h1v-1h1z"/>` +
  `<path fill="#808000" d="M5 4h1v1h-1v1h-1v1h-1v-1h1v-1h1z"/><path fill="#808080" d="M1 5h2v2h2v2h-1v1h-3v-1h-1v-3h1z"/></svg>`;

export class Hud {
  readonly board: BoardView;
  private readonly leaderboard = new LeaderboardPanel();
  private readonly minesLed = new Led();
  private readonly timeLed = new Led();
  private readonly countdownLed = new Led("led--big");

  private readonly desktop: HTMLElement;
  private readonly win: HTMLElement;
  private readonly winTitle: HTMLElement;
  private readonly face: HTMLButtonElement;
  private readonly tools: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly dialog: HTMLElement;
  private readonly dialogTitle: HTMLElement;
  private readonly message: HTMLElement;
  private readonly levels: HTMLElement;
  private readonly playButton: HTMLButtonElement;
  private readonly hint: HTMLElement;
  private readonly countdown: HTMLElement;
  private readonly clock: HTMLElement;

  private flagMode = false;
  private level: LevelId = "facil";

  private readonly cb: HudCallbacks;

  constructor(container: HTMLElement, cb: HudCallbacks) {
    this.cb = cb;
    installPixels(document.documentElement);
    container.innerHTML = `
      <main class="desktop">
        <section class="win game-win" hidden>
          <header class="win__bar">
            <span class="win__icon">${MINE_SVG}</span>
            <span class="win__title"></span>
            <button type="button" class="win__close" data-menu aria-label="Cerrar la partida">
              <svg viewBox="0 0 8 7" shape-rendering="crispEdges" aria-hidden="true"><path d="M0 0h2v1h1v1h2v-1h1v-1h2v1h-1v1h-1v1h-1v1h1v1h1v1h1v1h-2v-1h-1v-1h-2v1h-1v1h-2v-1h1v-1h1v-1h1v-1h-1v-1h-1v-1h-1z"/></svg>
            </button>
          </header>
          <div class="panel">
            <span class="panel__led" data-led="mines"></span>
            <button type="button" class="face" aria-label="Partida nueva"><span></span></button>
            <span class="panel__led" data-led="time"></span>
          </div>
          <div class="tools" role="group" aria-label="Qué hace el toque">
            <button type="button" class="btn tool" data-tool="open"><span class="tool__icon">${SPADE_SVG}</span>Abrir</button>
            <button type="button" class="btn tool" data-tool="flag"><span class="tool__icon">${FLAG_SVG}</span>Bandera</button>
          </div>
        </section>
      </main>
      <footer class="taskbar">
        <button type="button" class="btn taskbar__start" data-menu>
          <span class="taskbar__logo" aria-hidden="true"><i></i><i></i><i></i><i></i></span>Inicio
        </button>
        <span class="taskbar__task" aria-hidden="true"><span class="win__icon">${MINE_SVG}</span>Buscaminas</span>
        <span class="taskbar__clock" aria-hidden="true"></span>
      </footer>
      <div class="overlay">
        <section class="win dialog">
          <header class="win__bar">
            <span class="win__icon">${MINE_SVG}</span>
            <h1 class="win__title"></h1>
          </header>
          <div class="dialog__body">
            <div class="message"></div>
            <fieldset class="levels"><legend>Nivel</legend></fieldset>
            <div class="dialog__buttons">
              <button type="button" class="btn btn--default" data-play></button>
              <button type="button" class="btn" data-menu>Cambiar nivel</button>
            </div>
            <p class="overlay__hint"></p>
          </div>
        </section>
      </div>
      <div class="countdown" hidden><span class="countdown__text" aria-live="assertive"></span></div>`;

    const q = <T extends HTMLElement>(sel: string): T => container.querySelector<T>(sel)!;
    this.desktop = q(".desktop");
    this.win = q(".game-win");
    this.winTitle = q(".game-win .win__title");
    this.face = q(".face");
    this.tools = q(".tools");
    this.overlay = q(".overlay");
    this.dialog = q(".dialog");
    this.dialogTitle = q(".dialog .win__title");
    this.message = q(".message");
    this.levels = q(".levels");
    this.playButton = q("[data-play]");
    this.hint = q(".overlay__hint");
    this.countdown = q(".countdown");
    this.clock = q(".taskbar__clock");

    q('[data-led="mines"]').append(this.minesLed.root);
    q('[data-led="time"]').append(this.timeLed.root);
    this.countdown.append(this.countdownLed.root);

    this.board = new BoardView(cb);
    this.tools.before(this.board.root);

    this.leaderboard.mount(q(".dialog__body"));
    new HowToPanel(GAME_ID).follow(this.leaderboard);

    this.buildLevels();
    this.bind(container);
    this.setFlagMode(false);
    this.updateClock();
    window.setInterval(() => this.updateClock(), 5000);
  }

  // ---------- Pantallas ----------

  showStart(level: LevelId): void {
    this.level = level;
    this.win.hidden = true;
    dropFocus();
    this.overlay.hidden = false;
    this.dialog.dataset.screen = "start";
    this.dialogTitle.textContent = "Buscaminas";
    this.message.textContent =
      "Abrí todas las casillas sin pisar una mina. Siempre se puede resolver pensando: nunca hace falta adivinar.";
    this.playButton.textContent = "Jugar";
    this.hint.textContent = "Tocá la pantalla o presioná ENTER para empezar";
    this.syncLevels();
    this.leaderboard.clear();
    this.overlay.scrollTo(0, 0);
  }

  showResult(result: Result): void {
    this.overlay.hidden = false;
    this.dialog.dataset.screen = result.outcome === "won" ? "won" : "lost";
    this.dialogTitle.textContent =
      result.outcome === "won" ? `${result.level.name}: tablero despejado` : "Buscaminas";
    this.message.replaceChildren(...this.resultLines(result));
    this.playButton.textContent = "Jugar de nuevo";
    this.hint.textContent = "Tocá la pantalla o presioná ENTER para volver a jugar";
    this.overlay.scrollTo(0, 0);
  }

  /** Con puntaje lo registra; sin puntaje (se perdio) muestra el ranking del nivel. */
  showRanking(level: LevelId, score?: number): void {
    void this.leaderboard.render(GAME_ID, { variant: level, score });
  }

  showBoard(board: Board, level: Level): void {
    this.overlay.hidden = true;
    this.win.hidden = false;
    dropFocus();
    this.winTitle.textContent = `Buscaminas - ${level.name}`;
    this.board.setBoard(board);
    this.setFlagMode(false);
    this.fit();
  }

  showCountdown(text: string | null): void {
    this.countdown.hidden = text === null;
    if (text === null) return;
    this.countdownLed.setText(text);
    this.countdown.querySelector(".countdown__text")!.textContent = text;
    this.countdown.classList.remove("is-shown");
    void this.countdown.offsetWidth; // reinicia la animacion
    this.countdown.classList.add("is-shown");
  }

  /** En sala no hay nivel para elegir ni partida nueva: una sola por ronda. */
  lockForRoom(): void {
    this.desktop.parentElement!.classList.add("in-room");
    for (const el of this.desktop.parentElement!.querySelectorAll<HTMLButtonElement>("[data-menu]")) {
      el.disabled = true;
    }
    this.face.disabled = true;
  }

  // ---------- Durante la partida ----------

  setMines(n: number): void {
    this.minesLed.setNumber(n);
  }

  setTime(seconds: number): void {
    this.timeLed.setNumber(seconds);
  }

  setFace(mood: FaceMood): void {
    this.face.dataset.mood = mood;
  }

  get touchPlacesFlags(): boolean {
    return this.flagMode;
  }

  private setFlagMode(on: boolean): void {
    this.flagMode = on;
    for (const btn of this.tools.querySelectorAll<HTMLButtonElement>("[data-tool]")) {
      btn.setAttribute("aria-pressed", String((btn.dataset.tool === "flag") === on));
    }
  }

  fit = (): void => {
    if (this.win.hidden) return;
    const style = getComputedStyle(this.desktop);
    const px = (v: string): number => parseFloat(v) || 0;
    const outer = (el: HTMLElement): number => {
      const s = getComputedStyle(el);
      return s.display === "none" ? 0 : el.offsetHeight + px(s.marginTop) + px(s.marginBottom);
    };
    const chrome =
      outer(this.win.querySelector<HTMLElement>(".win__bar")!) +
      outer(this.win.querySelector<HTMLElement>(".panel")!) +
      outer(this.tools) +
      WINDOW_EDGES;
    this.board.fit(
      this.desktop.clientWidth - px(style.paddingLeft) - px(style.paddingRight) - WINDOW_EDGES,
      this.desktop.clientHeight - px(style.paddingTop) - px(style.paddingBottom) - chrome,
    );
  };

  // ---------- Armado ----------

  private bind(container: HTMLElement): void {
    window.addEventListener("resize", this.fit);

    // La pantalla de inicio / fin arranca con un toque en cualquier lado. Se decide al
    // soltar y no al apoyar: el cartel puede ser mas alto que el celu y desplazarlo con
    // el dedo no tiene que largar la partida. El ranking corta sus propios pointerdown.
    let down: { id: number; x: number; y: number } | null = null;
    this.overlay.addEventListener("pointerdown", (e) => {
      const control = (e.target as HTMLElement).closest("button, .levels");
      down = control || e.button !== 0 ? null : { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    this.overlay.addEventListener("pointercancel", () => (down = null));
    this.overlay.addEventListener("pointerup", (e) => {
      const tap =
        down?.id === e.pointerId &&
        Math.hypot(e.clientX - down.x, e.clientY - down.y) <= TAP_SLOP_PX;
      down = null;
      if (tap) this.cb.onStart();
    });

    this.playButton.addEventListener("click", () => this.cb.onStart());
    this.face.addEventListener("click", () => this.cb.onRestart());
    for (const el of container.querySelectorAll("[data-menu]")) {
      el.addEventListener("click", () => this.cb.onMenu());
    }
    this.tools.addEventListener("click", (e) => {
      const tool = (e.target as HTMLElement).closest<HTMLElement>("[data-tool]")?.dataset.tool;
      if (tool) this.setFlagMode(tool === "flag");
    });
    // Un boton con foco se quedaria con el espacio y el Enter de la partida.
    for (const btn of container.querySelectorAll<HTMLButtonElement>(".game-win button, .taskbar button")) {
      btn.tabIndex = -1;
      btn.addEventListener("pointerdown", (e) => e.preventDefault());
    }
  }

  private buildLevels(): void {
    for (const id of LEVEL_IDS) {
      const level = LEVELS[id];
      const row = document.createElement("label");
      row.className = "level";
      row.innerHTML =
        `<input type="radio" name="level" value="${id}" /><span class="level__name">${level.name}</span>` +
        `<span class="level__size">${level.cols}x${level.rows}, ${level.mines} minas</span>` +
        `<span class="level__best"></span>`;
      row.querySelector("input")!.addEventListener("change", () => {
        this.level = id;
        this.cb.onLevel(id);
      });
      this.levels.append(row);
    }
  }

  private syncLevels(): void {
    for (const row of this.levels.querySelectorAll<HTMLElement>(".level")) {
      const input = row.querySelector("input")!;
      const best = loadBest(input.value as LevelId);
      input.checked = input.value === this.level;
      row.querySelector(".level__best")!.textContent =
        best === null ? "sin récord" : formatClock(encodeTime(best));
    }
  }

  private resultLines(r: Result): HTMLElement[] {
    const line = (cls: string, text: string): HTMLElement => {
      const p = document.createElement("p");
      p.className = cls;
      p.textContent = text;
      return p;
    };
    if (r.outcome === "won") {
      const best = loadBest(r.level.id);
      return [
        line("message__big", formatClock(encodeTime(r.seconds))),
        line(
          "message__text",
          r.newBest || best === null
            ? "Nuevo récord personal."
            : `Tu récord: ${formatClock(encodeTime(best))}.`,
        ),
      ];
    }
    const stats = `Despejaste el ${Math.floor(r.cleared * 100)}% en ${formatClock(encodeTime(r.seconds))}.`;
    if (r.outcome === "timeout") return [line("message__text", "Se terminó el tiempo."), line("message__text", stats)];
    return [
      line("message__text", "Este programa efectuó una operación no válida y se cerró."),
      line("message__text", `Mina en la fila ${r.boomAt!.row}, columna ${r.boomAt!.col}. ${stats}`),
    ];
  }

  private updateClock(): void {
    this.clock.textContent = new Date().toLocaleTimeString("es-AR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  }
}

/**
 * El boton que se acaba de tocar queda con el foco aunque desaparezca con su pantalla, y
 * el Enter siguiente iria a el en vez de arrancar la partida.
 */
function dropFocus(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

export function loadBest(level: LevelId): number | null {
  const n = parseFloat(localStorage.getItem(BEST_KEY_PREFIX + level) ?? "");
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Guarda la marca si mejora la anterior; devuelve si fue record. */
export function saveBest(level: LevelId, seconds: number): boolean {
  const best = loadBest(level);
  if (best !== null && best <= seconds) return false;
  localStorage.setItem(BEST_KEY_PREFIX + level, String(seconds));
  return true;
}
