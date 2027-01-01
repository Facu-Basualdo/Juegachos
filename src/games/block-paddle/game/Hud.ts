import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import { LIVES, POWER_NAME, POWER_TIME, type PowerId } from "./constants";
import { POWER_COLOR, POWER_ICON } from "./icons";
import type { Layout } from "./render/layout";
import { TIMED, type World } from "./sim/World";

const el = (className: string, parent?: HTMLElement): HTMLDivElement => {
  const e = document.createElement("div");
  e.className = className;
  parent?.append(e);
  return e;
};

const icon = (p: PowerId, color: string): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${POWER_ICON[p]}" fill="${color}"${p === "magnet" ? ' fill-rule="evenodd"' : ""}/></svg>`;

interface Chip {
  root: HTMLDivElement;
  bar: HTMLDivElement;
  shown: number;
}

/** Todo lo que es DOM: marcador, velas, mejoras, carteles y las pantallas de inicio y final. */
export class Hud {
  private readonly root: HTMLDivElement;
  private readonly waveEl: HTMLDivElement;
  private readonly scoreEl: HTMLDivElement;
  private readonly chainEl: HTMLDivElement;
  private readonly leftEl: HTMLDivElement;
  private readonly candles: HTMLDivElement[] = [];
  private readonly chips = new Map<PowerId, Chip>();
  private readonly toastEl: HTMLDivElement;
  private readonly overlayEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly subtitleEl: HTMLDivElement;
  private readonly scoreLineEl: HTMLDivElement;
  private readonly bestLineEl: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;
  private readonly countdownEl: HTMLDivElement;
  private readonly leaderboard = new LeaderboardPanel();
  private last = { score: -1, wave: -1, lives: -1, chain: -1, left: -1 };

  constructor(container: HTMLElement) {
    this.root = el("hud");
    const a = el("hud__panel hud__panel--a", this.root);
    this.waveEl = el("hud__wave", a);
    this.scoreEl = el("hud__score", a);
    this.leftEl = el("hud__left", a);
    const b = el("hud__panel hud__panel--b", this.root);
    const candles = el("hud__candles", b);
    for (let i = 0; i < LIVES; i++) {
      const c = el("candle", candles);
      c.innerHTML = `<svg viewBox="0 0 24 46" aria-hidden="true"><path class="candle__flame" d="M12 1 C13 6 18 9 18 14 A6 6 0 0 1 6 14 C6 10 11 7 12 1 Z"/><rect class="candle__wax" x="6" y="22" width="12" height="20" rx="1.5"/><path class="candle__base" d="M2 42 H22 V45 H2 Z"/></svg>`;
      this.candles.push(c);
    }
    this.chainEl = el("hud__chain", b);
    const chips = el("hud__chips", b);
    for (const p of TIMED) {
      const root = el("chip", chips);
      root.innerHTML = `<span class="chip__icon" style="background:${POWER_COLOR[p]}">${icon(p, "#1a1420")}</span><span class="chip__name">${POWER_NAME[p]}</span>`;
      const bar = el("chip__bar", el("chip__track", root));
      bar.style.background = POWER_COLOR[p];
      this.chips.set(p, { root, bar, shown: 0 });
    }

    this.toastEl = el("toast");

    this.overlayEl = el("overlay");
    this.titleEl = el("overlay__title", this.overlayEl);
    this.subtitleEl = el("overlay__subtitle", this.overlayEl);
    this.scoreLineEl = el("overlay__score", this.overlayEl);
    this.bestLineEl = el("overlay__best", this.overlayEl);
    this.hintEl = el("overlay__hint", this.overlayEl);
    this.leaderboard.mount(this.overlayEl);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("block-paddle").follow(this.leaderboard);
    this.leaderboard.clear();

    this.countdownEl = el("countdown");
    container.append(this.root, this.toastEl, this.overlayEl, this.countdownEl);
  }

  /** Acomoda el marcador en los muros (escritorio) o arriba de la cancha (celular). */
  place(l: Layout): void {
    this.root.classList.toggle("hud--wide", l.wide);
    const side = l.ox - 46 * l.s;
    const s = this.root.parentElement!.style;
    s.setProperty("--side", `${side}px`);
    s.setProperty("--ax", `${l.ox}px`);
    s.setProperty("--ay", `${l.oy}px`);
    s.setProperty("--aw", `${540 * l.s}px`);
    s.setProperty("--ah", `${760 * l.s}px`);
  }

  /** Se llama en cada cuadro, pero solo escribe lo que cambio. */
  sync(w: World): void {
    const { last } = this;
    if (w.score !== last.score) this.scoreEl.textContent = String((last.score = w.score));
    if (w.wave !== last.wave) this.waveEl.textContent = `Vitral ${roman((last.wave = w.wave))}`;
    if (w.remaining !== last.left) {
      last.left = w.remaining;
      this.leftEl.textContent = w.remaining === 1 ? "queda 1 vidrio" : `quedan ${w.remaining} vidrios`;
    }
    if (w.lives !== last.lives) {
      last.lives = w.lives;
      this.candles.forEach((c, i) => c.classList.toggle("is-out", i >= w.lives));
    }
    const chain = w.chain;
    if (chain !== last.chain) {
      last.chain = chain;
      const mult = Math.min(10, chain);
      this.chainEl.textContent = mult > 1 ? `×${mult}` : "";
      this.chainEl.classList.toggle("is-live", mult > 1);
      if (mult > 1) restart(this.chainEl, "is-bump");
    }
    for (const [p, chip] of this.chips) {
      const k = Math.ceil((w.powers[p] / POWER_TIME[p]) * 100);
      if (k === chip.shown) continue;
      if ((k > 0) !== chip.shown > 0) chip.root.classList.toggle("is-on", k > 0);
      chip.root.classList.toggle("is-ending", w.powers[p] < 3);
      chip.shown = k;
      chip.bar.style.transform = `scaleX(${k / 100})`;
    }
  }

  toast(text: string, small = ""): void {
    this.toastEl.textContent = text;
    if (small) el("toast__small", this.toastEl).textContent = small;
    restart(this.toastEl, "is-shown");
  }

  showCountdown(text: string | null): void {
    if (text === null) {
      this.countdownEl.classList.remove("is-shown");
      this.countdownEl.textContent = "";
      return;
    }
    if (this.countdownEl.textContent === text) return;
    this.countdownEl.textContent = text;
    restart(this.countdownEl, "is-shown");
  }

  showPlay(visible: boolean): void {
    this.root.classList.toggle("is-shown", visible);
    this.root.parentElement!.classList.toggle("is-playing", visible);
    if (!visible) this.toastEl.classList.remove("is-shown");
  }

  showStart(best: number): void {
    this.overlayEl.classList.remove("overlay--end");
    this.titleEl.textContent = "Block Paddle";
    this.subtitleEl.textContent = "Rompé el vitral con un punto de luz. Cada golpe sin volver a la barra vale más.";
    this.scoreLineEl.textContent = "";
    this.bestLineEl.textContent = best > 0 ? `Tu mejor: ${best}` : "";
    this.hintEl.textContent = "Presioná ENTER o tocá para empezar";
    this.leaderboard.clear();
    this.overlayEl.classList.remove("hidden");
  }

  showGameOver(w: World, best: number, isNewBest: boolean, canRetry: boolean): void {
    this.overlayEl.classList.add("overlay--end");
    this.titleEl.textContent = isNewBest ? "Nuevo récord" : "Se apagó la luz";
    this.subtitleEl.textContent = `Llegaste al vitral ${roman(w.wave)} · mejor cadena: ${w.bestChain} ${w.bestChain === 1 ? "golpe" : "golpes"}`;
    this.scoreLineEl.textContent = String(w.score);
    this.bestLineEl.textContent = isNewBest ? "" : `Tu mejor: ${best}`;
    this.hintEl.textContent = canRetry ? "Presioná ENTER o tocá para reintentar" : "";
    this.overlayEl.classList.remove("hidden");
  }

  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  hide(): void {
    this.overlayEl.classList.add("hidden");
  }
}

function restart(e: HTMLElement, cls: string): void {
  e.classList.remove(cls);
  void e.offsetWidth;
  e.classList.add(cls);
}

export function roman(n: number): string {
  const table: [number, string][] = [[50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let out = "";
  for (const [v, s] of table) for (; n >= v; n -= v) out += s;
  return out;
}
