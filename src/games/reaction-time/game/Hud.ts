import { TOTAL_ROUNDS } from "./constants";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import { Scene } from "./Scene";
import { segments } from "./segments";

export type RoundStatus = "empty" | "success" | "foul";

/** Tope de la barra de tiempos de la planilla: mas lento que esto la llena. */
const BAR_MAX_MS = 600;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

/**
 * Lo que va en DOM: el tablero de tiempos atornillado al portico, el cartel de la
 * pista, la cuenta y las pantallas de inicio y final. La escena la dibuja `Scene`, y
 * el estado de las luces es la clase `state-*` del card.
 */
export class Hud {
  private readonly scene: Scene;
  private readonly mainCard = el("div", "reaction-card state-idle");
  private readonly statusText = el("div", "reaction-card__status");
  private readonly subStatusText = el("div", "reaction-card__substatus");

  private readonly roundIndicator = el("div", "hud-bar__round");
  private readonly averageIndicator = el("div", "hud-bar__average");
  private readonly cells: { root: HTMLDivElement; value: HTMLDivElement }[] = [];

  private readonly overlayEl = el("div", "overlay");
  private readonly titleEl = el("div", "overlay__title");
  private readonly subtitleEl = el("div", "overlay__subtitle");
  private readonly scoreLineEl = el("div", "overlay__score");
  private readonly ratingEl = el("div", "overlay__rating");
  private readonly tableContainerEl = el("div", "overlay__table-container");
  private readonly hintEl = el("div", "overlay__hint");

  private readonly countdownEl = el("div", "countdown");
  private readonly leaderboard = new LeaderboardPanel();

  constructor(container: HTMLElement) {
    this.scene = new Scene(this.mainCard, container);

    const sign = el("div", "reaction-card__content");
    sign.append(this.statusText, this.subStatusText);
    this.mainCard.append(sign);

    const hudBar = el("div", "hud-bar");
    const head = el("div", "hud-bar__head");
    head.append(this.roundIndicator, this.averageIndicator);
    const row = el("div", "hud-bar__cells");
    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      const root = el("div", "lap is-empty");
      const value = el("div", "lap__value");
      root.append(el("span", "lap__no", String(i + 1)), value);
      row.append(root);
      this.cells.push({ root, value });
    }
    hudBar.append(head, row);

    // Dos columnas en el final de escritorio: la planilla y el ranking.
    const panel = el("div", "overlay__panel");
    const main = el("div", "overlay__main");
    const side = el("div", "overlay__side");
    main.append(this.titleEl, this.subtitleEl, this.scoreLineEl, this.ratingEl, this.tableContainerEl);
    this.leaderboard.mount(side);
    panel.append(main, side, this.hintEl);
    this.overlayEl.append(panel);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("reaction-time").follow(this.leaderboard);
    this.leaderboard.clear();

    container.append(this.mainCard, hudBar, this.overlayEl, this.countdownEl);
  }

  showStart(bestAverage: number | null): void {
    this.overlayEl.className = "overlay is-start";
    this.titleEl.textContent = "REFLEX";
    this.subtitleEl.textContent = "Cinco largadas. Reaccioná apenas se prendan las flechas verdes.";
    this.scoreLineEl.textContent = bestAverage !== null ? `Tu mejor promedio: ${bestAverage.toFixed(1)} ms` : "";
    this.scoreLineEl.style.display = bestAverage !== null ? "" : "none";
    this.ratingEl.style.display = "none";
    this.tableContainerEl.style.display = "none";
    this.hintEl.textContent = "Tocá la pantalla o apretá ENTER para empezar";

    this.setCard("state-idle", "", "");
    this.updateAverageDisplay(null);
    this.updateRoundProgress(0, [], []);
    this.leaderboard.clear();
  }

  /** Muestra el ranking global (menor promedio ms = mejor) al terminar. */
  showRanking(gameId: string, averageMs: number): void {
    // Dos columnas solo si hay ranking: en una sala no se muestra.
    this.overlayEl.classList.add("has-ranking");
    void this.leaderboard.render(gameId, { score: averageMs });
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
    // Reflow para reiniciar la animacion.
    void this.countdownEl.offsetWidth;
    this.countdownEl.classList.add("is-shown");
  }

  hideOverlay(): void {
    this.overlayEl.classList.add("hidden");
    // Cartel encendido y en blanco: ahi salen los numeros de la cuenta.
    this.setCard("state-ready", "", "");
  }

  showWaitingState(roundNum: number, currentAverage: number | null): void {
    this.setCard("state-wait", "ESPERÁ", "No toques hasta que se prendan las flechas");
    this.roundIndicator.textContent = `Ronda ${roundNum} de ${TOTAL_ROUNDS}`;
    this.updateAverageDisplay(currentAverage);
  }

  /** El estimulo. Solo cambia una clase y dos textos: las luces ya estan dibujadas. */
  showTriggerState(): void {
    this.setCard("state-trigger", "¡YA!", "");
  }

  showEarlyClickState(): void {
    this.setCard("state-early", "SALIDA EN FALSO", "Tocá o apretá ENTER para repetir la ronda");
  }

  showResultState(timeMs: number): void {
    this.setCard("state-result", "", `${this.getRatingLabel(timeMs)}. Tocá o apretá ENTER para seguir`);
    this.statusText.append(segments(String(timeMs), `${timeMs} milisegundos`), el("span", "reaction-card__unit", "ms"));
  }

  showGameOver(roundTimes: number[], average: number, isNewBest: boolean, bestAverage: number): void {
    this.overlayEl.className = "overlay is-results";
    this.titleEl.textContent = isNewBest ? "¡NUEVO RÉCORD!" : "PLANILLA DE TIEMPOS";
    this.subtitleEl.textContent = "Promedio de las cinco largadas";

    this.scoreLineEl.style.display = "";
    this.scoreLineEl.replaceChildren(
      segments(average.toFixed(1), `${average.toFixed(1)} milisegundos`),
      el("span", "overlay__unit", "ms"),
    );
    this.ratingEl.style.display = "";
    this.ratingEl.textContent = this.getRatingLabel(average);

    this.tableContainerEl.style.display = "";
    this.tableContainerEl.replaceChildren(this.buildSheet(roundTimes));
    this.hintEl.textContent = `Tocá o apretá ENTER para volver a largar · tu mejor promedio: ${bestAverage.toFixed(1)} ms`;
    // El tablero del portico queda completo tambien si se llega aca por un F5 en la sala.
    this.updateRoundProgress(0, roundTimes.map(() => "success"), roundTimes);
    this.roundIndicator.textContent = "Final";
    this.averageIndicator.textContent = `Promedio ${average.toFixed(0)} ms`;
    this.setCard("state-idle", "", "");
  }

  /** La planilla: una fila por ronda, con una barra proporcional al tiempo. */
  private buildSheet(roundTimes: number[]): HTMLTableElement {
    const table = el("table", "results-table");
    const best = Math.min(...roundTimes);
    roundTimes.forEach((time, i) => {
      const tr = el("tr", time === best ? "is-best" : "");
      const th = el("th", "", `Ronda ${i + 1}`);
      th.scope = "row";
      const barCell = el("td", "results-table__bar");
      const bar = el("i", "");
      bar.style.width = `${Math.min(100, (time / BAR_MAX_MS) * 100)}%`;
      barCell.append(bar);
      if (time === best) barCell.append(el("span", "", "la mejor"));
      const value = el("td", "results-table__time");
      value.append(segments(String(time), `${time} milisegundos`), el("span", "", "ms"));
      tr.append(th, barCell, value);
      table.append(tr);
    });
    return table;
  }

  /** Casilleros del tablero. Cada foul repite la ronda, asi que `times[i]` es la ronda i+1. */
  updateRoundProgress(roundNum: number, statuses: RoundStatus[], times: number[]): void {
    this.cells.forEach(({ root, value }, i) => {
      const status = statuses[i] ?? "empty";
      root.className = `lap is-${status}${i === roundNum - 1 ? " is-current" : ""}`;
      const text = status === "success" ? String(times[i] ?? "").padStart(3, " ") : status === "foul" ? "---" : "   ";
      if (value.dataset.text === text) return;
      value.dataset.text = text;
      value.replaceChildren(segments(text, status === "foul" ? "salida en falso" : text.trim() || "sin tiempo"));
    });
  }

  private setCard(state: string, status: string, sub: string): void {
    this.mainCard.className = `reaction-card ${state}`;
    this.statusText.textContent = status;
    this.subStatusText.textContent = sub;
  }

  private updateAverageDisplay(average: number | null): void {
    this.averageIndicator.textContent = average === null ? "Promedio -- ms" : `Promedio ${average.toFixed(0)} ms`;
    if (average === null) this.roundIndicator.textContent = `Ronda 1 de ${TOTAL_ROUNDS}`;
  }

  private getRatingLabel(average: number): string {
    if (average < 180) return "Reflejos divinos";
    if (average < 240) return "Ultrarrápido";
    if (average < 300) return "Rápido";
    if (average < 400) return "Promedio";
    return "Lento";
  }

  dispose(): void {
    this.scene.dispose();
  }
}
