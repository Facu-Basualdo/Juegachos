import { HowToPanel } from "../../../shared/HowToPanel";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { textSvg } from "./view/VectorFont";

/**
 * Pantallas de inicio y final, y la cuenta regresiva (DOM sobre el tubo). Lo que se lee
 * jugando (puntaje, vidas, oleada) lo escribe el haz: ver `view/TubeHud.ts`.
 */
export class Hud {
  private readonly overlay: HTMLDivElement;
  private readonly title: HTMLDivElement;
  private readonly subtitle: HTMLDivElement;
  private readonly result: HTMLDivElement;
  private readonly hint: HTMLDivElement;
  private readonly countdown: HTMLDivElement;
  private readonly leaderboard = new LeaderboardPanel();
  private shownLabel: string | null = null;

  constructor(container: HTMLElement) {
    const div = (cls: string): HTMLDivElement => {
      const el = document.createElement("div");
      el.className = cls;
      return el;
    };
    this.overlay = div("overlay");
    const box = div("overlay__box");
    this.title = div("overlay__title");
    this.subtitle = div("overlay__subtitle");
    this.result = div("overlay__result");
    this.hint = div("overlay__hint");
    box.append(this.title, this.subtitle, this.result, this.hint);
    this.overlay.append(box);
    this.leaderboard.mount(box);
    new HowToPanel("asteroids").follow(this.leaderboard);
    this.leaderboard.clear();

    this.countdown = div("countdown");
    container.append(this.overlay, this.countdown);
  }

  showCountdown(text: string | null): void {
    if (text === this.shownLabel) return;
    this.shownLabel = text;
    this.countdown.classList.remove("is-shown");
    if (text === null) {
      this.countdown.textContent = "";
      return;
    }
    this.countdown.innerHTML = textSvg(text);
    void this.countdown.offsetWidth; // reinicia la animacion
    this.countdown.classList.add("is-shown");
  }

  showStart(best: number): void {
    this.overlay.classList.remove("is-over");
    this.title.innerHTML = textSvg("ASTEROIDES");
    this.subtitle.textContent = "Rompé las rocas, esquivá lo rojo, agarrá lo ámbar";
    this.result.textContent = best > 0 ? `Tu récord: ${best}` : "";
    this.hint.innerHTML = "Tocá la pantalla o presioná <b>ENTER</b> para jugar";
    this.leaderboard.clear();
    this.overlay.classList.remove("hidden");
  }

  showGameOver(score: number, best: number, wave: number, isRecord: boolean): void {
    this.overlay.classList.add("is-over");
    this.title.innerHTML = textSvg("FIN DEL JUEGO");
    this.subtitle.textContent = `Llegaste a la oleada ${wave}`;
    this.result.innerHTML =
      `<span class="overlay__points">${textSvg(String(score))}</span>` +
      `<span class="overlay__best">${isRecord ? "Nuevo récord personal" : `Tu récord: ${best}`}</span>`;
    this.hint.innerHTML = "Tocá la pantalla o presioná <b>ENTER</b> para volver a jugar";
    this.overlay.classList.remove("hidden");
  }

  showUnsupported(): void {
    this.subtitle.textContent = "Tu navegador no puede mostrar este juego: necesita WebGL 2.";
    this.hint.textContent = "";
  }

  /** Ranking global del juego en la pantalla de game over. */
  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  hide(): void {
    this.overlay.classList.add("hidden");
  }
}
