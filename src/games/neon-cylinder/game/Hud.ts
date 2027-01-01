import { HowToPanel } from "../../../shared/HowToPanel";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { JUMP_ATTRIBUTE } from "./InputController";

function el(className: string, parent?: HTMLElement): HTMLDivElement {
  const node = document.createElement("div");
  node.className = className;
  parent?.append(node);
  return node;
}

/** Lo que se lee encima del tunel: puntaje y zona, avisos, boton de salto y las pantallas. */
export class Hud {
  private readonly container: HTMLElement;
  private readonly hud: HTMLDivElement;
  private readonly scoreEl: HTMLDivElement;
  private readonly zoneEl: HTMLDivElement;
  private readonly popEl: HTMLDivElement;
  private readonly bannerEl: HTMLDivElement;
  private readonly overlayEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly subtitleEl: HTMLDivElement;
  private readonly resultEl: HTMLDivElement;
  private readonly resultScoreEl: HTMLDivElement;
  private readonly resultNoteEl: HTMLDivElement;
  private readonly bestEl: HTMLDivElement;
  private readonly countdownEl: HTMLDivElement;
  private readonly leaderboard = new LeaderboardPanel();
  private shownScore = -1;

  constructor(container: HTMLElement, onActivate: () => void) {
    this.container = container;
    this.hud = el("hud");
    this.scoreEl = el("hud__score", this.hud);
    this.zoneEl = el("hud__zone", this.hud);
    this.popEl = el("hud__pop", this.hud);

    this.bannerEl = el("banner");

    const touch = el("touch");
    touch.innerHTML =
      `<span class="touch__side">&lsaquo;<small>girar</small></span>` +
      `<div class="touch__jump" ${JUMP_ATTRIBUTE}><svg viewBox="0 0 40 40" aria-hidden="true">` +
      `<path d="M20 33V9M10 18 20 8l10 10" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linejoin="miter"/></svg>Saltar</div>` +
      `<span class="touch__side">&rsaquo;<small>girar</small></span>`;

    this.overlayEl = el("overlay");
    this.titleEl = el("overlay__title", this.overlayEl);
    this.resultEl = el("overlay__result", this.overlayEl);
    this.resultScoreEl = el("overlay__score", this.resultEl);
    this.resultNoteEl = el("overlay__note", this.resultEl);
    this.subtitleEl = el("overlay__subtitle", this.overlayEl);
    this.bestEl = el("overlay__best", this.overlayEl);
    this.leaderboard.mount(this.overlayEl);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("neon-cylinder").follow(this.leaderboard);
    this.leaderboard.clear();

    this.countdownEl = el("countdown");
    container.append(this.hud, this.bannerEl, touch, this.overlayEl, this.countdownEl);

    this.overlayEl.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      onActivate();
    });
    window.addEventListener("keydown", (e) => {
      if ((e.code === "Space" || e.code === "Enter") && !e.repeat) onActivate();
    });
  }

  /** Color de la zona: lo toman el HUD y las pantallas. */
  setAccent(color: string): void {
    this.container.style.setProperty("--zone", color);
  }

  setScore(score: number): void {
    if (score === this.shownScore) return;
    this.shownScore = score;
    this.scoreEl.textContent = String(score);
  }

  setZone(name: string): void {
    this.zoneEl.textContent = name;
  }

  /** Cartel de la zona a la que se acaba de entrar. */
  announceZone(name: string): void {
    this.bannerEl.textContent = name;
    restart(this.bannerEl);
  }

  /** Premio recien cobrado, al lado del puntaje. */
  pop(text: string): void {
    this.popEl.textContent = text;
    restart(this.popEl);
  }

  /** Muestra "3" / "2" / "1" / "YA", o lo oculta con null. */
  showCountdown(text: string | null): void {
    if (text === null) {
      this.countdownEl.classList.remove("is-shown");
      this.countdownEl.textContent = "";
      return;
    }
    if (this.countdownEl.textContent === text) return;
    this.countdownEl.textContent = text;
    restart(this.countdownEl);
  }

  showStart(best: number): void {
    this.setTitle("Neon", "Vortex");
    this.overlayEl.classList.remove("hidden", "overlay--end");
    this.container.dataset.screen = "menu";
    this.subtitleEl.textContent = "Tocá la pantalla o presioná Enter";
    this.resultEl.hidden = true;
    this.bestEl.textContent = best > 0 ? `Tu mejor: ${best}` : "";
    this.leaderboard.clear();
  }

  showGameOver(score: number, best: number, record: boolean, zone: string): void {
    this.setTitle("Hasta", "acá");
    this.overlayEl.classList.add("overlay--end");
    this.overlayEl.classList.remove("hidden");
    this.container.dataset.screen = "menu";
    this.resultEl.hidden = false;
    this.resultScoreEl.textContent = String(score);
    this.resultNoteEl.textContent = record ? `Nuevo récord, en ${zone}` : `Llegaste a ${zone}.` + (best > 0 ? ` Tu mejor: ${best}` : "");
    this.bestEl.textContent = "";
    this.subtitleEl.textContent = "Tocá o presioná Enter para volver";
  }

  /** Muestra el ranking global del juego en la pantalla de game-over. */
  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  /** Saca las pantallas y deja el HUD de la partida. */
  showPlay(): void {
    this.overlayEl.classList.add("hidden");
    this.container.dataset.screen = "play";
    this.popEl.classList.remove("is-shown");
    this.bannerEl.classList.remove("is-shown");
  }

  private setTitle(first: string, second: string): void {
    this.titleEl.innerHTML = `<span>${first}</span><span>${second}</span>`;
  }
}

/** Vuelve a correr la animacion de la clase `is-shown`. */
function restart(node: HTMLElement): void {
  node.classList.remove("is-shown");
  void node.offsetWidth;
  node.classList.add("is-shown");
}
