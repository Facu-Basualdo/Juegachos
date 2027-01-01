import { TOTAL_ROUNDS } from "./constants";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import { drawDesk } from "./desk";
import { computeLayout } from "./layout";
import { Watch } from "./Watch";

export type RoundStatus = "empty" | "success" | "foul";

interface RoundRow { target: number; stopped: number; diff: number; foul: boolean }

const MAX_PIXELS = 3_200_000;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** "+123 ms": el signo dice para que lado fue el error. */
const signed = (diff: number): string => `${diff > 0 ? "+" : diff < 0 ? "−" : ""}${Math.abs(diff)} ms`;

/**
 * El escritorio en DOM: el reloj (`Watch`), la ficha con el objetivo y el casillero del
 * resultado, la nota con la indicacion y el papel de inicio / final. El estado es la
 * clase `state-*` del card, que tambien abre y cierra la tapa (ver style.css).
 */
export class Hud {
  private readonly host: HTMLElement;
  private readonly desk = el("canvas", "desk");
  private readonly watch = new Watch();
  private readonly mainCard = el("div", "reaction-card state-idle");

  private readonly ticketHead = el("div", "ticket__head");
  private readonly targetTimeEl = el("div", "ticket__target");
  private readonly stoppedEl = el("div", "ticket__stopped");
  private readonly stampEl = el("div", "ticket__stamp");
  private readonly statusText = el("div", "reaction-card__status");
  private readonly subStatusText = el("div", "reaction-card__substatus");

  private readonly overlayEl = el("div", "overlay");
  private readonly titleEl = el("div", "overlay__title");
  private readonly subtitleEl = el("div", "overlay__subtitle");
  private readonly scoreLineEl = el("div", "overlay__score");
  private readonly ratingEl = el("div", "overlay__rating");
  private readonly tableContainerEl = el("div", "overlay__table-container");
  private readonly hintEl = el("div", "overlay__hint");

  private readonly countdownEl = el("div", "countdown");
  private readonly leaderboard = new LeaderboardPanel();
  private target = 0;
  private frame = 0;

  constructor(container: HTMLElement) {
    this.host = container;
    this.desk.setAttribute("aria-hidden", "true");

    const ticket = el("div", "ticket");
    const goal = el("div", "ticket__field");
    goal.append(this.ticketHead, this.targetTimeEl);
    const result = el("div", "ticket__field ticket__field--result");
    result.append(el("div", "ticket__head", "Frenaste en"), this.stoppedEl);
    ticket.append(goal, result, this.stampEl);

    const note = el("div", "note");
    note.append(this.statusText, this.subStatusText);
    this.mainCard.append(this.desk, this.watch.root, ticket, note);

    const sheet = el("div", "overlay__sheet");
    sheet.append(this.titleEl, this.subtitleEl, this.scoreLineEl, this.ratingEl, this.tableContainerEl);
    this.leaderboard.mount(sheet);
    sheet.append(this.hintEl);
    this.overlayEl.append(sheet);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("blind-time").follow(this.leaderboard);
    this.leaderboard.clear();

    container.append(this.mainCard, this.overlayEl, this.countdownEl);
    this.layout();
    window.addEventListener("resize", this.onResize);
  }

  private onResize = (): void => {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.layout());
  };

  private layout(): void {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    const l = computeLayout(w, h);
    const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h)));
    this.desk.width = Math.round(w * scale);
    this.desk.height = Math.round(h * scale);
    const ctx = this.desk.getContext("2d")!;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawDesk(ctx, l);
    this.watch.resize(l.r);

    this.host.classList.toggle("is-narrow", l.narrow);
    const set = (name: string, v: number): void => this.host.style.setProperty(name, `${v}px`);
    set("--cx", l.cx);
    set("--cy", l.cy);
    set("--r", l.r);
    for (const [name, box] of [["ticket", l.ticket], ["note", l.note]] as const) {
      set(`--${name}-x`, box.x);
      set(`--${name}-y`, box.y);
      set(`--${name}-w`, box.w);
      set(`--${name}-h`, box.h);
    }
  }

  showStart(bestScore: number | null): void {
    this.overlayEl.className = "overlay is-start";
    this.titleEl.textContent = "Crono Ciego";
    this.subtitleEl.textContent =
      "Te piden un tiempo de entre 3 y 12 segundos. Al segundo y medio se cierra la tapa: frená lo más cerca que puedas.";
    this.scoreLineEl.textContent = bestScore !== null ? `Tu mejor error: ${bestScore.toFixed(0)} ms` : "";
    this.scoreLineEl.style.display = bestScore !== null ? "" : "none";
    this.ratingEl.style.display = "none";
    this.tableContainerEl.style.display = "none";
    this.hintEl.textContent = "Tocá la pantalla o apretá ENTER para empezar";
    this.setCard("state-idle", "", "");
    this.leaderboard.clear();
  }

  showRanking(gameId: string, averageMs: number): void {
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
    void this.countdownEl.offsetWidth; // Reflow para reiniciar la animacion
    this.countdownEl.classList.add("is-shown");
  }

  hideOverlay(): void {
    this.overlayEl.classList.add("hidden");
  }

  showWaitingState(roundNum: number, targetSec: number, currentAverage: number | null): void {
    this.target = targetSec;
    this.ticketHead.textContent = TOTAL_ROUNDS > 1 ? `Objetivo ${roundNum} de ${TOTAL_ROUNDS}` : "Tu objetivo";
    this.targetTimeEl.replaceChildren(targetSec.toFixed(1), el("small", "", "s"));
    this.stoppedEl.textContent = "";
    this.stampEl.textContent = "";
    this.watch.setMarks(targetSec, null);
    this.watch.setTime(0, 2);
    this.setCard("state-wait", "Preparate", currentAverage === null ? "Ya arranca el cronómetro" : `Error promedio: ${currentAverage.toFixed(0)} ms`);
  }

  /** Reloj a la vista. Es lo unico que se actualiza por cuadro. */
  showActiveState(currentTime: number): void {
    if (!this.mainCard.classList.contains("state-running")) {
      this.setCard("state-running", "Mirá el ritmo", "No toques todavía: se va a cerrar la tapa");
    }
    this.watch.setTime(currentTime, 2);
  }

  /** Tapa cerrada. A partir de aca la pantalla queda quieta hasta que se frene. */
  showBlindState(): void {
    this.setCard("state-blind", "A ciegas", `Frená cuando creas que pasaron ${this.target.toFixed(1)} s`);
  }

  showResultState(stoppedTime: number, targetTime: number, diffMs: number): void {
    this.watch.setMarks(targetTime, stoppedTime);
    this.watch.setTime(stoppedTime, 3);
    this.stoppedEl.replaceChildren(stoppedTime.toFixed(3), el("small", "", "s"));
    this.stampEl.textContent = signed(diffMs);
    const way = diffMs === 0 ? "¡Clavado!" : diffMs > 0 ? "Te pasaste" : "Te quedaste corto";
    this.setCard("state-result", way, "Tocá o apretá ENTER para seguir");
  }

  showEarlyClickState(late: boolean): void {
    this.stampEl.textContent = "Nulo";
    this.setCard(
      "state-early",
      late ? "Se acabó el tiempo" : "Demasiado pronto",
      `${late ? "Esperaste más de 15 segundos." : "La tapa seguía abierta."} Tocá o apretá ENTER para repetir`,
    );
  }

  showGameOver(roundsData: RoundRow[], average: number, isNewBest: boolean, bestAverage: number): void {
    this.overlayEl.className = "overlay is-results";
    this.titleEl.textContent = isNewBest ? "¡Nuevo récord!" : "Resultado";
    this.subtitleEl.textContent = TOTAL_ROUNDS > 1 ? "Error promedio" : "Tu error";
    this.scoreLineEl.style.display = "";
    this.scoreLineEl.replaceChildren(TOTAL_ROUNDS > 1 ? average.toFixed(1) : average.toFixed(0), el("small", "", "ms"));
    this.ratingEl.style.display = "";
    this.ratingEl.textContent = this.getRatingLabel(average);
    this.tableContainerEl.style.display = "";
    this.tableContainerEl.replaceChildren(this.buildTable(roundsData));
    this.hintEl.textContent = `Tocá o apretá ENTER para volver a jugar · tu mejor error: ${bestAverage.toFixed(0)} ms`;

    // El reloj queda abierto al lado, con la ultima marca: tambien si se llega aca por
    // un F5 en la sala, donde no hubo pantalla de resultado antes.
    const last = roundsData.filter((r) => !r.foul).pop();
    if (last) {
      this.watch.setMarks(last.target, last.stopped);
      this.watch.setTime(last.stopped, 3);
    }
    this.setCard("state-idle", "", "");
  }

  private buildTable(rounds: RoundRow[]): HTMLTableElement {
    const table = el("table", "results-table");
    const head = el("tr", "");
    const many = TOTAL_ROUNDS > 1;
    for (const t of [...(many ? ["Ronda"] : []), "Objetivo", "Frenaste en", "Error"]) head.append(el("th", "", t));
    table.append(head);
    rounds.forEach((round, i) => {
      const tr = el("tr", "");
      if (many) tr.append(el("td", "", String(i + 1)));
      tr.append(
        el("td", "", `${round.target.toFixed(1)} s`),
        el("td", "", round.foul ? "Nulo" : `${round.stopped.toFixed(3)} s`),
        el("td", "results-table__diff", round.foul ? "--" : signed(round.diff)),
      );
      table.append(tr);
    });
    return table;
  }

  private setCard(state: string, status: string, sub: string): void {
    this.mainCard.className = `reaction-card ${state}`;
    this.statusText.textContent = status;
    this.subStatusText.textContent = sub;
  }

  private getRatingLabel(average: number): string {
    if (average < 50) return "Reloj suizo";
    if (average < 150) return "Cronometrador maestro";
    if (average < 300) return "Excelente";
    if (average < 600) return "Aceptable";
    return "Descalibrado";
  }

  dispose(): void {
    window.removeEventListener("resize", this.onResize);
  }
}
