import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import { Device } from "./Device";
import { LedDisplay } from "./led";
import { logoSvg } from "./logo";
import { buildProps } from "./props";

/** Quien habla en la cinta Dymo: el juguete (negra) o el turno del jugador (naranja). */
export type StatusKind = "watch" | "turn" | "fail";

function div(className: string): HTMLDivElement {
  const el = document.createElement("div");
  el.className = className;
  return el;
}

export class Hud {
  private readonly container: HTMLElement;
  private readonly device = new Device();
  private readonly statusEl = div("dymo status");

  // Inicio / fin
  private readonly overlayEl = div("overlay");
  private readonly logoEl = div("overlay__logo");
  private readonly titleEl = div("dymo overlay__title");
  private readonly subtitleEl = div("overlay__subtitle");
  private readonly scoreLineEl = div("overlay__score");
  private readonly hintEl = div("overlay__hint");

  // Cuenta regresiva
  private readonly countdownEl = div("countdown");
  private readonly countdownLed = new LedDisplay(2);
  private countdownText: string | null = null;

  private readonly leaderboard = new LeaderboardPanel();

  constructor(container: HTMLElement) {
    this.container = container;

    const stage = div("stage");
    this.statusEl.setAttribute("role", "status");
    stage.append(this.statusEl, this.device.root);

    const panel = div("overlay__panel");
    this.logoEl.innerHTML = logoSvg("overlay__logo-svg");
    panel.append(this.logoEl, this.titleEl, this.subtitleEl, this.scoreLineEl, this.hintEl);
    this.leaderboard.mount(panel);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("simon").follow(this.leaderboard);
    this.leaderboard.clear();
    this.overlayEl.append(panel);

    const ns = "http://www.w3.org/2000/svg";
    const led = document.createElementNS(ns, "svg");
    led.setAttribute("viewBox", `-12 -12 ${LedDisplay.width(2) + 20} 96`);
    led.setAttribute("aria-hidden", "true");
    led.append(this.countdownLed.root);
    const ledWindow = div("countdown__window");
    ledWindow.append(led);
    this.countdownEl.append(ledWindow);

    container.append(buildProps(), stage, this.overlayEl, this.countdownEl);
  }

  get overlay(): HTMLDivElement {
    return this.overlayEl;
  }

  /** Registra el handler de toque de cada pulsador; recibe su indice. */
  bindPads(onPress: (index: number) => void): void {
    this.device.bindPads(onPress);
  }

  showStart(best: number | null): void {
    this.openMenu("start");
    this.subtitleEl.textContent =
      "Memorizá la secuencia de luces y repetila. Cada ronda suma un paso más: gana quien aguanta más lejos.";
    this.scoreLineEl.textContent = best !== null ? `Tu mejor ronda: ${best}` : "";
    this.hintEl.textContent = "Presioná ENTER o tocá para empezar";
    this.leaderboard.clear();
  }

  showGameOver(score: number, isNewBest: boolean, best: number, roomMode: boolean): void {
    this.openMenu("over");
    this.titleEl.textContent = isNewBest ? "Nuevo récord" : "Te confundiste";
    this.titleEl.classList.toggle("dymo--orange", isNewBest);
    this.scoreLineEl.textContent = score === 1 ? "1 ronda" : `${score} rondas`;
    this.subtitleEl.textContent = isNewBest
      ? "Nunca habías llegado tan lejos."
      : `Tu mejor marca es ${best}. La memoria se entrena.`;
    this.hintEl.textContent = roomMode ? "" : "Presioná ENTER o tocá para jugar otra vez";
  }

  private openMenu(kind: "start" | "over"): void {
    this.overlayEl.classList.remove("hidden");
    this.overlayEl.scrollTop = 0;
    this.overlayEl.dataset.kind = kind;
    this.container.classList.add("is-menu");
    // Con el juguete en reposo los pulsadores se prenden solos, de a uno.
    this.container.classList.toggle("is-idle", kind === "start");
  }

  /** Muestra el ranking global (mayor ronda = mejor) al terminar. */
  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  hideOverlay(): void {
    this.overlayEl.classList.add("hidden");
    this.container.classList.remove("is-menu", "is-idle");
  }

  showCountdown(text: string | null): void {
    if (text === this.countdownText) return;
    this.countdownText = text;
    this.countdownEl.classList.remove("is-shown");
    if (text === null) {
      this.countdownEl.removeAttribute("aria-label");
      return;
    }
    this.countdownEl.setAttribute("aria-label", text);
    this.countdownLed.set(text);
    // Reflow para reiniciar la animacion.
    void this.countdownEl.offsetWidth;
    this.countdownEl.classList.add("is-shown");
  }

  /** Prende un pulsador durante durationMs (secuencia y respuesta al toque). */
  flashPad(index: number, durationMs: number): void {
    this.device.flash(index, durationMs);
  }

  /** Habilita o bloquea los pulsadores (bloqueados mientras se muestra). */
  setInputEnabled(enabled: boolean): void {
    this.device.setInputEnabled(enabled);
  }

  /** Al perder: titila el correcto y queda hundido y tachado el equivocado. */
  revealMistake(correct: number, pressed: number): void {
    this.device.revealMistake(correct, pressed);
  }

  clearBoard(): void {
    this.device.clear();
  }

  updateScore(score: number): void {
    this.device.setRound(score);
  }

  updateBest(best: number | null): void {
    this.device.setBest(best);
  }

  /** Cartel de cinta sobre el juguete; null lo despega. */
  setStatus(text: string | null, kind: StatusKind = "watch"): void {
    this.statusEl.classList.remove("is-shown");
    if (text === null) return;
    this.statusEl.textContent = text;
    this.statusEl.classList.toggle("dymo--orange", kind === "turn");
    this.statusEl.classList.toggle("dymo--red", kind === "fail");
    void this.statusEl.offsetWidth;
    this.statusEl.classList.add("is-shown");
  }
}
