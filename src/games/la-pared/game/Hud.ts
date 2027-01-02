import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import { holeOutline, wrongParts, type Part, type Pose } from "./poses";
import { isMuted, toggleMute } from "./SoundEffects";

const SPEAKER = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z" fill="currentColor"/><path class="on" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="off" d="m16 9.5 5 5m0-5-5 5"/></svg>`;

/** Silueta de una pose como SVG (la misma cuenta que hace el agujero). */
export function poseSvg(p: Pose, cls = ""): string {
  const pts = holeOutline(p, 0.03, 0.07).map(([x, y]) => `${(x * 100).toFixed(1)},${((2.5 - y) * 100).toFixed(1)}`);
  return `<svg class="${cls}" viewBox="-125 -12 250 268" aria-hidden="true"><polygon points="${pts.join(" ")}"/></svg>`;
}

/** Que boton o tecla mueve cada parte, en el orden en que estan en el cuerpo. */
export const CONTROLS: { part: Part; key: string; label: string; pose: Pose }[] = [
  { part: "left", key: "←", label: "BRAZO", pose: { l: 1, r: 0, legs: 0, c: 0 } },
  { part: "open", key: "↓", label: "ABRIR", pose: { l: 0, r: 0, legs: 1, c: 0 } },
  { part: "crouch", key: "ESPACIO", label: "AGACHAR", pose: { l: 0, r: 0, legs: 0, c: 1 } },
  { part: "lift", key: "↑", label: "PIERNA", pose: { l: 0, r: 0, legs: 2, c: 0 } },
  { part: "right", key: "→", label: "BRAZO", pose: { l: 0, r: 1, legs: 0, c: 0 } },
];

/** HUD: el zocalo del canal (DESIGN.md). */
export class Hud {
  private readonly root: HTMLDivElement;
  private readonly countEl: HTMLElement;
  private readonly labelEl: HTMLElement;
  private readonly sayEl: HTMLDivElement;
  private readonly lowerEl: HTMLDivElement;
  private saySig = "";
  private readonly popEl: HTMLDivElement;
  private readonly pad: HTMLDivElement;
  private readonly keysEl: HTMLDivElement;
  private readonly keyEls = new Map<Part, HTMLElement>();
  private readonly tags: HTMLDivElement;
  private tagEls: { root: HTMLDivElement; sig: string }[] = [];
  private readonly strip: HTMLDivElement;
  private stripSig = "";
  private readonly countdownEl: HTMLDivElement;
  private readonly overlayEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly subtitleEl: HTMLDivElement;
  private readonly whyEl: HTMLDivElement;
  private readonly bigEl: HTMLDivElement;
  private readonly hintEl: HTMLDivElement;
  private readonly leaderboard = new LeaderboardPanel();
  private bannerTimer = 0;
  private count = -1;
  private watching = false;
  onPart: ((p: Part) => void) | null = null;

  constructor(container: HTMLElement) {
    this.root = div("lp");
    const count = div("lp__count");
    count.innerHTML = `<b>0</b><span>PAREDES</span>`;
    this.countEl = count.querySelector("b")!;
    this.labelEl = count.querySelector("span")!;
    // Los trucos los canta el conductor: un cartel en el medio tapaba la silueta justo
    // cuando habia que leerla.
    this.sayEl = div("lp__say");
    this.lowerEl = div("lp__lower");
    this.popEl = div("lp__pop");
    this.strip = div("lp__strip");
    this.tags = div("lp__tags");
    // Teclas flotando al lado de la parte que mueven (se van cuando ya se aprendio).
    this.keysEl = div("lp__keys");
    for (const c of CONTROLS) {
      const k = document.createElement("kbd");
      k.textContent = c.key;
      k.className = `is-${c.part}`;
      this.keysEl.append(k);
      this.keyEls.set(c.part, k);
    }
    this.pad = div("lp__pad");
    for (const c of CONTROLS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `lp__btn is-${c.part}`;
      b.innerHTML = `${poseSvg(c.pose)}<span>${c.label}</span>`;
      b.setAttribute("aria-label", c.label);
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        b.classList.add("is-down");
        this.onPart?.(c.part);
      });
      for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, () => b.classList.remove("is-down"));
      this.pad.append(b);
    }
    this.root.append(count, this.strip, this.tags, this.keysEl, this.sayEl, this.popEl, this.lowerEl, this.pad);

    const mute = document.createElement("button");
    mute.type = "button";
    mute.className = "lp__mute";
    mute.innerHTML = SPEAKER;
    const sync = () => {
      mute.classList.toggle("is-off", isMuted());
      mute.setAttribute("aria-label", isMuted() ? "Activar el sonido" : "Silenciar");
      mute.setAttribute("aria-pressed", String(isMuted()));
    };
    for (const ev of ["pointerdown", "touchstart", "keydown"]) mute.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    mute.addEventListener("click", () => {
      toggleMute();
      sync();
      mute.blur();
    });
    window.addEventListener("keydown", (e) => {
      if (e.code === "KeyM" && !e.repeat) {
        toggleMute();
        sync();
      }
    });
    sync();
    this.countdownEl = div("countdown");

    this.overlayEl = div("overlay");
    const card = div("overlay__card");
    this.titleEl = div("overlay__title");
    this.subtitleEl = div("overlay__subtitle");
    this.whyEl = div("overlay__why");
    this.bigEl = div("overlay__score");
    this.hintEl = div("overlay__hint");
    card.append(this.titleEl, this.subtitleEl, this.bigEl, this.whyEl);
    this.leaderboard.mount(card);
    new HowToPanel("la-pared").follow(this.leaderboard);
    card.append(this.hintEl);
    this.overlayEl.append(card);
    this.leaderboard.clear();
    container.append(this.root, this.countdownEl, this.overlayEl, mute);
  }

  showPlaying(on: boolean): void {
    this.root.classList.toggle("is-on", on);
  }

  setCount(n: number): void {
    if (n === this.count) return;
    this.count = n;
    this.countEl.textContent = String(n);
    if (!this.watching) this.labelEl.textContent = n === 1 ? "PARED" : "PAREDES";
    this.countEl.classList.remove("is-bump");
    void this.countEl.offsetWidth;
    if (n) this.countEl.classList.add("is-bump");
  }

  /** Teclas al lado de cada parte del cuerpo; null las esconde. */
  setKeys(at: { part: Part; x: number; y: number }[] | null): void {
    this.keysEl.classList.toggle("is-on", at !== null);
    for (const k of at ?? []) {
      const el = this.keyEls.get(k.part);
      if (el) el.style.transform = `translate(${Math.round(k.x)}px, ${Math.round(k.y)}px) translate(-50%, -50%)`;
    }
  }

  press(part: Part): void {
    const el = this.keyEls.get(part);
    if (!el) return;
    el.classList.remove("is-hit");
    void el.offsetWidth;
    el.classList.add("is-hit");
  }

  /** Lo que dice el conductor, en su globo. */
  say(text: string, sub: string, ms: number): void {
    window.clearTimeout(this.bannerTimer);
    this.sayEl.innerHTML = "";
    const b = document.createElement("strong");
    b.textContent = text;
    this.sayEl.append(b);
    if (sub) {
      const s = document.createElement("small");
      s.textContent = sub;
      this.sayEl.append(s);
    }
    this.sayEl.classList.remove("is-on");
    void this.sayEl.offsetWidth;
    this.sayEl.classList.add("is-on");
    this.bannerTimer = window.setTimeout(() => this.hideBanner(), ms);
  }

  /** El globo sale de la boca del conductor, este donde este. */
  placeSay(p: { x: number; y: number }): void {
    const sig = `${Math.round(p.x)},${Math.round(p.y)}`;
    if (sig === this.saySig) return;
    this.saySig = sig;
    this.sayEl.style.left = `${Math.round(p.x)}px`;
    this.sayEl.style.top = `${Math.round(p.y)}px`;
  }

  hideBanner(): void {
    window.clearTimeout(this.bannerTimer);
    this.sayEl.classList.remove("is-on");
  }

  /** El que ya se cayo ve por que pared va el programa. */
  setWatching(on: boolean): void {
    this.watching = on;
    this.labelEl.textContent = on ? "PARED Nº" : "PAREDES";
  }

  /** Zocalo del final. */
  lower(text: string, sub: string): void {
    this.lowerEl.innerHTML = "";
    this.lowerEl.classList.toggle("is-on", text !== "");
    if (!text) return;
    const b = document.createElement("strong");
    b.textContent = text;
    const s = document.createElement("span");
    s.textContent = sub;
    this.lowerEl.append(b, s);
  }

  pop(text: string, tone: "good" | "ok" | "bad"): void {
    this.popEl.textContent = text;
    this.popEl.className = `lp__pop is-${tone}`;
    void this.popEl.offsetWidth;
    this.popEl.classList.add("is-on");
  }

  /** Con la pared siguiente en camino, el festejo se corta: no puede tapar la silueta. */
  clearPop(): void {
    this.popEl.classList.remove("is-on");
  }

  setTags(list: { x: number; y: number; name: string; sub: string; tone: string }[]): void {
    while (this.tagEls.length < list.length) {
      const root = div("lp__tag");
      root.append(document.createElement("span"), document.createElement("b"));
      this.tags.append(root);
      this.tagEls.push({ root, sig: "" });
    }
    this.tagEls.forEach((t, i) => {
      const d = list[i];
      const sig = d ? `${Math.round(d.x)}|${Math.round(d.y)}|${d.name}|${d.sub}|${d.tone}` : "";
      if (sig === t.sig) return;
      t.sig = sig;
      t.root.hidden = !d;
      if (!d) return;
      t.root.className = `lp__tag ${d.tone}`;
      t.root.style.transform = `translate(${Math.round(d.x)}px, ${Math.round(d.y)}px) translate(-50%, -100%)`;
      t.root.children[0].textContent = d.name;
      t.root.children[1].textContent = d.sub;
      (t.root.children[1] as HTMLElement).hidden = !d.sub;
    });
  }

  /** Tira con la pose de cada rival (en el celu no entran todos en la escena). */
  setStrip(list: { name: string; color: string; pose: Pose; out: boolean }[]): void {
    const sig = list.map((r) => `${r.name}${JSON.stringify(r.pose)}${r.out}`).join();
    if (sig === this.stripSig) return;
    this.stripSig = sig;
    this.strip.innerHTML = "";
    for (const r of list) {
      const el = div(`lp__mini${r.out ? " is-out" : ""}`);
      el.style.setProperty("--c", r.color);
      el.innerHTML = r.out ? `<i>~</i>` : poseSvg(r.pose);
      const n = document.createElement("span");
      n.textContent = r.name;
      el.append(n);
      this.strip.append(el);
    }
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
    this.titleEl.textContent = "La Pared";
    this.subtitleEl.textContent = "Poné el cuerpo como el agujero antes de que llegue la pared. Si no encajás, al agua.";
    this.bigEl.textContent = best !== null ? `Tu récord: ${walls(best)}` : "";
    this.bigEl.className = "overlay__score is-small";
    this.whyEl.innerHTML = "";
    this.hintEl.textContent = "ENTER o tocá para empezar";
    this.leaderboard.clear();
  }

  showGameOver(o: { title: string; n: number; best: number | null; pose: Pose | null; hole: Pose | null }): void {
    this.overlayEl.classList.remove("hidden");
    this.overlayEl.classList.add("is-end");
    this.titleEl.textContent = o.title;
    this.bigEl.className = "overlay__score";
    this.bigEl.textContent = walls(o.n);
    this.whyEl.innerHTML = "";
    if (o.pose && o.hole) {
      this.subtitleEl.textContent = reason(o.pose, o.hole);
      this.whyEl.innerHTML = `<figure>${poseSvg(o.hole, "is-hole")}<figcaption>El agujero</figcaption></figure><figure>${poseSvg(o.pose, "is-you")}<figcaption>Vos</figcaption></figure>`;
    } else this.subtitleEl.textContent = "Se acabaron las paredes. No hay más. Ganaste.";
    this.hintEl.textContent = `ENTER o tocá para probar de nuevo${o.best !== null && o.best > o.n ? ` · récord ${o.best}` : ""}`;
  }

  hideOverlay(): void {
    this.overlayEl.classList.add("hidden");
  }

  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }
}

export function walls(n: number): string {
  return `${n} ${n === 1 ? "pared" : "paredes"}`;
}

/** Por que se cayo, en una frase. */
function reason(pose: Pose, hole: Pose): string {
  const w = wrongParts(pose, hole);
  const arm = (v: number) => ["abajo", "al costado", "arriba"][v];
  const out: string[] = [];
  if (w.l) out.push(`el brazo izquierdo iba ${arm(hole.l)}`);
  if (w.r) out.push(`el brazo derecho iba ${arm(hole.r)}`);
  if (w.legs) out.push(["las piernas iban juntas", "las piernas iban abiertas", "iba una pierna levantada"][hole.legs]);
  if (w.c) out.push(hole.c ? "había que agacharse" : "había que estar parado");
  if (out.length > 2) return "No encajaste en casi nada.";
  const s = out.join(" y ");
  return `${s.charAt(0).toUpperCase()}${s.slice(1)}.`;
}

function div(className: string): HTMLDivElement {
  const el = document.createElement("div");
  el.className = className;
  return el;
}
