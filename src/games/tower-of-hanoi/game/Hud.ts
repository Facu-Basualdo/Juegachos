import { BEST_KEY_PREFIX, DISC_OPTIONS, DRAG_THRESHOLD, LACQUER, REVEAL_MS, optimalMoves } from "./constants";
import { Stage } from "./scene/Stage";
import { SoundEffects } from "./SoundEffects";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";

export interface DiscVoteView {
  /** Opciones de discos a votar. */
  options: number[];
  /** Votos por opcion. */
  counts: Record<number, number>;
  /** Mi voto actual, o null. */
  myVote: number | null;
  onVote: (discs: number) => void;
}

/** Devuelve true si el juego tomó el toque (estaba en partida). */
export type PegHandler = (peg: number) => boolean;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** Tablita grabada: rótulo chico y valor grande. */
function plaque(className: string, label: string): { root: HTMLDivElement; value: HTMLSpanElement } {
  const root = el("div", `plaque ${className}`);
  const value = el("span", "plaque__value");
  root.append(el("span", "plaque__label", label), value);
  return { root, value };
}

/** Torre en miniatura de `n` discos, con los colores de laca del juguete. */
function towerIcon(n: number): string {
  let discs = "";
  for (let size = 1; size <= n; size++) {
    const w = 12 + (size / 7) * 28;
    const y = 38 - (n - size + 1) * 5;
    discs += `<rect x="${24 - w / 2}" y="${y}" width="${w}" height="4.6" rx="1.8" fill="${LACQUER[size - 1]}" stroke="#2c1608" stroke-width="0.9"/>`;
  }
  return `<svg viewBox="0 0 48 44" aria-hidden="true"><path d="M24 ${34 - n * 5}V38" stroke="#8a5a2c" stroke-width="3" stroke-linecap="round"/>${discs}<rect x="2" y="38" width="44" height="4.5" rx="1.6" fill="#6b3f1e"/></svg>`;
}

export class Hud {
  private readonly container: HTMLElement;
  private readonly leaderboard = new LeaderboardPanel();
  private readonly stage: Stage;

  private readonly hudBar = el("div", "hud-bar hidden");
  private readonly movesPlaque = plaque("hud-bar__moves", "Movimientos");
  private readonly discsPlaque = plaque("hud-bar__discs", "Discos");
  private readonly timePlaque = plaque("hud-bar__time", "Tiempo");
  private readonly noticeEl = el("div", "notice");

  private readonly overlayEl = el("div", "overlay");
  private readonly sheetEl = el("div", "overlay__sheet");
  private readonly titleEl = el("h1", "overlay__title");
  private readonly subtitleEl = el("p", "overlay__subtitle");
  private readonly statsLineEl = el("div", "overlay__score");
  private readonly ratingEl = el("div", "overlay__rating");
  private readonly discSelectorContainer = el("div", "overlay__disc-selector");
  private readonly voteContainer = el("div", "overlay__vote");
  private readonly bestScoresEl = el("div", "overlay__bests");
  private readonly hintEl = el("div", "overlay__hint");
  private readonly countdownEl = el("div", "countdown");

  private currentDiscs = DISC_OPTIONS[0];
  private currentDiscCallback?: (discs: number) => void;
  private revealTimer = 0;
  private cheerTimer = 0;
  private noticeTimer = 0;
  private shownMoves = "";
  private shownTime = "";
  private firstRender = true;

  // --- Interaccion (clic-para-mover + arrastrar) ---
  private onPegClick?: PegHandler;
  /** Varilla con disco levantado (espejo del estado del juego, via renderBoard). */
  private selectedPeg: number | null = null;
  /** Gesto de arrastre en curso, o null. */
  private drag: { pointerId: number; fromPeg: number; grabX: number; grabY: number; moved: boolean } | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.stage = new Stage(container);
    this.stage.onLand = (size, speed) => SoundEffects.playDrop(size, speed);

    this.hudBar.append(this.movesPlaque.root, this.discsPlaque.root, this.timePlaque.root);
    this.noticeEl.setAttribute("role", "status");
    this.sheetEl.append(
      this.titleEl,
      this.subtitleEl,
      this.statsLineEl,
      this.ratingEl,
      this.discSelectorContainer,
      this.voteContainer,
      this.bestScoresEl,
      this.hintEl,
    );
    this.leaderboard.mount(this.sheetEl);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("tower-of-hanoi").follow(this.leaderboard);
    this.leaderboard.clear();
    this.overlayEl.append(this.sheetEl);
    this.container.append(this.hudBar, this.noticeEl, this.overlayEl, this.countdownEl);

    this.stage.canvas.addEventListener("pointerdown", this.handlePointerDown);
    // El puntero puede moverse/soltarse en cualquier lado: se escucha global.
    window.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
    window.addEventListener("pointercancel", this.handlePointerUp);
    window.addEventListener("resize", () => this.reframe(true));
    // La hoja cambia de alto (ranking, formulario): el juguete se acomoda al lugar libre.
    new ResizeObserver(() => this.reframe(false)).observe(this.sheetEl);
  }

  /** Un cuadro de la escena. Lo llama el bucle del juego. */
  frame(dt: number): void {
    this.stage.update(dt);
  }

  /** Reparte la pantalla entre el juguete y lo que haya de interfaz. */
  private reframe(snap: boolean): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const narrow = w <= 940;
    if (this.overlayEl.classList.contains("hidden")) {
      const top = narrow ? 132 : 112;
      const width = Math.min(w, 1180);
      this.stage.setFrame({ x: (w - width) / 2, y: top, w: width, h: h - top - (narrow ? h * 0.12 : 34) }, snap);
      return;
    }
    const sheet = this.sheetEl.getBoundingClientRect();
    if (!narrow) {
      const x = sheet.right + 24;
      this.stage.setFrame({ x, y: 70, w: w - x - 30, h: h - 120 }, snap);
    } else if (this.overlayEl.classList.contains("overlay--victory")) {
      this.stage.setFrame({ x: 24, y: 48, w: w - 48, h: Math.max(90, sheet.top + this.overlayEl.scrollTop - 56) }, snap);
    } else {
      const y = sheet.bottom + 6;
      this.stage.setFrame({ x: 14, y, w: w - 28, h: Math.max(110, h - y - 14) }, snap);
    }
  }

  private openOverlay(victory: boolean): void {
    this.overlayEl.classList.remove("hidden");
    this.overlayEl.classList.toggle("overlay--victory", victory);
    this.overlayEl.scrollTop = 0;
    this.hudBar.classList.add("hidden");
    this.notice(null);
    this.reframe(false);
  }

  /** Muestra la torre armada en la primera varilla, para el inicio y la votación. */
  private previewTower(discs: number): void {
    this.stage.setup(discs);
    const tower = Array.from({ length: discs }, (_, i) => discs - i);
    this.stage.render([tower, [], []], null, true);
    this.reframe(false);
  }

  showStart(onSelectDiscs: (discs: number) => void): void {
    this.currentDiscCallback = onSelectDiscs;
    this.titleEl.textContent = "Torres de Hanoi";
    this.subtitleEl.textContent = "Mové toda la torre a la varilla de bronce. Nunca apoyes un disco sobre otro más chico.";
    this.statsLineEl.style.display = "none";
    this.ratingEl.style.display = "none";
    this.voteContainer.style.display = "none";

    this.discSelectorContainer.style.display = "flex";
    this.discSelectorContainer.replaceChildren(
      ...DISC_OPTIONS.map((discs) => {
        const btn = el("button", "disc-btn");
        btn.type = "button";
        btn.innerHTML = `${towerIcon(discs)}<span>${discs}</span>`;
        btn.setAttribute("aria-label", `${discs} discos`);
        btn.addEventListener("click", () => {
          this.currentDiscs = discs;
          this.markSelected();
          this.updateBestScoreDisplay(discs);
          this.previewTower(discs);
          this.currentDiscCallback?.(discs);
        });
        return btn;
      }),
    );
    this.markSelected();

    this.updateBestScoreDisplay(this.currentDiscs);
    this.hintEl.textContent = "Elegí los discos y tocá la pantalla (o ENTER) para comenzar";
    this.leaderboard.clear();
    this.openOverlay(false);
    this.previewTower(this.currentDiscs);
    // Primera pantalla: la cámara ya nace encuadrada.
    this.reframe(true);
  }

  private markSelected(): void {
    this.discSelectorContainer.querySelectorAll(".disc-btn").forEach((b, i) => {
      const on = DISC_OPTIONS[i] === this.currentDiscs;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }

  /**
   * Votacion de discos del modo sala: reemplaza al selector solitario. Se
   * re-renderiza en cada refresco del estado compartido, actualizando los botones en el
   * lugar: rehacerlos se comia el clic que estaba a mitad de camino.
   */
  showDiscVote(view: DiscVoteView): void {
    this.titleEl.textContent = "¿Cuántos discos?";
    this.subtitleEl.textContent = "Voten los discos de esta ronda. Gana la mayoría; empate al azar.";
    this.statsLineEl.style.display = "none";
    this.ratingEl.style.display = "none";
    this.discSelectorContainer.style.display = "none";
    this.bestScoresEl.style.display = "none";
    this.leaderboard.clear();

    this.voteContainer.style.display = "flex";
    if (this.voteContainer.childElementCount !== view.options.length) {
      this.voteContainer.replaceChildren(
        ...view.options.map((discs) => {
          const btn = el("button", "vote-btn");
          btn.type = "button";
          btn.innerHTML = towerIcon(discs);
          btn.append(el("span", "vote-btn__label", `${discs} discos`), el("span", "vote-btn__count"));
          return btn;
        }),
      );
    }
    view.options.forEach((discs, i) => {
      const btn = this.voteContainer.children[i] as HTMLButtonElement;
      const mine = view.myVote === discs;
      const n = view.counts[discs] ?? 0;
      btn.classList.toggle("mine", mine);
      btn.setAttribute("aria-pressed", String(mine));
      btn.querySelector(".vote-btn__count")!.textContent = `${mine ? "tu voto · " : ""}${n === 1 ? "1 voto" : `${n} votos`}`;
      btn.onclick = () => view.onVote(discs);
    });
    this.hintEl.textContent = "Tocá una opción para votar";
    this.openOverlay(false);

    // El juguete muestra lo que va ganando (o lo que voté yo).
    const leader = view.options.reduce((a, b) => ((view.counts[b] ?? 0) > (view.counts[a] ?? 0) ? b : a));
    this.previewTower(view.myVote ?? leader);
  }

  /** Muestra el ranking global (menos movimientos = mejor) por cantidad de discos. */
  showRanking(gameId: string, encodedScore: number, discs: number): void {
    void this.leaderboard.render(gameId, { score: encodedScore, variant: String(discs) });
  }

  private setBests(discs: number, record: string): void {
    this.bestScoresEl.style.display = "block";
    this.bestScoresEl.replaceChildren(
      record,
      el("br", ""),
      el("span", "overlay__optimal", `Lo mínimo con ${discs} discos: ${optimalMoves(discs)} movimientos`),
    );
  }

  private updateBestScoreDisplay(discs: number): void {
    const moves = localStorage.getItem(`${BEST_KEY_PREFIX}${discs}_moves`);
    const time = localStorage.getItem(`${BEST_KEY_PREFIX}${discs}_time`);
    this.setBests(
      discs,
      moves && time ? `Tu récord: ${parseInt(moves, 10)} movimientos, ${this.formatTime(parseFloat(time))}` : "Todavía no tenés récord",
    );
  }

  showCountdown(text: string | null): void {
    if (text === null) {
      this.countdownEl.classList.remove("is-shown");
      this.countdownEl.textContent = "";
      return;
    }
    if (this.countdownEl.textContent === text) return;
    this.countdownEl.textContent = text;
    this.countdownEl.classList.toggle("countdown--word", text.length > 1);
    this.countdownEl.classList.remove("is-shown");
    void this.countdownEl.offsetWidth;
    this.countdownEl.classList.add("is-shown");
  }

  hideOverlay(): void {
    window.clearTimeout(this.revealTimer);
    window.clearTimeout(this.cheerTimer);
    this.overlayEl.classList.add("hidden");
    this.hudBar.classList.remove("hidden");
    this.reframe(false);
  }

  setupBoard(discs: number, onPegClick: PegHandler): void {
    this.onPegClick = onPegClick;
    this.selectedPeg = null;
    this.drag = null;
    this.firstRender = true;
    this.stage.setup(discs);
    this.reframe(false);
    this.discsPlaque.value.textContent = String(discs);
    this.notice(null);
    this.updateStats(0, 0);
  }

  /**
   * Al presionar una varilla: si no hay disco levantado, levanta el de arriba
   * (y arma un posible arrastre); si ya hay uno levantado, lo suelta ahi (clic
   * para mover). Todo se resuelve reusando onPegClick del juego (levantar =
   * seleccionar, soltar = mover / deseleccionar).
   */
  private handlePointerDown = (e: PointerEvent): void => {
    if (!this.onPegClick || e.button !== 0) return;
    const peg = this.stage.pegAt(e.clientX, e.clientY);
    if (peg === null) return;
    const before = this.selectedPeg;
    // Si el juego lo tomo, no sigue hasta el container: el toque que gana arrancaria otra
    // partida y se saltearia la pantalla de victoria.
    if (!this.onPegClick(peg)) return;
    e.stopPropagation();
    e.preventDefault();
    this.drag =
      before === null && this.selectedPeg === peg
        ? { pointerId: e.pointerId, fromPeg: peg, grabX: e.clientX, grabY: e.clientY, moved: false }
        : null;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const g = this.drag;
    if (!g) {
      if (this.selectedPeg !== null && e.pointerType === "mouse") this.stage.hover(this.stage.pegAt(e.clientX, e.clientY));
      return;
    }
    if (e.pointerId !== g.pointerId) return;
    if (!g.moved && Math.hypot(e.clientX - g.grabX, e.clientY - g.grabY) > DRAG_THRESHOLD) g.moved = true;
    if (g.moved) this.stage.dragLifted(e.clientX, e.clientY);
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const g = this.drag;
    if (!g || e.pointerId !== g.pointerId) return;
    this.drag = null;
    // Sin movimiento fue un tap: se deja el disco levantado (modo clic-para-mover).
    if (!g.moved) return;
    const target = this.stage.pegAt(e.clientX, e.clientY);
    // Sobre otra varilla: mover ahi. Sobre la misma o fuera: soltar / deseleccionar.
    this.onPegClick?.(target !== null && target !== g.fromPeg ? target : g.fromPeg);
  };

  /** Dibuja las tres pilas; `selected` es la varilla con el disco levantado. */
  renderBoard(pegs: number[][], selected: number | null): void {
    // Espejo del estado de seleccion, para el gesto de arrastre.
    this.selectedPeg = selected;
    this.stage.render(pegs, selected, this.firstRender);
    this.firstRender = false;
  }

  /** Movimiento invalido: sacudida del disco y un aviso corto de por que. */
  rejectMove(disc: number, blocker: number): void {
    this.stage.refuse(disc, blocker);
    this.notice(`El ${disc} no entra sobre el ${blocker}: es más grande`);
  }

  private notice(text: string | null): void {
    window.clearTimeout(this.noticeTimer);
    this.noticeEl.classList.toggle("is-shown", text !== null);
    if (text === null) return;
    this.noticeEl.textContent = text;
    this.noticeTimer = window.setTimeout(() => this.noticeEl.classList.remove("is-shown"), 1700);
  }

  updateStats(moves: number, timeSeconds: number): void {
    const m = String(moves);
    const t = this.formatTime(timeSeconds);
    // Se llama en cada cuadro: el DOM se toca solo si cambió lo que se lee.
    if (m !== this.shownMoves) this.movesPlaque.value.textContent = this.shownMoves = m;
    if (t !== this.shownTime) this.timePlaque.value.textContent = this.shownTime = t;
  }

  showVictory(
    moves: number,
    timeSeconds: number,
    isNewBestMoves: boolean,
    isNewBestTime: boolean,
    bestMoves: number,
    bestTime: number,
    discs: number,
    roomMode: boolean,
  ): void {
    this.voteContainer.style.display = "none";
    this.discSelectorContainer.style.display = "none";

    const isOptimal = moves === optimalMoves(discs);
    const record = isNewBestMoves || isNewBestTime;
    this.titleEl.textContent = isOptimal ? "¡Perfecto!" : record ? "¡Nuevo récord!" : "¡Torre completa!";
    this.subtitleEl.textContent = `Resolviste la torre de ${discs} discos.`;

    this.statsLineEl.style.display = "";
    const count = plaque("", "Movimientos");
    count.value.textContent = String(moves);
    const time = plaque("", "Tiempo");
    time.value.textContent = this.formatTime(timeSeconds);
    this.statsLineEl.replaceChildren(count.root, time.root);

    this.ratingEl.style.display = "";
    this.ratingEl.textContent = this.getRatingLabel(moves, discs);

    this.setBests(discs, `Tu récord: ${bestMoves} movimientos, ${this.formatTime(bestTime)}`);
    this.hintEl.textContent = roomMode ? "Esperá a que termine la ronda" : "Tocá la pantalla o presioná ENTER para volver a jugar";

    // Primero cae el último disco y se ve la torre entera. No bloquea nada: ENTER en el
    // medio arranca otra partida y `hideOverlay` cancela el pase.
    window.clearTimeout(this.revealTimer);
    window.clearTimeout(this.cheerTimer);
    this.cheerTimer = window.setTimeout(() => this.stage.celebrate(), 430);
    this.revealTimer = window.setTimeout(() => this.openOverlay(true), REVEAL_MS);
  }

  private formatTime(totalSeconds: number): string {
    const mins = Math.floor(totalSeconds / 60);
    const secs = Math.floor(totalSeconds % 60);
    const pad = (num: number) => num.toString().padStart(2, "0");
    return `${pad(mins)}:${pad(secs)}`;
  }

  private getRatingLabel(moves: number, discs: number): string {
    const optimal = optimalMoves(discs);
    if (moves === optimal) return "Cerebro Galáctico";
    if (moves <= optimal * 1.25) return "Maestro del Orden";
    if (moves <= optimal * 1.75) return "Veloz";
    return "Paciente";
  }
}
