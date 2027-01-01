import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import type { CupAnchor } from "./TableScene";

export class Hud {
  private readonly hudBar: HTMLDivElement;
  private readonly levelEl: HTMLDivElement;

  /** Nombres de quien eligio cada vaso (revelado de sala), una columna por vaso. */
  private readonly tagsEl: HTMLDivElement;

  private readonly overlayEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly subtitleEl: HTMLDivElement;
  private readonly scoreLineEl: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;

  private readonly countdownEl: HTMLDivElement;
  private readonly multiplayerStatusEl: HTMLDivElement;
  private readonly selectTimerEl: HTMLDivElement;

  private readonly leaderboard = new LeaderboardPanel();

  constructor(container: HTMLElement) {
    // 1. HUD top bar
    this.hudBar = document.createElement("div");
    this.hudBar.className = "hud-bar hidden";

    this.levelEl = document.createElement("div");
    this.levelEl.className = "hud-bar__level";
    this.levelEl.textContent = "Nivel 1";

    this.hudBar.append(this.levelEl);

    // 2. Nombres debajo de los vasos
    this.tagsEl = document.createElement("div");
    this.tagsEl.className = "cup-tags";

    // 3. Start/Game Over Overlay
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

    this.overlayEl.append(this.titleEl, this.subtitleEl, this.scoreLineEl, this.hintEl);
    this.leaderboard.mount(this.overlayEl);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("shell-game").follow(this.leaderboard);
    this.leaderboard.clear();

    // 4. Countdown Label
    this.countdownEl = document.createElement("div");
    this.countdownEl.className = "countdown";

    // 5. Multiplayer Choices Panel
    this.multiplayerStatusEl = document.createElement("div");
    this.multiplayerStatusEl.className = "multiplayer-status hidden";

    // 6. Room mode: countdown to pick a cup (auto-resolves on timeout).
    this.selectTimerEl = document.createElement("div");
    this.selectTimerEl.className = "select-timer hidden";

    container.append(
      this.hudBar,
      this.tagsEl,
      this.overlayEl,
      this.countdownEl,
      this.multiplayerStatusEl,
      this.selectTimerEl,
    );
  }

  get overlay(): HTMLDivElement {
    return this.overlayEl;
  }

  showStart(best: number | null): void {
    this.overlayEl.classList.remove("hidden");
    this.hudBar.classList.add("hidden");
    this.multiplayerStatusEl.classList.add("hidden");
    this.clearCupTags();

    this.titleEl.textContent = "El Trile";
    this.subtitleEl.textContent =
      "Mirá bien dónde queda la moneda, no le saques los ojos de encima y elegí el vaso cuando frenen.";

    if (best !== null) {
      this.scoreLineEl.textContent = `Tu mejor: nivel ${best}`;
      this.scoreLineEl.style.display = "block";
    } else {
      this.scoreLineEl.textContent = "";
      this.scoreLineEl.style.display = "none";
    }

    this.hintEl.textContent = "Tocá la pantalla o presioná ENTER";
    this.leaderboard.clear();
  }

  showGameOver(score: number, isNewBest: boolean, best: number, roomMode: boolean): void {
    this.overlayEl.classList.remove("hidden");
    this.hudBar.classList.add("hidden");
    this.multiplayerStatusEl.classList.add("hidden");
    this.clearCupTags();

    this.titleEl.textContent = isNewBest ? "Nuevo récord" : "Te la hicieron";
    this.subtitleEl.textContent = isNewBest ? "Nunca habías llegado tan lejos." : "La moneda estaba en otro vaso.";

    this.scoreLineEl.style.display = "block";
    this.scoreLineEl.textContent = `Llegaste al nivel ${score}`;

    this.hintEl.textContent = roomMode
      ? `Tu mejor: nivel ${best}`
      : `Tu mejor: nivel ${best}. Tocá o presioná ENTER para jugar de nuevo`;
  }

  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  hideOverlay(): void {
    this.overlayEl.classList.add("hidden");
    this.hudBar.classList.remove("hidden");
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
    void this.countdownEl.offsetWidth; // Reflow to reset CSS transition
    this.countdownEl.classList.add("is-shown");
  }

  showCupTags(bySlot: Map<number, string[]>, me: string, anchors: CupAnchor[]): void {
    this.clearCupTags();
    for (const [slot, names] of bySlot) {
      if (names.length === 0) continue;
      const column = document.createElement("div");
      column.className = "cup-tags__column";
      column.dataset.slot = String(slot);
      for (const name of names) {
        const tag = document.createElement("div");
        tag.className = `player-tag ${name === me ? "me" : ""}`;
        tag.textContent = name;
        column.append(tag);
      }
      this.tagsEl.append(column);
    }
    this.placeCupTags(anchors);
  }

  /** Cuelga cada columna debajo de su vaso; se repite al cambiar el tamanio de la ventana. */
  placeCupTags(anchors: CupAnchor[]): void {
    for (const column of Array.from(this.tagsEl.children) as HTMLElement[]) {
      const a = anchors.find((c) => String(c.slot) === column.dataset.slot);
      if (!a) continue;
      column.style.left = `${a.x}px`;
      column.style.top = `${a.y + 12}px`;
      column.style.maxWidth = `${a.width - 4}px`;
    }
  }

  clearCupTags(): void {
    this.tagsEl.innerHTML = "";
  }

  updateStats(level: number): void {
    this.levelEl.textContent = `Nivel ${level}`;
  }

  /** Update multiplayer choice waiting screen status */
  updateMultiplayerStatus(
    players: string[],
    choices: Record<string, number>,
    surviving: string[],
    me: string
  ): void {
    this.multiplayerStatusEl.classList.remove("hidden");
    this.multiplayerStatusEl.innerHTML = "";

    const isMeSurviving = surviving.includes(me);
    const title = document.createElement("div");
    title.className = "multiplayer-status__title";
    title.textContent = isMeSurviving
      ? "Elegí tu vaso"
      : "Quedaste afuera: mirá a los que siguen";
    this.multiplayerStatusEl.append(title);

    const list = document.createElement("div");
    list.className = "multiplayer-status__list";

    players.forEach((player) => {
      const isPlayerSurviving = surviving.includes(player);
      const hasChosen = choices[player] !== undefined;
      const item = document.createElement("div");

      let borderClass = "waiting";
      let statusText = "Pensando...";

      if (!isPlayerSurviving) {
        borderClass = "eliminated";
        statusText = "Eliminado";
      } else if (hasChosen) {
        borderClass = "ready";
        statusText = "Listo";
      }

      item.className = `multiplayer-status__item ${borderClass} ${player === me ? "me" : ""}`;
      item.innerHTML = `
        <span class="player-name">${player === me ? `${player} (vos)` : player}</span>
        <span class="status-indicator">${statusText}</span>
      `;
      list.append(item);
    });

    this.multiplayerStatusEl.append(list);
  }

  hideMultiplayerStatus(): void {
    this.multiplayerStatusEl.classList.add("hidden");
  }

  /** Room mode: seconds left to pick a cup, or null to hide the timer. */
  showSelectTimer(seconds: number | null): void {
    if (seconds === null) {
      this.selectTimerEl.classList.add("hidden");
      return;
    }
    this.selectTimerEl.classList.remove("hidden");
    this.selectTimerEl.classList.toggle("is-urgent", seconds <= 3);
    this.selectTimerEl.textContent = `Elegí tu vaso: ${seconds}s`;
  }
}
