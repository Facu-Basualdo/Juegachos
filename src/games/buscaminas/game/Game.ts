import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";
import { elapsedSince, loadRoomRun, saveRoomRun } from "../../../shared/room/roomRun";
import {
  encodeTime,
  encodeUnfinished,
  LEVELS,
  ROOM_LEVEL,
  type Level,
  type LevelId,
} from "../rules";
import {
  COUNTDOWN_LABELS,
  COUNTDOWN_STEP,
  DEADLINE_MARGIN_MS,
  GAME_ID,
  LOSS_PAUSE,
  MAX_DT,
  MAX_TRIES,
  REVEAL_TIME,
  WIN_PAUSE,
} from "./constants";
import { Hud, saveBest, type Result } from "./Hud";
import { SoundEffects } from "./SoundEffects";
import { Board, type OpenResult } from "./sim/Board";
import { generate, hashSeed, seededRng } from "./sim/generate";

/** `ending`: ya se gano o se perdio y el tablero queda a la vista un momento. */
type State = "ready" | "countdown" | "playing" | "ending" | "over";

type Ending = Pick<Result, "outcome" | "seconds"> & { boom: number | null };

/** Partida de sala guardada para sobrevivir un F5 (ver roomRun.ts). */
interface SavedRun {
  mines: number[];
  open: number[];
  flags: number[];
  /** Epoch ms del arranque: el tiempo se recalcula contra el reloj de pared. */
  startedAt: number;
  /** Ya termino: recargar no regala otro intento. */
  ending: Ending | null;
}

export class Game {
  private readonly hud: Hud;
  private readonly room: RoomMode | null;
  private state: State = "ready";
  private level: Level = LEVELS.facil;
  private board = this.emptyBoard();

  private elapsed = 0;
  /** El reloj corre: en solo desde la primera casilla, en sala desde el YA. */
  private running = false;
  /** Epoch ms del arranque; solo manda en sala. */
  private startedAt = 0;

  private countdownTime = 0;
  private lastCountdownIndex = -1;

  private ending: Ending | null = null;
  private endingTime = 0;
  /** Minas a destapar al perder, de la mas cercana a la mas lejana. */
  private revealOrder: number[] = [];
  private revealed = 0;

  private cursor = 0;
  private cursorShown = false;
  private lastTime = performance.now();

  constructor(container: HTMLElement) {
    this.hud = new Hud(container, {
      onStart: () => this.tryStart(),
      onRestart: () => this.restart(),
      onMenu: () => this.openMenu(),
      onLevel: (id) => this.setLevel(id),
      onPrimary: (i, touch) => {
        this.moveCursor(i, false);
        if (touch && this.hud.touchPlacesFlags && !this.board.open[i]) this.toggleFlag(i);
        else this.openCell(i);
      },
      onFlag: (i) => {
        this.moveCursor(i, false);
        this.toggleFlag(i);
      },
      onPressing: (pressing) => {
        if (this.state === "playing") this.hud.setFace(pressing ? "oh" : "smile");
      },
      onHover: (i) => {
        if (i !== this.cursor || this.cursorShown) this.moveCursor(i, false);
      },
    });

    this.room = initRoomMode(GAME_ID, {
      // Solo se usa si la pagina quedo dormida al vencer el reloj: lo normal es que el
      // juego se corte solo un instante antes (ver `update`).
      getScore: () => encodeUnfinished(this.board.cleared),
      onStart: () => this.beginCountdown(),
    });
    if (this.room) {
      this.level = LEVELS[ROOM_LEVEL];
      this.hud.lockForRoom();
    }
    this.hud.showStart(this.level.id);

    window.addEventListener("keydown", this.onKeyDown);
    requestAnimationFrame(this.tick);
  }

  // ---------- Arranque ----------

  private setLevel(id: LevelId): void {
    if (!this.room) this.level = LEVELS[id];
  }

  private tryStart(): void {
    if (this.state === "ready" || (this.state === "over" && !this.room)) this.beginCountdown();
  }

  private restart(): void {
    if (!this.room && this.state !== "countdown") this.beginCountdown();
  }

  private openMenu(): void {
    if (this.room) return;
    this.state = "ready";
    this.hud.showCountdown(null);
    this.hud.showStart(this.level.id);
  }

  private beginCountdown(): void {
    if (this.room && this.resumeSavedRun()) return;
    this.prepareBoard();
    this.state = "countdown";
    this.countdownTime = 0;
    this.lastCountdownIndex = -1;
  }

  private prepareBoard(): void {
    this.board = this.emptyBoard();
    this.elapsed = 0;
    this.running = false;
    this.ending = null;
    this.cursor = Math.floor(this.board.rows / 2) * this.board.cols + Math.floor(this.board.cols / 2);
    this.cursorShown = false;
    this.hud.showBoard(this.board, this.level);
    this.hud.board.setEnabled(false);
    this.hud.setFace("smile");
    this.hud.setMines(this.board.minesLeft);
    this.hud.setTime(0);
  }

  /** En una pantalla parada el Experto va parado (16x30): es el mismo tablero girado. */
  private emptyBoard(): Board {
    const { cols, rows, mines } = this.level;
    const turned = cols > rows && window.innerHeight > window.innerWidth;
    return turned ? new Board(rows, cols, mines) : new Board(cols, rows, mines);
  }

  private beginPlay(): void {
    this.hud.showCountdown(null);
    this.state = "playing";
    this.hud.board.setEnabled(true);
    if (!this.room) return;

    // En sala todos tienen el mismo tablero con la misma zona ya abierta: si cada uno
    // eligiera donde empezar, les tocarian tableros distintos.
    this.startedAt = Date.now();
    this.running = true;
    const start = this.plantRoomBoard(this.room);
    this.board.openAt(start);
    this.refresh();
    this.hud.board.centerOn(start);
    this.saveRun();
  }

  /**
   * La semilla incluye el reloj de la ronda ademas del codigo y el numero: la revancha
   * vuelve a ser la ronda 1, y sin eso repetiria el tablero.
   */
  private plantRoomBoard(room: RoomMode): number {
    const { cols, rows, mineTotal } = this.board;
    const clock = room.deadline()?.getTime() ?? 0;
    const rng = seededRng(hashSeed(`${room.code}:${room.round()}:${clock}`));
    const row = 1 + Math.floor(rng() * (rows - 2));
    const col = 1 + Math.floor(rng() * (cols - 2));
    const start = row * cols + col;
    this.board.plant(generate(cols, rows, mineTotal, start, rng, MAX_TRIES).mines);
    return start;
  }

  // ---------- Jugadas ----------

  private openCell(i: number): void {
    if (this.state !== "playing" || this.board.flag[i]) return;
    if (!this.board.planted) {
      const { cols, rows, mineTotal } = this.board;
      this.board.plant(generate(cols, rows, mineTotal, i, Math.random, MAX_TRIES).mines);
      this.running = true;
    }
    this.applyOpen(this.board.open[i] ? this.board.openAround(i) : this.board.openAt(i));
  }

  private applyOpen({ opened, boom }: OpenResult): void {
    if (opened === 0 && boom === null) return;
    if (boom !== null) {
      this.finish({ outcome: "lost", seconds: this.currentTime(), boom });
      return;
    }
    if (this.board.solved) {
      this.finish({ outcome: "won", seconds: this.currentTime(), boom: null });
      return;
    }
    SoundEffects.playOpen(opened);
    this.refresh();
    this.saveRun();
  }

  private toggleFlag(i: number): void {
    if (this.state !== "playing" || !this.board.toggleFlag(i)) return;
    SoundEffects.playFlag(this.board.flag[i]);
    this.refresh();
    this.saveRun();
  }

  private refresh(): void {
    this.hud.board.render();
    this.hud.setMines(this.board.minesLeft);
  }

  // ---------- Final ----------

  private finish(ending: Ending): void {
    this.state = "ending";
    this.ending = ending;
    this.endingTime = 0;
    this.running = false;
    this.elapsed = ending.seconds;
    this.hud.setTime(ending.seconds);
    this.hud.board.setEnabled(false);
    this.hud.board.setCursor(null);
    this.saveRun();

    if (ending.outcome === "won") {
      // Como el original: al ganar se marcan solas las minas que faltaban.
      for (let i = 0; i < this.board.size; i++) this.board.flag[i] = this.board.mine[i];
      SoundEffects.playWin();
      this.hud.setFace("cool");
      this.refresh();
      return;
    }

    this.hud.setFace("dead");
    if (ending.boom === null) return;
    SoundEffects.playBoom();
    navigator.vibrate?.(180);
    this.revealOrder = this.minesByDistance(ending.boom);
    this.revealed = -1;
    this.revealMines(0);
  }

  private minesByDistance(from: number): number[] {
    const { cols, size, mine, flag } = this.board;
    const distance = (i: number): number =>
      Math.hypot((i % cols) - (from % cols), Math.floor(i / cols) - Math.floor(from / cols));
    const out: number[] = [];
    for (let i = 0; i < size; i++) if (mine[i] && !flag[i] && i !== from) out.push(i);
    return out.sort((a, b) => distance(a) - distance(b));
  }

  private revealMines(progress: number): void {
    const n = Math.floor(this.revealOrder.length * Math.min(1, progress));
    if (n === this.revealed && progress < 1) return;
    this.revealed = n;
    this.hud.board.setExplosion({
      boom: this.ending!.boom!,
      shown: new Set(this.revealOrder.slice(0, n)),
      showWrong: progress >= 1,
    });
  }

  private updateEnding(dt: number): void {
    const ending = this.ending!;
    const before = this.endingTime;
    this.endingTime += dt;
    if (ending.boom !== null && before < REVEAL_TIME) this.revealMines(this.endingTime / REVEAL_TIME);
    const wait = ending.boom !== null ? REVEAL_TIME + LOSS_PAUSE : ending.outcome === "won" ? WIN_PAUSE : 0;
    if (this.endingTime >= wait) this.showResult(ending);
  }

  private showResult({ outcome, seconds, boom }: Ending): void {
    this.state = "over";
    const won = outcome === "won";
    const level = this.level.id;
    const { cols, cleared } = this.board;
    const newBest = won && saveBest(level, seconds);
    this.hud.showResult({
      level: this.level,
      outcome,
      seconds,
      cleared,
      boomAt: boom === null ? undefined : { row: Math.floor(boom / cols) + 1, col: (boom % cols) + 1 },
      newBest,
    });

    // Al ranking global solo van tableros despejados.
    if (this.room) {
      const score = won ? encodeTime(seconds) : encodeUnfinished(cleared);
      this.room.reportScore(score, { variant: level, ranked: won });
    } else {
      this.hud.showRanking(level, won ? encodeTime(seconds) : undefined);
    }
  }

  // ---------- F5 en sala ----------

  private saveRun(): void {
    if (!this.room) return;
    const list = (flags: readonly boolean[]): number[] => flags.flatMap((on, i) => (on ? [i] : []));
    const run: SavedRun = {
      mines: list(this.board.mine),
      open: list(this.board.open),
      flags: list(this.board.flag),
      startedAt: this.startedAt,
      ending: this.ending,
    };
    saveRoomRun(this.room, GAME_ID, run);
  }

  private resumeSavedRun(): boolean {
    const saved = loadRoomRun<SavedRun>(this.room!, GAME_ID);
    if (!saved || saved.mines?.length !== this.level.mines || !Number.isFinite(saved.startedAt)) {
      return false;
    }
    this.prepareBoard();
    this.board.plant(saved.mines);
    this.board.restore(saved.open, saved.flags);
    this.startedAt = saved.startedAt;
    this.state = "playing";
    if (saved.ending) {
      this.finish(saved.ending);
      return true;
    }
    this.running = true;
    this.hud.board.setEnabled(true);
    this.refresh();
    return true;
  }

  // ---------- Teclado ----------

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLTextAreaElement) return;
    if (e.target instanceof HTMLInputElement && e.target.type !== "radio") return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (this.state === "ready" || this.state === "over") {
      // Con el foco en un boton, el Enter es de ese boton.
      if (e.key === "Enter" && !e.repeat && !(e.target instanceof HTMLButtonElement)) this.tryStart();
      return;
    }
    if (this.state !== "playing") return;

    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const step = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1] }[key];
    if (step) {
      e.preventDefault();
      const { cols, rows } = this.board;
      const col = Math.min(cols - 1, Math.max(0, (this.cursor % cols) + step[0]));
      const row = Math.min(rows - 1, Math.max(0, Math.floor(this.cursor / cols) + step[1]));
      this.moveCursor(row * cols + col, true);
    } else if (key === " " || key === "Enter") {
      e.preventDefault();
      if (!e.repeat) this.openCell(this.cursor);
    } else if (key === "f" && !e.repeat) {
      this.toggleFlag(this.cursor);
    }
  };

  private moveCursor(i: number, show: boolean): void {
    this.cursor = i;
    if (!show && !this.cursorShown) return;
    this.cursorShown = show;
    this.hud.board.setCursor(show ? i : null);
  }

  // ---------- Bucle ----------

  private currentTime(): number {
    return this.room ? elapsedSince(this.startedAt) : this.elapsed;
  }

  private tick = (now: number): void => {
    const real = (now - this.lastTime) / 1000;
    this.lastTime = now;
    this.update(Math.min(real, MAX_DT), real);
    requestAnimationFrame(this.tick);
  };

  private update(dt: number, real: number): void {
    switch (this.state) {
      case "countdown":
        this.updateCountdown(dt);
        break;
      case "playing": {
        if (!this.running) break;
        // Tiempo real y no el recortado: dejar la pestana de fondo no pausa el reloj.
        this.elapsed += real;
        this.hud.setTime(this.currentTime());
        const deadline = this.room?.deadline();
        if (deadline && Date.now() >= deadline.getTime() - DEADLINE_MARGIN_MS) {
          this.finish({ outcome: "timeout", seconds: this.currentTime(), boom: null });
        }
        break;
      }
      case "ending":
        this.updateEnding(dt);
        break;
      case "ready":
      case "over":
        break;
    }
  }

  private updateCountdown(dt: number): void {
    this.countdownTime += dt;
    const index = Math.floor(this.countdownTime / COUNTDOWN_STEP);
    if (index >= COUNTDOWN_LABELS.length) {
      this.beginPlay();
    } else if (index !== this.lastCountdownIndex) {
      this.lastCountdownIndex = index;
      SoundEffects.playCountdownTick();
      this.hud.showCountdown(COUNTDOWN_LABELS[index]);
    }
  }
}
