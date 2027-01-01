import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import type { Layout } from "./Layout";
import { STAGES } from "./stages";

function el(className: string, parent?: HTMLElement): HTMLDivElement {
  const e = document.createElement("div");
  e.className = className;
  parent?.append(e);
  return e;
}

/** Capa DOM: pantallas de inicio y fin, cuenta regresiva y la plaqueta de la complicacion en juego. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly plaque: HTMLDivElement;
  private readonly plaqueNumeral: HTMLDivElement;
  private readonly plaqueName: HTMLDivElement;
  private readonly plaqueHint: HTMLDivElement;
  private readonly plaqueSteps: HTMLDivElement;
  private readonly overlayEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly subtitleEl: HTMLDivElement;
  private readonly scoreLineEl: HTMLDivElement;
  private readonly bestLineEl: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;
  private readonly countdownEl: HTMLDivElement;
  private readonly leaderboard = new LeaderboardPanel();

  constructor(container: HTMLElement) {
    this.root = container;
    this.plaque = el("plaque is-hidden", container);
    this.plaqueNumeral = el("plaque__numeral", this.plaque);
    const body = el("plaque__body", this.plaque);
    this.plaqueName = el("plaque__name", body);
    this.plaqueHint = el("plaque__hint", body);
    this.plaqueSteps = el("plaque__steps", body);
    for (let i = 0; i < STAGES.length; i++) this.plaqueSteps.append(document.createElement("i"));

    this.overlayEl = el("overlay", container);
    this.titleEl = el("overlay__title", this.overlayEl);
    this.subtitleEl = el("overlay__subtitle", this.overlayEl);
    this.scoreLineEl = el("overlay__score", this.overlayEl);
    this.bestLineEl = el("overlay__best", this.overlayEl);
    this.hintEl = el("overlay__hint", this.overlayEl);
    this.leaderboard.mount(this.overlayEl);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("ring-runner").follow(this.leaderboard);
    this.leaderboard.clear();

    this.countdownEl = el("countdown", container);
  }

  place(layout: Layout): void {
    const style = this.root.style;
    style.setProperty("--dial-x", `${layout.cx}px`);
    style.setProperty("--dial-y", `${layout.cy}px`);
    style.setProperty("--dial-r", `${300 * layout.scale}px`);
    this.plaque.classList.toggle("plaque--side", layout.side);
  }

  showStage(stage: number, animate: boolean): void {
    const s = STAGES[stage];
    this.plaqueNumeral.textContent = s.numeral;
    this.plaqueName.textContent = s.name;
    this.plaqueHint.textContent = s.hint;
    Array.from(this.plaqueSteps.children).forEach((c, i) => c.classList.toggle("is-on", i <= stage));
    this.plaque.classList.remove("is-hidden", "is-new");
    if (animate) {
      void this.plaque.offsetWidth;
      this.plaque.classList.add("is-new");
    }
  }

  hideStage(): void {
    this.plaque.classList.add("is-hidden");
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
    void this.countdownEl.offsetWidth;
    this.countdownEl.classList.add("is-shown");
  }

  showStart(best: number): void {
    this.titleEl.textContent = "Ring Runner";
    this.subtitleEl.textContent = "Siete complicaciones, una sola aguja.";
    this.scoreLineEl.textContent = best > 0 ? `Tu mejor: ${best}` : "";
    this.scoreLineEl.style.display = best > 0 ? "block" : "none";
    this.bestLineEl.style.display = "none";
    this.hintEl.textContent = "Tocá la pantalla o presioná ENTER";
    this.leaderboard.clear();
    this.overlayEl.classList.remove("hidden");
  }

  showGameOver(score: number, best: number, isNewBest: boolean, detail: string, canRetry: boolean): void {
    this.titleEl.textContent = isNewBest ? "Nuevo récord" : "Se paró el reloj";
    this.subtitleEl.textContent = detail;
    this.scoreLineEl.textContent = `${score} ${score === 1 ? "punto" : "puntos"}`;
    this.scoreLineEl.style.display = "block";
    this.bestLineEl.textContent = `Tu mejor: ${best}`;
    this.bestLineEl.style.display = isNewBest ? "none" : "block";
    this.hintEl.textContent = canRetry ? "Tocá la pantalla o presioná ENTER para darle cuerda" : "";
    this.overlayEl.classList.remove("hidden");
  }

  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  hide(): void {
    this.overlayEl.classList.add("hidden");
  }
}
