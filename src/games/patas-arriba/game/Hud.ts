import { HowToPanel } from "../../../shared/HowToPanel";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";

/** Capa DOM: metros, pantallas de inicio / pausa / fin, cuenta regresiva y banda de sala. */
export class Hud {
  private readonly hudEl = div("hud");
  private readonly scoreEl = div("hud__score");
  private readonly bestEl = div("hud__best");
  private readonly overlayEl = div("overlay");
  private readonly titleEl = div("overlay__title");
  private readonly scoreLineEl = div("overlay__score");
  private readonly subtitleEl = div("overlay__subtitle");
  private readonly countdownEl = div("countdown");
  private readonly spectateEl = div("spectate");
  private readonly leaderboard = new LeaderboardPanel();
  private shown = -1;

  constructor(container: HTMLElement) {
    this.hudEl.append(this.scoreEl, this.bestEl);
    // Dos bloques: acostado van juntos a la derecha; parado, uno arriba y otro abajo
    // del pasillo, para que el gato quede a la vista en el medio.
    const top = div("overlay__top");
    top.append(this.titleEl, this.scoreLineEl, this.subtitleEl);
    const bottom = div("overlay__bottom");
    this.leaderboard.mount(bottom);
    new HowToPanel("patas-arriba").follow(this.leaderboard);
    this.leaderboard.clear();
    this.overlayEl.append(top, bottom);
    container.append(this.hudEl, this.overlayEl, this.countdownEl, this.spectateEl);
  }

  /** Etiqueta de cuenta regresiva ("3" / "2" / "1" / "YA"), o la oculta con null. */
  showCountdown(text: string | null): void {
    this.countdownEl.classList.remove("is-shown");
    this.countdownEl.textContent = text ?? "";
    if (text === null) return;
    void this.countdownEl.offsetWidth; // reflow para reiniciar el pop
    this.countdownEl.classList.add("is-shown");
  }

  setScore(m: number): void {
    if (m === this.shown) return;
    this.shown = m;
    this.scoreEl.textContent = `${m} m`;
  }

  setBest(best: number): void {
    this.bestEl.textContent = best > 0 ? `mejor ${best} m` : "";
  }

  showScore(visible: boolean): void {
    this.hudEl.classList.toggle("is-shown", visible);
  }

  showStart(): void {
    this.setTitle("Patas", "Arriba");
    this.scoreLineEl.textContent = "";
    this.subtitleEl.textContent = "tocá la pantalla o presioná ENTER para empezar";
    this.leaderboard.clear();
    this.open("start");
  }

  showPause(): void {
    this.setTitle("En pausa");
    this.scoreLineEl.textContent = "";
    this.subtitleEl.textContent = "tocá la pantalla o presioná ENTER para seguir";
    this.open("pause");
  }

  showGameOver(score: number, best: number, record: boolean, crash: boolean): void {
    this.setTitle(crash ? "¡Te la diste!" : "¡Al vacío!");
    this.scoreLineEl.textContent = record && score > 0 ? `${score} m · récord nuevo` : `${score} m · mejor ${best} m`;
    this.subtitleEl.textContent = "tocá la pantalla o presioná ENTER para usar otra vida";
    this.open("over");
  }

  /** Sala: al perder se sigue viendo la carrera, con esta banda al pie. */
  showSpectate(text: string): void {
    this.hide();
    this.spectateEl.textContent = text;
    this.spectateEl.classList.add("is-shown");
  }

  hideSpectate(): void {
    this.spectateEl.classList.remove("is-shown");
  }

  /** Ranking global del juego en la pantalla de game over. */
  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  clearRanking(): void {
    this.leaderboard.clear();
  }

  hide(): void {
    this.overlayEl.className = "overlay hidden";
  }

  private open(mode: string): void {
    this.overlayEl.className = `overlay overlay--${mode}`;
  }

  /** El segundo renglon cuelga dado vuelta: es el nombre del juego, literal. */
  private setTitle(line: string, upside?: string): void {
    const a = document.createElement("span");
    a.textContent = line;
    if (!upside) {
      this.titleEl.replaceChildren(a);
      this.titleEl.removeAttribute("role");
      this.titleEl.removeAttribute("aria-label");
      return;
    }
    const b = document.createElement("span");
    b.className = "overlay__upside";
    b.textContent = upside;
    this.titleEl.setAttribute("role", "heading");
    this.titleEl.setAttribute("aria-label", `${line} ${upside}`);
    this.titleEl.replaceChildren(a, b);
  }
}

function div(className: string): HTMLDivElement {
  const el = document.createElement("div");
  el.className = className;
  return el;
}
