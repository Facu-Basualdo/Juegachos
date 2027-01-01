import { HowToPanel } from "../../../shared/HowToPanel";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import type { FrameArea } from "./Camera";
import { STREAK_TO_GROW } from "./constants";
import { cutText } from "./art/glyphs";

export interface RunSummary {
  score: number;
  floors: number;
  perfects: number;
  bestStreak: number;
  bandName: string;
  best: number;
  isRecord: boolean;
}

const TITLE_COLORS = ["#d14b3c", "#2b766f", "#e07b39", "#2d67a8", "#8a4fa0"];
const SCORE_COLORS = ["#d14b3c", "#2d67a8", "#2b766f"];
const COUNT_COLORS = ["#fff6e2"];
const BANNER_SECONDS = 2.1;

function el(tag: string, className: string, parent?: HTMLElement): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  parent?.append(node);
  return node;
}

/** Capa DOM: etiqueta del puntaje, cartel de franja, inicio y fin de partida. */
export class Hud {
  private readonly tagEl: HTMLElement;
  private readonly scoreEl: HTMLElement;
  private readonly floorEl: HTMLElement;
  private readonly pips: HTMLElement[] = [];
  private readonly streakEl: HTMLElement;
  private readonly growEl: HTMLElement;
  private readonly bandEl: HTMLElement;
  private readonly overlayEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly cardEl: HTMLElement;
  private readonly resultEl: HTMLElement;
  private readonly promptEl: HTMLElement;
  private readonly hintEl: HTMLElement;
  private readonly ruleEl: HTMLElement;
  private readonly countdownEl: HTMLElement;
  private readonly leaderboard = new LeaderboardPanel();
  private bandLeft = 0;
  /** Zona que deja libre la tarjeta del final; se reusa el mismo objeto. */
  private readonly area: FrameArea = { left: 0, top: 0, right: 1, bottom: 1 };

  constructor(container: HTMLElement) {
    const hud = el("div", "hud");
    this.tagEl = el("div", "tag", hud);
    this.scoreEl = el("div", "tag__score", this.tagEl);
    this.floorEl = el("div", "tag__floor", this.tagEl);
    this.streakEl = el("div", "tag__streak", this.tagEl);
    for (let i = 0; i < STREAK_TO_GROW; i++) this.pips.push(el("i", "tag__pip", this.streakEl));
    this.growEl = el("span", "tag__grow", this.streakEl);
    this.bandEl = el("div", "band", hud);

    this.overlayEl = el("div", "overlay");
    this.titleEl = el("h1", "overlay__title", this.overlayEl);
    this.cardEl = el("div", "card", this.overlayEl);
    this.resultEl = el("div", "result", this.cardEl);
    this.promptEl = el("div", "card__prompt", this.cardEl);
    this.hintEl = el("div", "card__hint", this.cardEl);
    this.hintEl.textContent = "Espacio, clic o toque para soltar";
    this.ruleEl = el("div", "card__rule", this.cardEl);
    this.ruleEl.textContent = `Lo que sobra se corta. Con ${STREAK_TO_GROW} perfectos seguidos el bloque vuelve a crecer.`;
    this.leaderboard.mount(this.cardEl);
    new HowToPanel("stack-tower").follow(this.leaderboard).hides(".card__hint");
    this.leaderboard.clear();

    this.countdownEl = el("div", "countdown");
    container.append(hud, this.overlayEl, this.countdownEl);
  }

  update(dt: number): void {
    if (this.bandLeft <= 0) return;
    this.bandLeft -= dt;
    if (this.bandLeft <= 0) this.bandEl.classList.remove("is-shown");
  }

  /** Muestra "3" / "2" / "1" / "YA", o lo saca con null. */
  showCountdown(text: string | null): void {
    const c = this.countdownEl;
    if (text === null) {
      c.classList.remove("is-shown");
      c.replaceChildren();
      c.dataset.label = "";
      return;
    }
    if (c.dataset.label === text) return;
    c.dataset.label = text;
    c.innerHTML = cutText(text, { colors: COUNT_COLORS, tilt: 5 });
    c.classList.remove("is-shown");
    // Fuerza el reflow para que la animacion arranque de nuevo.
    void c.offsetWidth;
    c.classList.add("is-shown");
  }

  setScore(score: number, floors: number, streak: number, full: boolean): void {
    this.growEl.textContent = full ? "completo" : "crece";
    this.scoreEl.innerHTML = cutText(String(score), { colors: SCORE_COLORS, tilt: 4 });
    this.scoreEl.setAttribute("aria-label", `${score} puntos`);
    this.floorEl.textContent = floors === 1 ? "1 piso" : `${floors} pisos`;
    this.pips.forEach((p, i) => p.classList.toggle("is-on", streak > i));
    this.streakEl.classList.toggle("is-growing", streak >= STREAK_TO_GROW);
  }

  /** Pequeno salto de la etiqueta al sumar. */
  bump(strong: boolean): void {
    this.scoreEl.classList.remove("is-bump", "is-bump-strong");
    void this.scoreEl.offsetWidth;
    this.scoreEl.classList.add(strong ? "is-bump-strong" : "is-bump");
  }

  /** Cartel corto: la franja nueva o el estreno de un movimiento. */
  showBanner(text: string): void {
    this.bandEl.textContent = text;
    this.bandEl.classList.add("is-shown");
    this.bandLeft = BANNER_SECONDS;
  }

  showTag(visible: boolean): void {
    this.tagEl.classList.toggle("is-shown", visible);
    if (!visible) {
      this.bandLeft = 0;
      this.bandEl.classList.remove("is-shown");
    }
  }

  showStart(best: number): void {
    this.titleEl.setAttribute("aria-label", "Torre Infinita");
    this.titleEl.innerHTML =
      cutText("TORRE", { colors: TITLE_COLORS, tilt: 6 }) + cutText("INFINITA", { colors: [...TITLE_COLORS].reverse(), tilt: 6 });
    this.resultEl.replaceChildren();
    this.promptEl.textContent = "Tocá la pantalla o apretá Enter";
    if (best > 0) el("span", "card__best", this.promptEl).textContent = `Tu mejor: ${best}`;
    this.leaderboard.clear();
    this.overlayEl.className = "overlay overlay--start";
  }

  showGameOver(r: RunSummary): void {
    this.titleEl.replaceChildren();
    const head = el("div", "result__head");
    head.textContent = r.isRecord ? "¡Tu mejor torre!" : "Se cayó el bloque";
    const score = el("div", "result__score");
    score.innerHTML = cutText(String(r.score), { colors: SCORE_COLORS, tilt: 5 });
    score.setAttribute("aria-label", `${r.score} puntos`);
    const unit = el("div", "result__unit");
    unit.textContent = r.isRecord ? "puntos" : `puntos · tu mejor: ${r.best}`;
    const stats = el("div", "result__stats");
    for (const [value, label] of [[r.floors, r.floors === 1 ? "piso" : "pisos"], [r.perfects, r.perfects === 1 ? "perfecto" : "perfectos"], [r.bestStreak, "mejor racha"]]) {
      const cell = el("div", "result__stat", stats);
      el("b", "", cell).textContent = String(value);
      el("span", "", cell).textContent = String(label);
    }
    const band = el("div", "result__band");
    band.textContent = `Llegaste a: ${r.bandName}`;
    this.resultEl.replaceChildren(head, score, unit, stats, band);
    this.promptEl.textContent = "Tocá o apretá Enter para otra torre";
    this.overlayEl.className = "overlay overlay--over";
    this.cardEl.scrollTop = 0;
  }

  /** Ranking global en la pantalla de fin de partida. */
  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  hide(): void {
    this.overlayEl.className = "overlay hidden";
  }

  /** Que parte de la pantalla queda libre al lado (o arriba) de la tarjeta. */
  freeArea(): FrameArea {
    const a = this.area;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const card = this.cardEl.getBoundingClientRect();
    a.left = 0;
    a.top = 0.02;
    a.right = 1;
    a.bottom = 0.99;
    if (card.width === 0) return a;
    if (card.left > w * 0.42) a.right = card.left / w;
    else {
      // En el celu: arriba de la tarjeta, aunque quede chica, nunca menos de un cuarto.
      a.top = 64 / h;
      a.bottom = Math.max(0.3, (card.top - 6) / h);
    }
    return a;
  }
}
