import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import { bitmap, brushBand, seeded } from "./ink";

export class Hud {
  private readonly scoreEl: HTMLDivElement;
  private readonly bestEl: HTMLDivElement;
  private readonly levelEl: HTMLDivElement;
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
    this.bestEl.textContent = "";

    this.levelEl = document.createElement("div");
    this.levelEl.className = "hud__level";
    this.levelEl.textContent = "";

    hud.append(this.scoreEl, this.bestEl, this.levelEl);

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
    new HowToPanel("kunai-throw").follow(this.leaderboard).hides(".overlay__hint");
    this.leaderboard.clear();

    this.countdownEl = document.createElement("div");
    this.countdownEl.className = "countdown";

    // La pincelada de atras del titulo, pintada una vez con el mismo pincel del juego.
    const stroke = bitmap(620, 130, 1, (c) => brushBand(c, 12, 18, 590, 92, "#b3262a", seeded(4)));
    container.style.setProperty("--stroke", `url(${stroke.canvas.toDataURL()})`);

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

  setScore(score: number): void {
    this.scoreEl.textContent = String(score);
    if (score === 0) return;
    this.scoreEl.classList.remove("is-hit");
    void this.scoreEl.offsetWidth; // reinicia la animacion
    this.scoreEl.classList.add("is-hit");
  }

  setBest(best: number): void {
    this.bestEl.textContent = best > 0 ? `RÉCORD ${best}` : "";
  }

  setLevel(level: number, mood: string): void {
    this.levelEl.innerHTML = `<b>Nivel ${level}</b>${mood}`;
  }

  showStart(): void {
    this.overlayEl.classList.remove("overlay--over");
    this.titleEl.textContent = "KUNAI STRIKE";
    this.subtitleEl.textContent = "Clavá todos en el tronco. Ninguno puede tocar a otro.";
    this.scoreLineEl.textContent = "";
    this.btnEl.textContent = "Empezar";
    this.hintEl.textContent = "Espacio, clic o toque para tirar. Enter para empezar.";
    this.leaderboard.clear();
    this.overlayEl.classList.remove("hidden");
  }

  /** Muestra el ranking global del juego en la pantalla de game-over. */
  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  showGameOver(score: number, best: number, isBest: boolean): void {
    this.overlayEl.classList.add("overlay--over");
    this.titleEl.textContent = "ACERO CONTRA ACERO";
    this.subtitleEl.textContent = "Un kunai pegó en otro y se cortó la serie.";

    this.scoreLineEl.innerHTML =
      `<span class="overlay__score-big">${score}</span>` + (isBest ? "¡Tu mejor marca!" : `Tu récord: ${best}`);

    this.btnEl.textContent = "Otra vez";
    this.hintEl.textContent = "Enter o un toque para volver a tirar";
    this.overlayEl.classList.remove("hidden");
  }

  hide(): void {
    this.overlayEl.classList.add("hidden");
  }
}
