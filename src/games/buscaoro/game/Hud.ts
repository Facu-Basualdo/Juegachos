import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import { STREAK_MAX, STREAK_STEP } from "./constants";
import { isMuted, toggleMute } from "./SoundEffects";

const SPEAKER = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z" fill="currentColor"/><path class="on" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="off" d="m16 9.5 5 5m0-5-5 5"/></svg>`;

export function money(n: number): string {
  return `$${Math.round(n).toLocaleString("es-AR")}`;
}

/** HUD de la lamina (DESIGN.md): tiempo, plata, faroles de la racha y las pantallas. */
export class Hud {
  private readonly root: HTMLDivElement;
  private readonly timeEl: HTMLDivElement;
  private readonly scoreEl: HTMLDivElement;
  private readonly streakEl: HTMLDivElement;
  private readonly lamps: HTMLElement[] = [];
  private readonly multEl: HTMLSpanElement;
  private readonly placeEl: HTMLDivElement;
  private readonly tipEl: HTMLDivElement;
  private readonly bannerEl: HTMLDivElement;
  private readonly countdownEl: HTMLDivElement;
  private readonly overlayEl: HTMLDivElement;
  private readonly cardEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly subtitleEl: HTMLDivElement;
  private readonly bigEl: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;
  private readonly leaderboard = new LeaderboardPanel();
  private readonly floats: HTMLDivElement;
  private readonly tags: HTMLDivElement;
  private tagEls: { root: HTMLDivElement; name: HTMLElement; score: HTMLElement; sig: string }[] = [];
  private shown = 0;
  private sig = "";
  private timeSig = -1;
  private bannerTimer = 0;

  constructor(container: HTMLElement) {
    this.root = div("bo");
    this.timeEl = div("bo__time");
    this.scoreEl = div("bo__score");
    this.streakEl = div("bo__streak");
    const steps = Math.round((STREAK_MAX - 1) / STREAK_STEP);
    for (let i = 0; i < steps; i++) {
      const lamp = document.createElement("i");
      this.lamps.push(lamp);
      this.streakEl.append(lamp);
    }
    this.multEl = document.createElement("span");
    this.streakEl.append(this.multEl);
    this.tipEl = div("bo__tip");
    this.tipEl.innerHTML = `<b>ESPACIO</b><em>TOCÁ</em> y la tirás`;
    this.bannerEl = div("bo__banner");
    const mute = document.createElement("button");
    mute.type = "button";
    mute.className = "bo__mute";
    mute.innerHTML = SPEAKER;
    const syncMute = () => {
      mute.classList.toggle("is-off", isMuted());
      mute.setAttribute("aria-label", isMuted() ? "Activar el sonido" : "Silenciar");
      mute.setAttribute("aria-pressed", String(isMuted()));
    };
    for (const ev of ["pointerdown", "touchstart", "keydown"]) mute.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    mute.addEventListener("click", () => {
      toggleMute();
      syncMute();
      mute.blur();
    });
    window.addEventListener("keydown", (e) => {
      if (e.code === "KeyM" && !e.repeat) {
        toggleMute();
        syncMute();
      }
    });
    syncMute();
    this.tags = div("bo__tags");
    this.floats = div("bo__floats");
    container.append(this.tags, this.floats);
    this.placeEl = div("bo__place");
    this.root.append(this.timeEl, this.scoreEl, this.streakEl, this.placeEl, this.tipEl, this.bannerEl);
    // Afuera de `.bo`: tiene que quedar por encima de las pantallas de inicio y final.
    container.append(mute);
    this.countdownEl = div("countdown");

    this.overlayEl = div("overlay");
    this.cardEl = div("overlay__card");
    this.titleEl = div("overlay__title");
    this.subtitleEl = div("overlay__subtitle");
    this.bigEl = div("overlay__score");
    this.hintEl = div("overlay__hint");
    this.cardEl.append(this.titleEl, this.subtitleEl, this.bigEl);
    this.leaderboard.mount(this.cardEl);
    new HowToPanel("buscaoro").follow(this.leaderboard);
    this.cardEl.append(this.hintEl);
    this.overlayEl.append(this.cardEl);
    this.leaderboard.clear();
    container.append(this.root, this.countdownEl, this.overlayEl);
  }

  showPlaying(on: boolean): void {
    this.root.classList.toggle("is-on", on);
    if (on) {
      this.shown = 0;
      this.sig = "";
    }
  }

  setTime(left: number): void {
    const s = Math.max(0, Math.ceil(left));
    if (s === this.timeSig) return;
    this.timeSig = s;
    this.timeEl.textContent = String(s);
    this.timeEl.classList.toggle("is-low", s <= 10);
  }

  /** El puntaje sube contando, no a los saltos. */
  setScore(score: number, streak: number, mult: number, dt: number): void {
    const d = score - this.shown;
    this.shown = Math.abs(d) < 1 ? score : this.shown + d * (1 - Math.exp(-12 * dt));
    const sig = `${Math.round(this.shown)}|${streak}`;
    if (sig === this.sig) return;
    this.sig = sig;
    this.scoreEl.textContent = money(this.shown);
    this.lamps.forEach((l, i) => l.classList.toggle("on", i < streak));
    this.multEl.textContent = mult > 1 ? `x${String(mult).replace(".", ",")}` : "";
    this.streakEl.classList.toggle("is-hot", mult > 1);
  }

  /** Texto que salta en un punto de la pantalla ("+$350 PEPÓN"). */
  float(x: number, y: number, text: string, sub: string, good: boolean, extra = ""): void {
    // Uno por vez: dos cobros seguidos se pisaban y no se leia ninguno.
    for (const old of [...this.floats.children]) if (old.classList.contains("is-small") === (extra === "is-small")) old.remove();
    const el = div(`bo__float${good ? " is-good" : ""} ${extra}`);
    const b = document.createElement("strong");
    b.textContent = text;
    const s = document.createElement("small");
    s.textContent = sub;
    el.append(b, s);
    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
    el.addEventListener("animationend", () => el.remove());
    this.floats.append(el);
  }

  /** Carteles con nombre y plata (los de los demas, y los de la fila del final). */
  setTags(list: { x: number; y: number; name: string; score: string; w: number; tone: string }[]): void {
    while (this.tagEls.length < list.length) {
      const root = div("bo__tag");
      const name = document.createElement("span");
      const score = document.createElement("strong");
      root.append(name, score);
      this.tags.append(root);
      this.tagEls.push({ root, name, score, sig: "" });
    }
    this.tagEls.forEach((t, i) => {
      const d = list[i];
      const sig = d ? `${Math.round(d.x)}|${Math.round(d.y)}|${d.name}|${d.score}|${d.tone}` : "";
      if (sig === t.sig) return;
      t.sig = sig;
      t.root.hidden = !d;
      if (!d) return;
      t.root.className = `bo__tag ${d.tone}`;
      t.root.style.transform = `translate(${Math.round(d.x)}px, ${Math.round(d.y)}px) translate(-50%, -100%)`;
      t.root.style.maxWidth = `${Math.round(d.w)}px`;
      t.name.textContent = d.name;
      t.name.hidden = !d.name;
      t.score.textContent = d.score;
      t.score.hidden = !d.score;
    });
  }

  /** Puesto propio en la sala (0 = todavia nadie saco nada). */
  setPlace(place: number): void {
    const text = place ? `${place}.º` : "";
    if (this.placeEl.textContent !== text) this.placeEl.textContent = text;
    this.placeEl.classList.toggle("is-first", place === 1);
  }

  /** Se corto la racha: las lamparas caen y lo dice. */
  streakLost(): void {
    this.streakEl.classList.remove("is-lost");
    void this.streakEl.offsetWidth;
    this.streakEl.classList.add("is-lost");
  }

  setDanger(on: boolean): void {
    this.root.classList.toggle("is-danger", on);
  }

  setTip(on: boolean): void {
    this.tipEl.classList.toggle("is-on", on);
  }

  banner(text: string, sub = "", ms = 1300): void {
    window.clearTimeout(this.bannerTimer);
    this.bannerEl.innerHTML = "";
    const b = document.createElement("strong");
    b.textContent = text;
    this.bannerEl.append(b);
    if (sub) {
      const s = document.createElement("small");
      s.textContent = sub;
      this.bannerEl.append(s);
    }
    this.bannerEl.classList.remove("is-on");
    void this.bannerEl.offsetWidth;
    this.bannerEl.classList.add("is-on");
    this.bannerTimer = window.setTimeout(() => this.bannerEl.classList.remove("is-on"), ms);
  }

  hideBanner(): void {
    window.clearTimeout(this.bannerTimer);
    this.bannerEl.classList.remove("is-on");
  }

  showCountdown(text: string | null): void {
    this.countdownEl.classList.remove("is-shown");
    this.countdownEl.textContent = text ?? "";
    if (text === null) return;
    void this.countdownEl.offsetWidth;
    this.countdownEl.classList.add("is-shown");
  }

  showStart(best: number | null): void {
    this.overlayEl.classList.remove("hidden", "is-end");
    this.titleEl.textContent = "Buscaoro";
    this.subtitleEl.textContent = "Soltá el gancho cuando la luz apunte al oro. Encadená aciertos y todo vale hasta el triple.";
    this.bigEl.textContent = best !== null ? `Tu récord: ${money(best)}` : "";
    this.bigEl.classList.toggle("is-small", true);
    this.hintEl.textContent = "ENTER o tocá para empezar";
    this.leaderboard.clear();
  }

  showGameOver(title: string, detail: string, score: number, best: number | null): void {
    this.overlayEl.classList.remove("hidden");
    this.overlayEl.classList.add("is-end");
    this.titleEl.textContent = title;
    this.subtitleEl.textContent = detail;
    this.bigEl.classList.toggle("is-small", false);
    this.bigEl.textContent = money(score);
    this.hintEl.textContent = `ENTER o tocá para cavar de nuevo${best !== null && best > score ? ` · récord ${money(best)}` : ""}`;
  }

  hideOverlay(): void {
    this.overlayEl.classList.add("hidden");
  }

  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }
}

function div(className: string): HTMLDivElement {
  const el = document.createElement("div");
  el.className = className;
  return el;
}
