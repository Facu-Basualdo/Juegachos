import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";

/** One row of the room crew list: who is still afloat this round. */
export interface CrewEntry {
  name: string;
  color: string;
  self: boolean;
  /** `unknown` = no snapshot from him yet (still loading, or his link is down). */
  status: "afloat" | "sunk" | "unknown";
}

/** DOM overlay: live survival time plus start / game-over screens + countdown. */
export class Hud {
  private readonly timeEl: HTMLDivElement;
  private readonly bestEl: HTMLDivElement;
  private readonly overlayEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly subtitleEl: HTMLDivElement;
  private readonly scoreLineEl: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;
  private readonly countdownEl: HTMLDivElement;
  private readonly spectateEl: HTMLDivElement;
  private readonly crewEl: HTMLDivElement;
  private readonly leaderboard = new LeaderboardPanel();

  constructor(container: HTMLElement) {
    const hud = document.createElement("div");
    hud.className = "hud";

    this.timeEl = document.createElement("div");
    this.timeEl.className = "hud__time";
    this.timeEl.textContent = "0.0";

    this.bestEl = document.createElement("div");
    this.bestEl.className = "hud__best";

    hud.append(this.timeEl, this.bestEl);

    this.overlayEl = document.createElement("div");
    this.overlayEl.className = "overlay";

    this.titleEl = document.createElement("div");
    this.titleEl.className = "overlay__title";

    this.subtitleEl = document.createElement("div");
    this.subtitleEl.className = "overlay__subtitle";

    this.scoreLineEl = document.createElement("div");
    this.scoreLineEl.className = "overlay__score";

    this.hintEl = document.createElement("div");
    this.hintEl.className = "overlay__hint";
    this.hintEl.textContent = "WASD o flechas para moverte · esquivá las balas de cañón";

    this.overlayEl.append(this.titleEl, this.subtitleEl, this.scoreLineEl, this.hintEl);
    this.leaderboard.mount(this.overlayEl);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("cannon-dodge").follow(this.leaderboard).hides(".overlay__hint");
    this.leaderboard.clear();

    this.countdownEl = document.createElement("div");
    this.countdownEl.className = "countdown";

    this.spectateEl = document.createElement("div");
    this.spectateEl.className = "spectate";

    this.crewEl = document.createElement("div");
    this.crewEl.className = "crew";
    this.crewEl.hidden = true;

    container.append(hud, this.overlayEl, this.countdownEl, this.spectateEl, this.crewEl);
  }

  /** Room mode: leaves room for the room strip pinned to the top edge. */
  enableRoomLayout(): void {
    this.timeEl.parentElement?.classList.add("hud--room");
  }

  /** Room mode: paints the list of pirates, struck through as they sink. */
  setCrew(entries: CrewEntry[]): void {
    const afloat = entries.filter((e) => e.status !== "sunk").length;
    const head = document.createElement("div");
    head.className = "crew__head";
    head.textContent = `A FLOTE ${afloat}/${entries.length}`;

    const list = document.createElement("ol");
    list.className = "crew__list";
    // Afloat first (seat order), sunk last: the eye reads who is still in it.
    const ordered = [
      ...entries.filter((e) => e.status !== "sunk"),
      ...entries.filter((e) => e.status === "sunk"),
    ];
    for (const e of ordered) {
      const li = document.createElement("li");
      li.className = `crew__row crew__row--${e.status}`;
      if (e.self) li.classList.add("crew__row--self");
      li.style.setProperty("--crew-color", e.color);
      const dot = document.createElement("span");
      dot.className = "crew__dot";
      const name = document.createElement("span");
      name.className = "crew__name";
      name.textContent = e.self ? `${e.name} (vos)` : e.name;
      li.append(dot, name);
      list.append(li);
    }
    this.crewEl.replaceChildren(head, list);
    this.crewEl.hidden = false;
  }

  /** Shows a countdown label ("3" / "2" / "1" / "YA"), or hides it when null. */
  showCountdown(text: string | null): void {
    if (text === null) {
      this.countdownEl.classList.remove("is-shown");
      this.countdownEl.textContent = "";
      return;
    }
    if (this.countdownEl.textContent === text) return;
    this.countdownEl.textContent = text;
    this.countdownEl.classList.remove("is-shown");
    void this.countdownEl.offsetWidth; // reflow to restart the pop animation
    this.countdownEl.classList.add("is-shown");
  }

  setTime(seconds: number): void {
    this.timeEl.textContent = seconds.toFixed(1);
  }

  setBest(best: number): void {
    this.bestEl.textContent = best > 0 ? `MEJOR: ${best.toFixed(1)} s` : "";
  }

  showTime(visible: boolean): void {
    this.timeEl.style.visibility = visible ? "visible" : "hidden";
  }

  showStart(): void {
    this.titleEl.textContent = "CANNON DODGE";
    this.subtitleEl.textContent = "presiona ENTER o toca para empezar";
    this.scoreLineEl.textContent = "";
    this.hintEl.style.display = "block";
    this.leaderboard.clear();
    this.overlayEl.classList.remove("hidden");
  }

  showGameOver(score: number, best: number): void {
    this.titleEl.textContent = "¡TE HUNDIERON!";
    this.subtitleEl.textContent = "presiona ENTER o toca para reintentar";
    this.scoreLineEl.textContent =
      score >= best && score > 0
        ? `AGUANTASTE ${score.toFixed(1)} s — ¡NUEVO RÉCORD!`
        : `AGUANTASTE ${score.toFixed(1)} s  ·  MEJOR: ${best.toFixed(1)} s`;
    this.hintEl.style.display = "none";
    this.overlayEl.classList.remove("hidden");
  }

  /** Modo sala: al hundirte se sigue viendo la isla, con esta banda al pie. */
  showSpectate(score: number): void {
    this.overlayEl.classList.add("hidden");
    this.spectateEl.textContent =
      `TE HUNDIERON A LOS ${score.toFixed(1)} s · mirando a los demás`;
    this.spectateEl.classList.add("is-shown");
  }

  hideSpectate(): void {
    this.spectateEl.classList.remove("is-shown");
  }

  /** Muestra el ranking global del juego en la pantalla de game-over. */
  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  hide(): void {
    this.overlayEl.classList.add("hidden");
  }
}
