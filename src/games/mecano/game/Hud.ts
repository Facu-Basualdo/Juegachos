import { GAME_DURATION } from "./constants";
import type { TypingResult } from "./Game";
import { Machine } from "./Machine";
import { TypedSheet } from "./TypedSheet";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";

/** Renglones de lo escrito que se copian al informe. */
const EXCERPT_LINES = 3;
const URGENT_SECONDS = 5;

function div(className: string, text = ""): HTMLDivElement {
  const node = document.createElement("div");
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

/**
 * Escena completa: la maquina con su hoja. La hoja tiene dos capas, el texto de la
 * partida y el "overlay" (inicio / informe); `data-view` en el contenedor decide cual
 * se ve y cuanto baja la maquina.
 */
export class Hud {
  private readonly scene = div("scene");
  private readonly machine = new Machine();
  private readonly sheet = new TypedSheet((x, lineChanged) => this.machine.moveTo(x, lineChanged));

  private readonly overlayEl = div("overlay");
  private readonly titleEl = div("overlay__title");
  private readonly subtitleEl = div("overlay__subtitle");
  private readonly scoreLineEl = div("overlay__score");
  private readonly reportEl = div("report");
  private readonly stampEl = div("stamp");
  private readonly hintEl = div("overlay__hint");
  private readonly countdownEl = div("countdown");

  private readonly leaderboard = new LeaderboardPanel();

  constructor(container: HTMLElement) {
    const main = div("overlay__main");
    main.append(this.titleEl, this.scoreLineEl, this.subtitleEl, this.reportEl, this.hintEl, this.stampEl);
    const side = div("overlay__side");
    this.leaderboard.mount(side);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("mecano").follow(this.leaderboard);
    this.leaderboard.clear();
    this.overlayEl.append(main, side);

    this.machine.paper.append(this.sheet.root, this.overlayEl, this.countdownEl);
    this.scene.append(div("desk"), this.machine.root);
    container.append(this.scene);
  }

  showStart(bestWpm: number | null): void {
    this.scene.dataset.view = "start";
    this.titleEl.textContent = "Mecano";
    this.subtitleEl.textContent = `Copiá la mayor cantidad de palabras en ${GAME_DURATION} segundos. El puntaje es tu velocidad en palabras por minuto.`;
    this.scoreLineEl.textContent = bestWpm !== null ? `Tu mejor marca: ${bestWpm} PPM` : "";
    this.reportEl.replaceChildren();
    this.stampEl.textContent = "";
    this.hintEl.textContent = "Presioná ENTER para comenzar";
    this.updateStats(GAME_DURATION, 0, 100);
    this.leaderboard.clear();
  }

  /** Muestra el ranking global (mayor PPM = mejor) al terminar. */
  showRanking(gameId: string, wpm: number): void {
    void this.leaderboard.render(gameId, { score: wpm });
  }

  showCountdown(text: string | null): void {
    if (text === null) {
      this.countdownEl.classList.remove("is-shown");
      this.countdownEl.textContent = "";
      return;
    }

    if (this.countdownEl.textContent === text) return;
    this.countdownEl.textContent = text;
    this.countdownEl.classList.remove("is-shown");
    void this.countdownEl.offsetWidth; // reflow to restart animation
    this.countdownEl.classList.add("is-shown");
  }

  /** Cuenta regresiva: hoja en blanco, la maquina sube a su lugar. */
  hideOverlay(): void {
    this.scene.dataset.view = "countdown";
    this.sheet.reset();
    this.machine.moveTo(0, true);
    this.updateStats(GAME_DURATION, 0, 100);
  }

  showPlay(): void {
    this.scene.dataset.view = "play";
  }

  updateStats(timeLeft: number, wpm: number, accuracy: number): void {
    this.machine.time.set(Math.ceil(timeLeft));
    this.machine.setUrgent(timeLeft <= URGENT_SECONDS);
    this.machine.wpm.set(wpm);
    this.machine.accuracy.set(accuracy);
  }

  renderStream(words: string[], currentIndex: number, typedInput: string): void {
    this.sheet.render(words, currentIndex, typedInput);
  }

  /** Gesto de la maquina para una tecla que ya se proceso. */
  strike(key: string, printed: boolean): void {
    this.machine.strike(key, printed);
  }

  showGameOver(result: TypingResult, isNewBest: boolean, bestWpm: number): void {
    this.scene.dataset.view = "end";

    this.titleEl.textContent = String(result.wpm);
    this.scoreLineEl.textContent = "palabras por minuto";
    this.subtitleEl.textContent = "";

    const rows: [string, string][] = [
      ["Precisión", `${result.accuracy}%`],
      ["Palabras correctas", String(result.correctWords)],
      ["Tu mejor marca", String(bestWpm)],
    ];
    const list = div("report__rows");
    for (const [label, value] of rows) {
      const row = div("report__row");
      row.append(div("report__label", label), div("report__dots"), div("report__value", value));
      list.append(row);
    }
    this.reportEl.replaceChildren(list);
    const excerpt = this.sheet.excerpt(EXCERPT_LINES);
    if (excerpt.childElementCount > 0) this.reportEl.append(excerpt);

    const rating = document.createElement("b");
    rating.textContent = this.getRatingLabel(result.wpm);
    const note = document.createElement("span");
    note.textContent = isNewBest ? "nuevo récord" : "";
    this.stampEl.replaceChildren(rating, note);
    this.hintEl.textContent = "Presioná ENTER para otra hoja";
  }

  private getRatingLabel(wpm: number): string {
    if (wpm >= 80) return "Dedos de rayo";
    if (wpm >= 60) return "Veloz";
    if (wpm >= 40) return "Ágil";
    if (wpm >= 20) return "En camino";
    return "Principiante";
  }
}
