import { HowToPanel } from "../../../shared/HowToPanel";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { POINTS_PER_GEM } from "./constants";

const GEM_SVG = `<svg class="gem" viewBox="0 0 20 28" aria-hidden="true"><path fill="#4ff0e6" d="M10 0 20 11 10 14Z"/><path fill="#9cfff6" d="M10 0 0 11l10 3Z"/><path fill="#16b8cf" d="M0 11l10 17V14Z"/><path fill="#0e93b4" d="M20 11 10 28V14Z"/></svg>`;

function el(tag: string, className: string, parent?: HTMLElement): HTMLElement {
  const e = document.createElement(tag);
  e.className = className;
  parent?.append(e);
  return e;
}

/** Titulo en letras sueltas, para que reboten en ola. */
function bouncingTitle(words: string[]): HTMLElement {
  const title = el("h1", "title");
  title.setAttribute("aria-label", words.join(" "));
  let i = 0;
  for (const word of words) {
    const w = el("span", "title__word", title);
    w.setAttribute("aria-hidden", "true");
    for (const ch of word) {
      const s = el("span", "title__letter", w);
      s.textContent = ch;
      s.style.setProperty("--i", String(i++));
    }
  }
  return title;
}

/** Marcador en partida, avisos, cuenta regresiva y las pantallas de inicio y final. */
export class Hud {
  private readonly hud: HTMLElement;
  private readonly scoreEl: HTMLElement;
  private readonly metresEl: HTMLElement;
  private readonly gemsEl: HTMLElement;
  private readonly toastEl: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly bestEl: HTMLElement;
  private readonly finalEl: HTMLElement;
  private readonly breakdownEl: HTMLElement;
  private readonly causeEl: HTMLElement;
  private readonly recordEl: HTMLElement;
  private readonly hintEl: HTMLElement;
  private readonly countdownEl: HTMLElement;
  private readonly leaderboard = new LeaderboardPanel();
  private toastTimer = 0;
  private shown = { score: -1, metres: -1, gems: -1 };

  constructor(container: HTMLElement, onActivate: () => void) {
    this.hud = el("div", "hud", container);
    this.scoreEl = el("div", "hud__score", this.hud);
    const row = el("div", "hud__row", this.hud);
    this.metresEl = el("span", "hud__metres", row);
    const gems = el("span", "hud__gems", row);
    gems.innerHTML = GEM_SVG;
    this.gemsEl = el("span", "", gems);
    this.toastEl = el("div", "toast", this.hud);

    this.overlay = el("div", "overlay", container);
    const top = el("div", "overlay__top", this.overlay);
    top.append(bouncingTitle(["BOUNCE", "RUSH"]));
    this.bestEl = el("div", "overlay__best", top);
    this.causeEl = el("div", "over__cause", top);
    this.finalEl = el("div", "over__score", top);
    this.breakdownEl = el("div", "over__breakdown", top);
    this.recordEl = el("div", "over__record", top);

    const bottom = el("div", "overlay__bottom", this.overlay);
    this.leaderboard.mount(bottom);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("jump-ball").follow(this.leaderboard);
    this.leaderboard.clear();
    this.hintEl = el("div", "overlay__hint", this.overlay);

    this.countdownEl = el("div", "countdown", container);

    // Arranca tocando cualquier lado; el ranking corta la propagacion de los suyos.
    this.overlay.addEventListener("pointerdown", onActivate);
    window.addEventListener("keydown", (e) => {
      if (e.repeat || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "Space" || e.code === "Enter") onActivate();
    });
  }

  setStats(score: number, metres: number, gems: number): void {
    if (score !== this.shown.score) this.scoreEl.textContent = String(score);
    if (metres !== this.shown.metres) this.metresEl.textContent = `${metres} m`;
    if (gems !== this.shown.gems) {
      this.gemsEl.textContent = String(gems);
      if (gems > this.shown.gems && gems > 0) this.pop(this.gemsEl.parentElement!);
    }
    this.shown.score = score;
    this.shown.metres = metres;
    this.shown.gems = gems;
  }

  private pop(e: HTMLElement): void {
    e.classList.remove("is-pop");
    void e.offsetWidth;
    e.classList.add("is-pop");
  }

  /** Aviso corto debajo del marcador. `quiet` = el momento del dia, mas chico. */
  toast(text: string, quiet = false): void {
    // Una explicacion no la pisa el paisaje.
    if (quiet && this.toastEl.classList.contains("is-on") && !this.toastEl.classList.contains("toast--quiet")) return;
    this.toastEl.textContent = text;
    this.toastEl.classList.toggle("toast--quiet", quiet);
    this.toastEl.classList.add("is-on");
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove("is-on"), quiet ? 2200 : 3200);
  }

  /** Numero de la cuenta ("3" / "2" / "1" / "YA"), o null para sacarlo. */
  showCountdown(text: string | null): void {
    this.countdownEl.textContent = text ?? "";
    this.countdownEl.classList.remove("is-shown");
    if (text === null) return;
    void this.countdownEl.offsetWidth;
    this.countdownEl.classList.add("is-shown");
  }

  showStart(best: number): void {
    this.overlay.dataset.mode = "start";
    this.bestEl.textContent = best > 0 ? `Tu mejor: ${best}` : "";
    this.hintEl.textContent = "Tocá la pantalla o presioná ENTER";
    this.leaderboard.clear();
    this.hud.classList.remove("is-on");
  }

  showPlaying(): void {
    this.overlay.dataset.mode = "hidden";
    this.toastEl.classList.remove("is-on");
    this.hud.classList.add("is-on");
  }

  showGameOver(o: { score: number; metres: number; gems: number; best: number; record: boolean; thorn: boolean; retry: boolean }): void {
    this.overlay.dataset.mode = "over";
    this.causeEl.textContent = o.thorn ? "Te pinchaste" : "Al mar de nubes";
    this.finalEl.textContent = String(o.score);
    this.breakdownEl.innerHTML = `<span>${o.metres} m</span><i>+</i><span>${GEM_SVG}${o.gems} x ${POINTS_PER_GEM}</span>`;
    this.recordEl.textContent = o.record ? "Nuevo récord" : `Tu mejor: ${o.best}`;
    this.recordEl.classList.toggle("is-record", o.record);
    this.hintEl.textContent = o.retry ? "Tocá la pantalla o presioná ENTER para volver a saltar" : "";
    this.hud.classList.remove("is-on");
  }

  /** Ranking global en la pantalla final. */
  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }
}
