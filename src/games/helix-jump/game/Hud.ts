import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import { COMBO_PER_FIRE, FLOORS_PER_LEVEL } from "./constants";
import { ToyText, buildTitle } from "./toyText";

const TITLE_COLORS = ["#ff3f78", "#ffb400", "#14b8b0", "#2f7bff", "#7a45ff", "#ff8b2b"];
const FLOATERS = 8;

function div(className: string, parent?: HTMLElement): HTMLDivElement {
  const el = document.createElement("div");
  el.className = className;
  parent?.append(el);
  return el;
}

/** Reinicia una animacion CSS que se dispara con una clase. */
function replay(el: Element, className: string): void {
  el.classList.remove(className);
  void el.getBoundingClientRect();
  el.classList.add(className);
}

/** Todo lo que es DOM: marcador, carteles, pantalla de inicio y de game over. */
export class Hud {
  private readonly hudEl: HTMLDivElement;
  private readonly score = new ToyText("toy--score");
  private readonly levelEl: HTMLDivElement;
  private readonly beads: HTMLElement[] = [];
  private readonly streakEl: HTMLDivElement;
  private readonly streakText: HTMLSpanElement;
  private readonly pips: HTMLElement[] = [];
  private shownCombo = -1;
  private shownFire = -1;
  private readonly toast = new ToyText("toy--toast");
  private readonly countdownEl: HTMLDivElement;
  private readonly countdown = new ToyText("toy--countdown");
  private readonly floaters: ToyText[] = [];
  private floater = 0;

  private readonly overlayEl: HTMLDivElement;
  private readonly panelEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly overTitle = new ToyText("toy--over");
  private readonly resultEl: HTMLDivElement;
  private readonly bestEl: HTMLDivElement;
  private readonly actionEl: HTMLDivElement;
  private readonly leaderboard = new LeaderboardPanel();

  constructor(container: HTMLElement) {
    this.hudEl = div("hud", container);
    this.hudEl.append(this.score.root);

    const level = div("hud__level", this.hudEl);
    this.levelEl = div("hud__level-name", level);
    const beads = div("hud__beads", level);
    for (let i = 0; i < FLOORS_PER_LEVEL; i++) this.beads.push(div("hud__bead", beads));

    this.streakEl = div("hud__streak", this.hudEl);
    this.streakText = document.createElement("span");
    const pips = div("hud__pips");
    for (let i = 0; i < COMBO_PER_FIRE; i++) this.pips.push(div("hud__pip", pips));
    this.streakEl.append(this.streakText, pips);

    for (let i = 0; i < FLOATERS; i++) {
      const floater = new ToyText("toy--floater");
      this.hudEl.append(floater.root);
      this.floaters.push(floater);
    }
    this.hudEl.append(this.toast.root);

    this.overlayEl = div("overlay", container);
    const head = div("overlay__head", this.overlayEl);
    this.titleEl = buildTitle(["HELIX", "JUMP"], TITLE_COLORS);
    head.append(this.titleEl, this.overTitle.root);
    this.panelEl = div("overlay__panel", this.overlayEl);
    this.resultEl = div("overlay__result", this.panelEl);
    this.bestEl = div("overlay__best", this.panelEl);
    this.actionEl = div("overlay__action", this.panelEl);
    this.leaderboard.mount(this.panelEl);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("helix-jump").follow(this.leaderboard);
    this.leaderboard.clear();

    const countdown = div("countdown", container);
    countdown.append(this.countdown.root);
    this.countdownEl = countdown;
  }

  setScore(score: number, pop = true): void {
    this.score.set(String(score));
    if (pop) replay(this.score.root, "is-pop");
  }

  /** `floor`: pisos pasados. Diez cuentas por nivel. */
  setProgress(floor: number): void {
    this.levelEl.textContent = `Nivel ${Math.floor(floor / FLOORS_PER_LEVEL) + 1}`;
    const inLevel = floor % FLOORS_PER_LEVEL;
    this.beads.forEach((bead, i) => bead.classList.toggle("is-on", i < inLevel));
  }

  /**
   * Racha de pisos sin picar y cargas de fuego listas para romper. Se puede llamar
   * cada cuadro. Al cortarse, el cartel se va solo con el ultimo valor a la vista.
   */
  setStreak(combo: number, fire: number): void {
    if (combo === this.shownCombo && fire === this.shownFire) return;
    this.shownCombo = combo;
    this.shownFire = fire;
    const shown = combo >= 2 || fire > 0;
    this.streakEl.classList.toggle("is-shown", shown);
    if (!shown) return;
    this.streakEl.classList.toggle("is-fire", fire > 0);
    this.streakText.textContent = fire > 0 ? `Racha x${combo} · ¡en llamas!` : `Racha x${combo}`;
    const filled = fire > 0 ? Math.min(fire, COMBO_PER_FIRE) : combo % COMBO_PER_FIRE;
    this.pips.forEach((pip, i) => pip.classList.toggle("is-on", i < filled));
  }

  /** "+3" que sale de la pelota. `x`, `y` en pixeles de pantalla. */
  float(text: string, x: number, y: number, hot: boolean): void {
    const floater = this.floaters[this.floater];
    this.floater = (this.floater + 1) % FLOATERS;
    floater.set(text);
    const { root } = floater;
    root.style.left = `${x}px`;
    root.style.top = `${y}px`;
    root.classList.toggle("is-hot", hot);
    replay(root, "is-up");
  }

  showToast(text: string): void {
    this.toast.set(text);
    replay(this.toast.root, "is-shown");
  }

  showCountdown(text: string | null): void {
    if (text === null) {
      this.countdownEl.classList.remove("is-shown");
      return;
    }
    this.countdown.set(text);
    replay(this.countdownEl, "is-shown");
  }

  showStart(best: number): void {
    this.hudEl.classList.add("is-hidden");
    this.overlayEl.className = "overlay is-start";
    this.resultEl.textContent = "";
    this.bestEl.textContent = best > 0 ? `Tu mejor: ${best}` : "";
    this.actionEl.textContent = "Tocá la pantalla o apretá ENTER";
    this.leaderboard.clear();
  }

  showGameOver(score: number, best: number, isRecord: boolean, floors: number, retry: boolean): void {
    this.hudEl.classList.add("is-hidden");
    this.overlayEl.className = "overlay is-over";
    this.overTitle.set(isRecord ? "¡RÉCORD!" : "¡PLOP!");
    this.resultEl.textContent = String(score);
    const where = `${floors} ${floors === 1 ? "piso" : "pisos"}`;
    this.bestEl.textContent = isRecord ? `${where} · tu mejor marca` : `${where} · tu mejor: ${best}`;
    this.actionEl.textContent = retry ? "Tocá o apretá ENTER para otra" : "";
    this.panelEl.scrollTop = 0;
  }

  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  hideOverlay(): void {
    this.overlayEl.className = "overlay is-hidden";
    this.hudEl.classList.remove("is-hidden");
    this.leaderboard.clear();
  }
}
