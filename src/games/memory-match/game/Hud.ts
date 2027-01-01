import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import { formatClock } from "../../../shared/scoring";
import { backImageUrl, figureOrder, frontSvg } from "./cardArt";
import { paintToken, playerColor } from "./players";
import { buildFan, buildProps } from "./props";

/** "m:ss" para el cronometro en vivo (sin centesimas para que no vibre). */
function formatMMSS(seconds: number): string {
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Entrada del marcador por jugador (modo sala). */
export interface PlayerPanelEntry {
  player: string;
  pairs: number;
  /** Indice dentro del orden de turnos: define el color del jugador. */
  colorIdx: number;
  isTurn: boolean;
  isMe: boolean;
}

/** Datos extra de `renderCards`, solo para el dibujo. */
export interface RenderExtras {
  /** Cartas del intento fallido que se estan mostrando. */
  missed?: readonly number[];
  /** Nombres en orden de turno (sala): arma la ficha de cada par. */
  names?: readonly string[];
  /** Indice propio dentro de `names`. */
  meIdx?: number;
}

interface CardElements {
  root: HTMLDivElement;
  token: HTMLSpanElement;
}

/** Inclinacion fija de cada carta: ninguna queda perfectamente alineada. */
const TILTS = [-0.9, 0.6, -0.3, 1.1, 0.4, -1.2, 0.8, -0.5, 1, -0.7, 0.2];
const CONFETTI = 12;
const CONFETTI_COLORS = ["#dda032", "#b5342a", "#2f7279", "#f6ead0"];

function div(className: string): HTMLDivElement {
  const el = document.createElement("div");
  el.className = className;
  return el;
}

/** Casillero de la libreta: rotulo chico y numero grande. */
class Stat {
  readonly root = div("stat");
  private readonly labelEl = div("stat__label");
  private readonly valueEl = div("stat__value");
  private value = "";

  constructor(label: string) {
    this.labelEl.textContent = label;
    this.root.append(this.labelEl, this.valueEl);
  }

  /** Se llama en cada cuadro: no toca el DOM si el texto no cambio. */
  set(value: string): void {
    if (value === this.value) return;
    this.value = value;
    this.valueEl.textContent = value;
  }
}

export class Hud {
  private readonly container: HTMLElement;
  private readonly leaderboard = new LeaderboardPanel();

  private readonly sideEl = div("side hidden");
  private readonly moves = new Stat("Movimientos");
  private readonly pairs = new Stat("Pares");
  private readonly time = new Stat("Tiempo");

  private readonly turnEl = div("turn hidden");
  private readonly turnToken = document.createElement("span");
  private readonly turnText = document.createElement("span");
  private readonly playersPanel = div("players-panel hidden");
  private readonly boardEl = div("memory-board hidden");

  private readonly overlayEl = div("overlay");
  private readonly titleEl = div("overlay__title");
  private readonly subtitleEl = div("overlay__subtitle");
  private readonly scoreEl = div("overlay__score");
  private readonly bestEl = div("overlay__bests");
  private readonly hintEl = div("overlay__hint");

  private readonly countdownEl = div("countdown");
  private readonly countdownCard = div("countdown__card paper");
  private countdownText: string | null = null;

  private cards: CardElements[] = [];
  private lastOwners: (number | null)[] = [];

  constructor(container: HTMLElement) {
    this.container = container;
    container.style.setProperty("--card-back", backImageUrl());

    const score = div("hud-bar");
    score.append(this.moves.root, this.pairs.root, this.time.root);

    this.turnEl.setAttribute("role", "status");
    this.turnToken.className = "token";
    this.turnText.className = "turn__text";
    this.turnEl.append(this.turnToken, this.turnText);
    this.sideEl.append(score, this.turnEl, this.playersPanel);

    const boardWrapper = div("board-wrapper");
    boardWrapper.append(this.boardEl);

    const cover = div("cover paper");
    cover.append(this.titleEl, this.subtitleEl, this.scoreEl, this.bestEl, this.hintEl);
    this.leaderboard.mount(cover);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("memory-match").follow(this.leaderboard);
    this.leaderboard.clear();
    this.overlayEl.append(buildFan(), cover);

    this.countdownEl.append(this.countdownCard);
    container.append(buildProps(), this.sideEl, boardWrapper, this.overlayEl, this.countdownEl);
  }

  showStart(best: { time: number | null; moves: number | null }, roomMode: boolean): void {
    this.overlayEl.classList.remove("hidden");
    this.overlayEl.dataset.kind = "start";
    this.sideEl.classList.add("hidden");
    this.boardEl.classList.add("hidden");

    this.titleEl.textContent = "Memoria";
    this.subtitleEl.textContent = roomMode
      ? "Una sola mesa para todos. Jugás por turnos, y quien encuentra un par sigue jugando. Gana quien junta más pares."
      : "Dá vuelta las cartas de a dos y encontrá todos los pares, rápido y con pocos movimientos.";

    this.scoreEl.replaceChildren();
    this.bestEl.textContent =
      !roomMode && best.time !== null && best.moves !== null
        ? `Tu récord: ${formatClock(best.time * 100)} en ${best.moves} movimientos`
        : "";

    this.hintEl.textContent = "Presioná ENTER o tocá para empezar";
    this.leaderboard.clear();
  }

  /** Fin del modo solo: tiempo de resolucion y movimientos usados. */
  showGameOver(elapsedSec: number, moves: number, isNewBest: boolean): void {
    // La mesa queda a la vista detras: la portada entra despues del ultimo par.
    this.overlayEl.dataset.kind = "over";
    this.overlayEl.classList.remove("hidden");
    this.overlayEl.scrollTop = 0;

    this.titleEl.textContent = isNewBest ? "¡Nuevo récord!" : "¡Mesa completa!";
    this.subtitleEl.textContent = "";
    const time = new Stat("Tiempo");
    time.set(formatClock(elapsedSec * 100));
    const count = new Stat("Movimientos");
    count.set(String(moves));
    this.scoreEl.replaceChildren(time.root, count.root);
    this.bestEl.textContent = "";
    this.hintEl.textContent = "Presioná ENTER o tocá para jugar otra vez";
  }

  /** Ranking combinado del modo solo (ordenado por tiempo, mov. de desempate). */
  showSoloRanking(encodedScore: number): void {
    void this.leaderboard.render("memory-match", { score: encodedScore, variant: "solo" });
  }

  showCountdown(text: string | null): void {
    if (text === this.countdownText) return;
    this.countdownText = text;
    this.countdownEl.classList.remove("is-shown");
    if (text === null) return;
    this.countdownCard.textContent = text;
    this.countdownCard.classList.toggle("is-word", text.length > 1);
    // Reflow para reiniciar la animacion.
    void this.countdownEl.offsetWidth;
    this.countdownEl.classList.add("is-shown");
  }

  hideOverlay(): void {
    this.overlayEl.classList.add("hidden");
    this.boardEl.classList.remove("hidden");
    this.sideEl.classList.remove("hidden");
  }

  /** Handler de Enter/clic del estado inicial (el caller decide arrancar). */
  onOverlayTap(cb: () => void): void {
    this.overlayEl.addEventListener("click", (e) => {
      // No robar los clics de los controles del panel de ranking.
      if ((e.target as HTMLElement).closest("button, input, a")) return;
      cb();
    });
  }

  /**
   * Reparte las cartas boca abajo. `cards` son los ids de par en orden; las caras
   * quedan fijas en el DOM y solo se muestran/ocultan con clases en renderCards.
   */
  setupBoard(cols: number, cards: number[], onCardClick: (index: number) => void): void {
    const rows = Math.ceil(cards.length / cols);
    const figures = figureOrder(cards);
    this.boardEl.replaceChildren();
    this.boardEl.style.setProperty("--cols", String(cols));
    this.boardEl.style.setProperty("--rows", String(rows));
    this.cards = [];
    this.lastOwners = new Array<number | null>(cards.length).fill(null);

    cards.forEach((pairId, index) => {
      const root = div("card");
      root.style.setProperty("--tilt", `${TILTS[index % TILTS.length]}deg`);
      root.style.setProperty("--deal", `${index * (420 / cards.length)}ms`);
      // De donde sale al repartir: el mazo esta abajo al medio.
      root.style.setProperty("--from-x", `${((cols - 1) / 2 - (index % cols)) * 100}%`);
      root.style.setProperty("--from-y", `${(rows - Math.floor(index / cols)) * 100}%`);

      const body = div("card__body");
      const inner = div("card__inner");
      const front = div("card__face card__face--front paper");
      front.innerHTML = frontSvg(figures[pairId % figures.length]);
      inner.append(div("card__face card__face--back paper paper--back"), front);

      const token = document.createElement("span");
      token.className = "card__token";
      body.append(div("card__shadow"), inner, token);
      root.append(body);
      root.addEventListener("click", () => onCardClick(index));

      this.cards.push({ root, token });
      this.boardEl.append(root);
    });
  }

  /**
   * Sincroniza las clases de cada carta con el estado: boca arriba y, si esta
   * emparejada, la ficha del dueno. Los pares recien ganados festejan una vez.
   */
  renderCards(faceUp: boolean[], ownerColorIdx: (number | null)[], extras: RenderExtras = {}): void {
    const { missed = [], names, meIdx = -1 } = extras;
    this.cards.forEach((card, i) => {
      const owner = ownerColorIdx[i];
      card.root.classList.toggle("is-up", faceUp[i]);
      card.root.classList.toggle("is-miss", missed.includes(i));
      card.root.classList.toggle("is-matched", owner !== null);
      card.root.classList.toggle("is-mine", owner !== null && owner === meIdx);
      card.root.classList.toggle("is-owned", owner !== null && names !== undefined);

      if (owner !== null && this.lastOwners[i] === null) {
        if (names) {
          paintToken(card.token, names[owner] ?? "", owner, owner === meIdx);
          card.root.style.setProperty("--enamel", playerColor(owner).base);
        }
        this.celebrate(card.root, names ? playerColor(owner).base : null);
      }
      this.lastOwners[i] = owner;
    });
  }

  /** Papelitos sobre la carta recien ganada; se sacan solos al terminar. */
  private celebrate(card: HTMLElement, color: string | null): void {
    const burst = div("burst");
    for (let k = 0; k < CONFETTI; k++) {
      const bit = document.createElement("i");
      const angle = (k / CONFETTI) * Math.PI * 2 + 0.3;
      const reach = 62 + ((k * 37) % 34);
      bit.style.setProperty("--dx", `${Math.cos(angle) * reach}cqw`);
      bit.style.setProperty("--dy", `${Math.sin(angle) * reach}cqw`);
      bit.style.setProperty("--spin", `${180 + k * 47}deg`);
      bit.style.background = color && k % 2 ? color : CONFETTI_COLORS[k % CONFETTI_COLORS.length];
      burst.append(bit);
    }
    card.append(burst);
    window.setTimeout(() => burst.remove(), 1100);
  }

  /** Marcador del modo sala: pares propios (el tiempo va en la franja de sala). */
  setStats(pairs: number): void {
    this.container.classList.add("is-room");
    this.pairs.set(String(pairs));
  }

  /** Marcador del modo solo: movimientos, progreso de pares y cronometro. */
  setSoloStats(moves: number, pairsFound: number, totalPairs: number, elapsedSec: number): void {
    this.moves.set(String(moves));
    this.pairs.set(`${pairsFound}/${totalPairs}`);
    this.time.set(formatMMSS(elapsedSec));
  }

  /** Cartel de turno / estado del tablero compartido (solo salas). */
  setTurnText(text: string | null, isMine = false): void {
    this.container.classList.add("is-room");
    this.turnEl.classList.toggle("hidden", text === null);
    this.turnText.textContent = text ?? "";
    this.turnEl.classList.toggle("is-mine", isMine);
    // Fuera de turno los dorsos se apagan: la mesa dice si podes tocar.
    this.boardEl.classList.toggle("is-waiting", text !== null && !isMine);
  }

  /** Marcador por jugador (modo sala); null lo oculta. */
  showPlayers(entries: PlayerPanelEntry[] | null): void {
    this.playersPanel.classList.toggle("hidden", !entries);
    if (!entries) return;
    this.playersPanel.replaceChildren(
      ...entries.map((entry) => {
        const chip = div("player-chip");
        chip.classList.toggle("is-turn", entry.isTurn);
        chip.classList.toggle("is-me", entry.isMe);

        const token = document.createElement("span");
        token.className = "token";
        paintToken(token, entry.player, entry.colorIdx, entry.isMe);
        chip.style.setProperty("--enamel", playerColor(entry.colorIdx).base);

        const name = document.createElement("span");
        name.className = "player-chip__name";
        name.textContent = entry.isMe ? `${entry.player} (vos)` : entry.player;

        const pairs = document.createElement("span");
        pairs.className = "player-chip__pairs";
        pairs.textContent = String(entry.pairs);

        chip.append(token, name, pairs);
        return chip;
      }),
    );

    const turn = entries.find((e) => e.isTurn);
    this.turnToken.classList.toggle("hidden", !turn);
    if (turn) {
      paintToken(this.turnToken, turn.player, turn.colorIdx, turn.isMe);
      this.container.style.setProperty("--turn-color", playerColor(turn.colorIdx).base);
    } else {
      this.container.style.removeProperty("--turn-color");
    }
  }
}
