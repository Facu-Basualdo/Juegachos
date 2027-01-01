import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";

export class Hud {
  private readonly scoreEl: HTMLDivElement;
  private readonly bestEl: HTMLDivElement;
  private readonly streakEl: HTMLDivElement;
  private readonly overlayEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly subtitleEl: HTMLDivElement;
  private readonly scoreLineEl: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;
  private readonly countdownEl: HTMLDivElement;
  private readonly btnEl: HTMLButtonElement;
  private readonly leaderboard = new LeaderboardPanel();

  constructor(container: HTMLElement, onStartClick: () => void) {
    const hud = document.createElement("div");
    hud.className = "hud";

    this.scoreEl = document.createElement("div");
    this.scoreEl.className = "hud__score";
    this.scoreEl.textContent = "0";

    this.bestEl = document.createElement("div");
    this.bestEl.className = "hud__best";
    
    this.streakEl = document.createElement("div");
    this.streakEl.className = "hud__streak";

    hud.append(this.scoreEl, this.bestEl, this.streakEl);

    this.overlayEl = document.createElement("div");
    this.overlayEl.className = "overlay";

    this.titleEl = document.createElement("div");
    this.titleEl.className = "overlay__title";

    this.subtitleEl = document.createElement("div");
    this.subtitleEl.className = "overlay__subtitle";

    this.scoreLineEl = document.createElement("div");
    this.scoreLineEl.className = "overlay__score";

    this.btnEl = document.createElement("button");
    this.btnEl.className = "overlay__btn";
    this.btnEl.addEventListener("click", (e) => {
      e.stopPropagation();
      onStartClick();
    });

    this.hintEl = document.createElement("div");
    this.hintEl.className = "overlay__hint";

    this.overlayEl.append(this.titleEl, this.subtitleEl, this.scoreLineEl, this.btnEl, this.hintEl);
    this.leaderboard.mount(this.overlayEl);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("dunk-shot").follow(this.leaderboard).hides(".overlay__hint");
    this.leaderboard.clear();

    this.countdownEl = document.createElement("div");
    this.countdownEl.className = "countdown";

    container.append(hud, this.overlayEl, this.countdownEl);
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
    void this.countdownEl.offsetWidth; // reinicia la animacion
    this.countdownEl.classList.add("is-shown");
  }

  /** Puntaje y racha de canastas perfectas (0 = sin racha). */
  setScore(score: number, streak: number): void {
    this.scoreEl.textContent = String(score);
    this.streakEl.textContent = streak > 0 ? `RACHA x${streak}` : "";
    this.streakEl.style.setProperty("--heat", String(Math.min(1, streak / 5)));
    if (score === 0) return;
    for (const el of [this.scoreEl, this.streakEl]) {
      el.classList.remove("is-hit");
      void el.offsetWidth; // reinicia la animacion
      el.classList.add("is-hit");
    }
  }

  setBest(best: number): void {
    this.bestEl.textContent = best > 0 ? `RÉCORD ${best}` : "";
  }

  showStart(): void {
    this.overlayEl.classList.remove("overlay--over");
    this.titleEl.textContent = "DUNK SHOT";
    this.subtitleEl.textContent = "De aro en aro hasta que se acabe el barrio";
    this.scoreLineEl.textContent = "";
    this.btnEl.textContent = "Jugar";
    this.hintEl.textContent = "Arrastrá y soltá para tirar. Enter o un toque para empezar.";
    this.leaderboard.clear();
    this.overlayEl.classList.remove("hidden");
  }

  /** Muestra el ranking global del juego en la pantalla de game-over. */
  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  showGameOver(score: number, best: number, isBest: boolean): void {
    this.overlayEl.classList.add("overlay--over");
    this.titleEl.textContent = "SE FUE LA PELOTA";
    this.subtitleEl.textContent = "Y nadie la quiere ir a buscar";

    this.scoreLineEl.innerHTML =
      `<span class="overlay__score-big">${score}</span>` + (isBest ? "¡Tu mejor marca!" : `Tu récord: ${best}`);

    this.btnEl.textContent = "Otra";
    this.hintEl.textContent = "Enter o un toque para volver a jugar";
    this.overlayEl.classList.remove("hidden");
  }

  hide(): void {
    this.overlayEl.classList.add("hidden");
  }
}
