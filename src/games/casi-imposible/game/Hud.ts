import { HowToPanel } from "../../../shared/HowToPanel";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import type { Chapter } from "./chapters";
import type { StickView } from "./Input";
import type { Margins } from "./Renderer";
import type { Progress } from "./Progress";

export interface RailRow {
  name: string;
  color: string;
  level: number;
  me: boolean;
}

/** El titulo con las ies del juego: un cuadradito rojo y bolitas azules de punto. */
const TITLE = `<span class="ci-w">Cas<span class="ci-i ci-i--sq">ı</span></span> <span class="ci-w"><span class="ci-cap">I</span>mpos<span class="ci-i">ı</span>ble</span>`;

/**
 * HUD de Casi Imposible: tinta sobre la mesa, sin cajas (DESIGN.md). Arriba el nivel y
 * las muertes, al pie la frase del nivel, y en sala un riel con por donde va cada uno.
 */
export class Hud {
  private readonly root: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly levelEl: HTMLElement;
  private readonly coinsEl: HTMLElement;
  private readonly deathsEl: HTMLElement;
  private readonly quitBtn: HTMLButtonElement;
  private readonly railEl: HTMLElement;
  private readonly phraseEl: HTMLElement;
  private readonly introEl: HTMLElement;
  private readonly countdownEl: HTMLElement;
  private readonly stickEl: HTMLElement;
  private readonly knobEl: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly body: HTMLElement;
  private readonly grid: HTMLElement;
  private readonly legend: HTMLElement;
  private readonly leaderboard = new LeaderboardPanel();
  private readonly sig: Record<string, string> = {};

  constructor(container: HTMLElement, onPick: (level: number) => void, onQuit: () => void) {
    this.root = document.createElement("div");
    this.root.className = "ci";
    this.root.innerHTML = `
      <div class="ci-bar" hidden>
        <span class="ci-level"></span>
        <span class="ci-coins"></span>
        <span class="ci-deaths"></span>
        <button type="button" class="ci-quit">plantarse</button>
      </div>
      <div class="ci-rail" hidden></div>
      <p class="ci-phrase"></p>
      <div class="ci-intro" aria-live="polite"></div>
      <div class="countdown"></div>
      <div class="ci-stick" hidden><i></i></div>
      <div class="ci-overlay"><div class="ci-panel"><div class="ci-body"></div><div class="ci-grid"></div><p class="ci-legend"></p></div></div>
    `;
    container.append(this.root);
    const $ = <T extends HTMLElement>(s: string): T => this.root.querySelector<T>(s)!;
    this.bar = $(".ci-bar");
    this.levelEl = $(".ci-level");
    this.coinsEl = $(".ci-coins");
    this.deathsEl = $(".ci-deaths");
    this.quitBtn = $<HTMLButtonElement>(".ci-quit");
    this.railEl = $(".ci-rail");
    this.phraseEl = $(".ci-phrase");
    this.introEl = $(".ci-intro");
    this.countdownEl = $(".countdown");
    this.stickEl = $(".ci-stick");
    this.knobEl = $(".ci-stick i");
    this.overlay = $(".ci-overlay");
    this.body = $(".ci-body");
    this.grid = $(".ci-grid");
    this.legend = $(".ci-legend");
    this.leaderboard.mount($(".ci-panel"));
    new HowToPanel("casi-imposible").follow(this.leaderboard);

    this.quitBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.quitBtn.blur();
      onQuit();
    });
    this.grid.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-level]");
      if (!b || b.disabled) return;
      b.blur();
      onPick(Number(b.dataset.level));
    });
  }

  /** Lo que el tablero tiene que dejar libre. */
  margins(room: boolean): Margins {
    const narrow = window.innerWidth < 720;
    const short = window.innerHeight < 460;
    const top = (narrow ? 96 : short ? 50 : 76) + (room ? 30 : 0);
    return { top, right: narrow ? 8 : 28, bottom: (short ? 30 : narrow ? 64 : 62) + (room ? 34 : 0), left: narrow ? 8 : 28 };
  }

  setChapter(c: Chapter): void {
    this.root.style.setProperty("--ink", c.ink);
    this.root.style.setProperty("--table", c.table);
    this.root.style.setProperty("--tile", c.tileA);
    this.root.style.setProperty("--tile-b", c.tileB);
    this.root.style.setProperty("--rim", c.rim);
  }

  setPlaying(on: boolean, room: boolean): void {
    this.bar.hidden = !on;
    this.quitBtn.hidden = room;
    this.root.classList.toggle("is-room", room);
    if (!on) this.phraseEl.textContent = "";
  }

  setLevel(n: number, total: number, phrase: string): void {
    this.levelEl.innerHTML = `Nivel <b>${n}</b><small>/${total}</small>`;
    this.phraseEl.textContent = phrase;
  }

  setCoins(got: number, total: number): void {
    if (!this.changed("coins", `${got}/${total}`)) return;
    this.coinsEl.innerHTML = Array.from({ length: total }, (_, i) => `<i class="${i < got ? "is-got" : ""}"></i>`).join("");
    this.coinsEl.setAttribute("aria-label", total ? `${got} de ${total} monedas` : "");
  }

  setDeaths(n: number): void {
    if (!this.changed("deaths", String(n))) return;
    this.deathsEl.innerHTML = `Muertes <b>${n}</b>`;
    if (n > 0) replay(this.deathsEl, "is-hit");
  }

  /** Riel de la sala: una parada por nivel y la ficha de cada uno donde va. */
  setRail(rows: RailRow[], total: number): void {
    const sig = rows.map((r) => `${r.name}:${r.level}`).join("|");
    if (!this.changed("rail", sig)) return;
    this.railEl.hidden = rows.length < 2;
    this.railEl.innerHTML = Array.from({ length: total + 1 }, (_, lv) => {
      const here = rows.filter((r) => r.level === lv);
      const chips = here
        .map((r) => `<b class="${r.me ? "is-me" : ""}" style="--c:${r.color}" title="${escapeHtml(r.name)}">${escapeHtml(initialOf(r.name))}</b>`)
        .join("");
      return `<span class="ci-stop${lv === total ? " ci-stop--end" : ""}"><i>${lv === total ? "fin" : lv + 1}</i>${chips}</span>`;
    }).join("");
  }

  showIntro(n: number | null, phrase = "", sub = ""): void {
    if (n === null) {
      this.introEl.classList.remove("is-shown");
      return;
    }
    this.introEl.innerHTML = `<b>${n}</b><span>${escapeHtml(phrase)}</span>${sub ? `<small>${escapeHtml(sub)}</small>` : ""}`;
    replay(this.introEl, "is-shown");
  }

  showCountdown(text: string | null): void {
    this.countdownEl.textContent = text ?? "";
    if (text === null) this.countdownEl.classList.remove("is-shown");
    else replay(this.countdownEl, "is-shown");
  }

  setStick(s: StickView | null): void {
    this.stickEl.hidden = !s;
    if (!s) return;
    this.stickEl.style.transform = `translate(${s.ox}px, ${s.oy}px)`;
    this.knobEl.style.transform = `translate(${s.x - s.ox}px, ${s.y - s.oy}px)`;
  }

  // ---------- Pantallas ----------

  showStart(p: Progress, total: number): void {
    this.overlay.hidden = false;
    const on = p.done >= total ? "volver a intentar el último" : p.done > 0 ? `seguir en el nivel ${p.done + 1}` : "empezar";
    this.body.innerHTML = `
      <h1 class="ci-title">${TITLE}</h1>
      <p class="ci-sub">${total} niveles. Un cuadradito. Ninguna piedad.</p>
      <p class="ci-go"><b>ENTER</b> o tocá la pantalla para ${on}</p>
      ${p.lifetimeDeaths > 0 ? `<p class="ci-life">Ya moriste ${p.lifetimeDeaths.toLocaleString("es-AR")} ${p.lifetimeDeaths === 1 ? "vez" : "veces"}.</p>` : ""}
    `;
    this.renderGrid(p, total);
    this.leaderboard.clear();
    this.overlay.scrollTop = 0;
  }

  showGameOver(o: { finished: boolean; level: number; total: number; score: string; room: boolean; ranked: number | null; progress: Progress }): void {
    this.overlay.hidden = false;
    const title = o.finished ? (o.room ? "Llegaste al final" : "Era posible") : "Te plantaste";
    this.body.innerHTML = `
      <h1 class="ci-title ci-title--end">${title}</h1>
      <p class="ci-sub">${o.finished ? "Pasaste todos los niveles." : `Quedaste en el nivel ${o.level}.`} Tu marca: <b>${o.score}</b></p>
      ${o.room ? "" : `<p class="ci-go"><b>ENTER</b> o tocá la pantalla para seguir</p>`}
    `;
    if (o.room) {
      this.grid.innerHTML = "";
      this.legend.textContent = "";
      this.leaderboard.clear();
      return;
    }
    this.renderGrid(o.progress, o.total);
    void this.leaderboard.render("casi-imposible", o.ranked === null ? {} : { score: o.ranked });
    this.overlay.scrollTop = 0;
  }

  hideOverlay(): void {
    this.overlay.hidden = true;
  }

  private renderGrid(p: Progress, total: number): void {
    this.legend.textContent = p.done > 0 ? "El número chico son tus muertes. Volvé a uno para bajarlas." : "";
    this.grid.innerHTML = Array.from({ length: total }, (_, i) => {
      const best = p.bestOf(i);
      const cls = best !== null ? "is-done" : i === p.done ? "is-next" : "";
      const label = best !== null ? `Nivel ${i + 1}, pasado con ${best} muertes. Volver a jugarlo` : i === p.done ? `Nivel ${i + 1}` : `Nivel ${i + 1}, cerrado`;
      return `<button type="button" data-level="${i}" class="${cls}" aria-label="${label}" ${best === null && i !== p.done ? "disabled" : ""}><b>${i + 1}</b>${best !== null ? `<small>${best}</small>` : ""}</button>`;
    }).join("");
  }

  private changed(key: string, value: string): boolean {
    if (this.sig[key] === value) return false;
    this.sig[key] = value;
    return true;
  }
}

export function initialOf(name: string): string {
  return ([...name.trim()][0] ?? "?").toUpperCase();
}

function replay(el: HTMLElement, cls: string): void {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}
