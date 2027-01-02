import { HowToPanel } from "../../../shared/HowToPanel";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { LEVEL_TIME, LIVES } from "./constants";

const BIRD_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 13l6-3a6 6 0 0 1 11-2l4 2-4 1.5A8 8 0 0 1 11 19c-3 0-5-1.500-6-4z" fill="#b8642c" stroke="#3a2115" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 12q4 3 8 .5" fill="none" stroke="#1f9aa0" stroke-width="2.400"/><circle cx="16.500" cy="8.500" r="1.100" fill="#3a2115"/></svg>';

/** Lo que dura el dia en el mapa compartido (DAY_S del server). */
const ARENA_DAY = 75;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent?: HTMLElement, text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = cls;
  if (text) node.textContent = text;
  parent?.append(node);
  return node;
}

/**
 * HUD de Hornero. Solo toca el DOM cuando un valor cambia: se lo llama en cada cuadro.
 */
export class Hud {
  readonly actButton: HTMLButtonElement;
  private readonly bar: HTMLDivElement;
  private readonly scoreEl: HTMLDivElement;
  private readonly livesEl: HTMLDivElement;
  private readonly levelEl: HTMLDivElement;
  private readonly sunEl: HTMLDivElement;
  private readonly trackEl: HTMLDivElement;
  private readonly bannerEl: HTMLDivElement;
  private readonly countdownEl: HTMLDivElement;
  private readonly overlayEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly subtitleEl: HTMLDivElement;
  private readonly finalEl: HTMLDivElement;
  private readonly optsEl: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly leaderboard = new LeaderboardPanel();
  private readonly sig = new Map<string, string>();
  private bannerTimer = 0;

  constructor(container: HTMLElement) {
    this.bar = el("div", "hr-bar", container);
    const left = el("div", "hr-bar__col", this.bar);
    this.scoreEl = el("div", "hr-score", left, "0");
    this.livesEl = el("div", "hr-lives", left);
    const mid = el("div", "hr-bar__mid", this.bar);
    this.levelEl = el("div", "hr-level", mid);
    this.trackEl = el("div", "hr-track", mid);
    this.sunEl = el("div", "hr-sun", this.trackEl);
    const right = el("div", "hr-bar__btns", this.bar);
    this.muteBtn = el("button", "hr-btn", right);
    this.muteBtn.type = "button";
    this.pauseBtn = el("button", "hr-btn", right, "II");
    this.pauseBtn.type = "button";
    this.pauseBtn.setAttribute("aria-label", "Pausa");

    this.bannerEl = el("div", "hr-banner", container);
    this.actButton = el("button", "hr-act", container, "BARRO");
    this.actButton.type = "button";
    this.countdownEl = el("div", "countdown", container);

    this.overlayEl = el("div", "overlay", container);
    this.titleEl = el("div", "overlay__title", this.overlayEl);
    this.subtitleEl = el("div", "overlay__subtitle", this.overlayEl);
    this.finalEl = el("div", "overlay__score", this.overlayEl);
    this.optsEl = el("div", "hr-opts", this.overlayEl);
    this.optsEl.addEventListener("pointerdown", (e) => e.stopPropagation());
    this.hintEl = el("div", "overlay__hint", this.overlayEl);
    this.leaderboard.mount(this.overlayEl);
    new HowToPanel("hornero").follow(this.leaderboard);
    this.leaderboard.clear();
  }

  onButtons(pause: () => void, mute: () => boolean, muted: boolean): void {
    const paint = (off: boolean) => {
      this.muteBtn.textContent = "♪";
      this.muteBtn.classList.toggle("is-off", off);
      this.muteBtn.setAttribute("aria-label", off ? "Activar sonido" : "Silenciar");
    };
    paint(muted);
    const bind = (btn: HTMLButtonElement, run: () => void) => {
      btn.addEventListener("pointerdown", (e) => e.stopPropagation());
      btn.addEventListener("click", () => {
        btn.blur();
        run();
      });
    };
    bind(this.pauseBtn, pause);
    bind(this.muteBtn, () => paint(mute()));
    this.paintMute = paint;
  }

  paintMute: (off: boolean) => void = () => {};

  /** Selector de jugadores y de patio de arranque, en la pantalla de inicio. */
  setOptions(duo: boolean, levels: number[], level: number, onDuo: (duo: boolean) => void, onLevel: (level: number) => void): void {
    this.optsEl.replaceChildren();
    const group = (cls: string, items: { text: string; on: boolean; pick: () => void }[]) => {
      const box = el("div", `hr-opts__row ${cls}`, this.optsEl);
      for (const it of items) {
        const b = el("button", "hr-chip", box, it.text);
        b.type = "button";
        b.setAttribute("aria-pressed", String(it.on));
        b.addEventListener("click", () => {
          b.blur();
          it.pick();
        });
      }
    };
    group("hr-opts__row--duo", [
      { text: "1 jugador", on: !duo, pick: () => onDuo(false) },
      { text: "2 en el teclado", on: duo, pick: () => onDuo(true) },
    ]);
    if (levels.length > 1) {
      group(
        "",
        levels.map((l) => ({ text: `Patio ${l + 1}`, on: l === level, pick: () => onLevel(l) })),
      );
    }
    if (duo) el("div", "hr-opts__note", this.optsEl, "Uno: WASD y espacio. Dos: flechas y Enter. De a dos no suma al ranking.");
  }

  private once(key: string, value: string, apply: () => void): void {
    if (this.sig.get(key) === value) return;
    this.sig.set(key, value);
    apply();
  }

  showPlaying(on: boolean, room = false): void {
    document.body.classList.toggle("is-playing", on);
    document.body.classList.toggle("is-room", room);
    this.pauseBtn.hidden = room;
  }

  update(score: number, lives: number, level: number, name: string, food: number, timeLeft: number, night: boolean): void {
    this.once("score", String(score), () => (this.scoreEl.textContent = score.toLocaleString("es-AR")));
    this.once("lives", String(lives), () => {
      this.livesEl.innerHTML = BIRD_ICON.repeat(Math.max(0, lives));
      this.livesEl.setAttribute("aria-label", `${lives} de ${LIVES} vidas`);
    });
    this.once("level", `${level}:${food}`, () => (this.levelEl.textContent = `${level + 1}. ${name} · faltan ${food}`));
    this.paintSun(night ? 1 : 1 - timeLeft / LEVEL_TIME, night, timeLeft);
  }

  /** Mapa compartido: en vez de vidas se cuenta a los que quedan en pie. */
  updateArena(score: number, alive: number, total: number, name: string, food: number, day: number, night: boolean): void {
    this.once("lives", `arena:${alive}/${total}`, () => {
      this.livesEl.textContent = `quedan ${alive} de ${total}`;
      this.livesEl.removeAttribute("aria-label");
    });
    this.once("score", String(score), () => (this.scoreEl.textContent = score.toLocaleString("es-AR")));
    this.once("level", `${name}:${food}`, () => (this.levelEl.textContent = `${name} · faltan ${food}`));
    this.paintSun(night ? 1 : 1 - day / ARENA_DAY, night, day);
  }

  /** Don Overo viene por uno: la barra se enciende. */
  setHunted(on: boolean): void {
    this.once("hunted", String(on), () => this.bar.classList.toggle("is-hunted", on));
  }

  private paintSun(p: number, night: boolean, timeLeft: number): void {
    this.once("sun", p.toFixed(3), () => (this.sunEl.style.left = `${Math.max(0, Math.min(1, p)) * 100}%`));
    this.once("night", `${night}:${timeLeft < 20}`, () => {
      this.trackEl.classList.toggle("is-night", night);
      this.trackEl.classList.toggle("is-low", !night && timeLeft < 20);
    });
  }

  banner(text: string, ms = 1400, tone = ""): void {
    window.clearTimeout(this.bannerTimer);
    this.bannerEl.textContent = text;
    this.bannerEl.className = `hr-banner ${tone}`;
    void this.bannerEl.offsetWidth;
    this.bannerEl.classList.add("is-shown");
    if (ms > 0) this.bannerTimer = window.setTimeout(() => this.bannerEl.classList.remove("is-shown"), ms);
  }

  /** Terminada la partida propia en sala: los patios de los demas a pantalla completa. */
  showWatching(on: boolean): void {
    document.body.classList.toggle("is-watching", on);
  }

  hideBanner(): void {
    window.clearTimeout(this.bannerTimer);
    this.bannerEl.classList.remove("is-shown");
  }

  showCountdown(text: string | null): void {
    this.countdownEl.classList.remove("is-shown");
    this.countdownEl.textContent = text ?? "";
    if (text === null) return;
    void this.countdownEl.offsetWidth;
    this.countdownEl.classList.add("is-shown");
  }

  showStart(best: number): void {
    this.overlayEl.classList.remove("hidden");
    this.titleEl.textContent = "Hornero";
    this.subtitleEl.textContent = "Levantá paredes de barro de un picotazo, comé todo lo del patio y que no te agarre Don Overo, que te persigue sin parar.";
    this.finalEl.textContent = `Mejor: ${best.toLocaleString("es-AR")}`;
    this.finalEl.hidden = best <= 0;
    this.optsEl.hidden = false;
    this.hintEl.textContent = "tocá la pantalla o presioná ENTER";
    this.leaderboard.clear();
  }

  showGameOver(title: string, detail: string, score: number): void {
    this.overlayEl.classList.remove("hidden");
    this.titleEl.textContent = title;
    this.subtitleEl.textContent = detail;
    this.finalEl.hidden = false;
    this.finalEl.textContent = score.toLocaleString("es-AR");
    this.hintEl.textContent = "tocá la pantalla o presioná ENTER para jugar de nuevo";
  }

  hideOverlay(): void {
    this.overlayEl.classList.add("hidden");
  }

  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  hideRanking(): void {
    this.leaderboard.clear();
  }
}
