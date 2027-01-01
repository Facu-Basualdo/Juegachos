import { HowToPanel } from "../../../shared/HowToPanel";
import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { MEDALS } from "./constants";
import { paperGrain } from "./view/brush";
import { letterCanvas, type LetterStyle } from "./view/lettering";
import { medalCanvas } from "./view/medalArt";

/** Lo que cuenta la hoja final. */
export interface Result {
  score: number;
  best: number;
  isBest: boolean;
  columns: number;
  fruits: number;
  place: string;
}

const INK = "#2b1d2b";
const CREAM: Omit<LetterStyle, "size"> = { fill: "#fff3d6", streak: "#ffffff", ink: INK };
const YELLOW: Omit<LetterStyle, "size"> = { fill: "#fbc91f", streak: "#ffe98f", ink: INK };
const RED: Omit<LetterStyle, "size"> = { fill: "#dd3b33", streak: "#f58a72", ink: INK, outline: 0 };

const el = (className: string, parent?: HTMLElement): HTMLDivElement => {
  const div = document.createElement("div");
  div.className = className;
  parent?.append(div);
  return div;
};

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** Capa DOM: puntaje en vivo, inicio, cuenta, nombre de cada lugar y la hoja final. */
export class Hud {
  private readonly scoreEl: HTMLDivElement;
  private readonly scoreCanvas = document.createElement("canvas");
  private readonly bestEl: HTMLDivElement;
  private readonly placeEl: HTMLDivElement;
  private readonly overlayEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly countdownEl: HTMLDivElement;
  private readonly headingEl: HTMLDivElement;
  private readonly medalEl: HTMLDivElement;
  private readonly medalTextEl: HTMLDivElement;
  private readonly resultEl: HTMLDivElement;
  private readonly detailEl: HTMLDivElement;
  private readonly recordEl: HTMLDivElement;
  private readonly leaderboard = new LeaderboardPanel();
  private shownScore = -1;
  private countdownLabel: string | null = null;
  private placeTimer = 0;

  constructor(container: HTMLElement) {
    container.style.setProperty("--grain", `url(${paperGrain().toDataURL()})`);
    const hud = el("hud", container);
    this.scoreEl = el("hud__score", hud);
    this.scoreEl.append(this.scoreCanvas);
    this.bestEl = el("hud__best", hud);
    this.placeEl = el("hud__place", hud);

    this.overlayEl = el("overlay", container);

    const start = el("start", this.overlayEl);
    this.titleEl = el("start__title", start);
    this.titleEl.setAttribute("role", "heading");
    this.titleEl.setAttribute("aria-label", "Flappy Bird");
    const foot = el("start__foot", start);
    el("start__go", foot).innerHTML = "Presioná <b>ENTER</b> o tocá para salir de viaje";
    // Como se juega con iconos (el howTo del meta.ts). Vive en la portada, que se va entera.
    new HowToPanel("flappy-bird").mount(foot);

    const page = el("page", this.overlayEl);
    const left = el("page__side page__side--result", page);
    this.headingEl = el("page__heading", left);
    this.headingEl.setAttribute("aria-label", "Fin del viaje");
    const row = el("page__row", left);
    this.medalEl = el("page__medal", row);
    const sums = el("page__sums", row);
    this.resultEl = el("page__score", sums);
    this.detailEl = el("page__detail", sums);
    this.recordEl = el("page__record", sums);
    this.medalTextEl = el("page__medal-text", left);
    el("page__again", left).innerHTML = "Presioná <b>ENTER</b> o tocá para volver a volar";
    const right = el("page__side page__side--ranking", page);
    this.leaderboard.mount(right);
    this.leaderboard.clear();

    this.countdownEl = el("countdown", container);
    this.layout();
  }

  /** La portada entra en uno o dos renglones segun el ancho. */
  layout(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const wide = w >= 820;
    const size = wide ? Math.min(96, h * 0.14) : Math.min(78, w * 0.19);
    const lines = wide ? ["FLAPPY BIRD"] : ["FLAPPY", "BIRD"];
    this.titleEl.replaceChildren(...lines.map((t) => letterCanvas(t, { ...YELLOW, size, outline: 1.7, weight: 3 })));
    this.shownScore = -1;
  }

  /** Muestra un numero de la cuenta ("3" / "2" / "1" / "YA"), o nada. */
  showCountdown(text: string | null): void {
    if (text === this.countdownLabel) return;
    this.countdownLabel = text;
    this.countdownEl.classList.remove("is-shown");
    this.countdownEl.replaceChildren();
    if (text === null) return;
    const label = document.createElement("span");
    label.className = "sr-only";
    label.textContent = text;
    const size = Math.min(150, window.innerHeight * 0.2);
    this.countdownEl.append(label, letterCanvas(text, { ...CREAM, size, weight: 3.1, outline: 1.5 }));
    // Reinicia la animacion.
    void this.countdownEl.offsetWidth;
    this.countdownEl.classList.add("is-shown");
  }

  setScore(score: number): void {
    if (score === this.shownScore) return;
    const grew = score > this.shownScore && this.shownScore >= 0;
    this.shownScore = score;
    const size = window.innerWidth < 600 ? 58 : 62;
    letterCanvas(String(score), { ...CREAM, size, weight: 3, outline: 1.6 }, this.scoreCanvas);
    this.scoreEl.setAttribute("aria-label", `Puntaje ${score}`);
    if (!grew) return;
    this.scoreEl.classList.remove("is-bumped");
    void this.scoreEl.offsetWidth;
    this.scoreEl.classList.add("is-bumped");
  }

  setBest(best: number): void {
    this.bestEl.textContent = best > 0 ? `mejor ${best}` : "";
  }

  showScore(visible: boolean): void {
    this.scoreEl.classList.toggle("is-hidden", !visible);
    this.bestEl.classList.toggle("is-hidden", !visible);
  }

  /** La anotacion del cuaderno al llegar a un lugar. */
  showPlace(name: string, when: string): void {
    window.clearTimeout(this.placeTimer);
    const note = el("place-note");
    note.append(letterCanvas(name, { ...RED, size: 30, weight: 2.3 }));
    const small = el("place-note__when", note);
    small.textContent = when;
    note.setAttribute("aria-label", `${name.toLowerCase()} ${when}`);
    this.placeEl.replaceChildren(note);
    this.placeTimer = window.setTimeout(() => note.classList.add("is-leaving"), 2600);
  }

  clearPlace(): void {
    window.clearTimeout(this.placeTimer);
    this.placeEl.replaceChildren();
  }

  showStart(): void {
    this.leaderboard.clear();
    this.overlayEl.dataset.screen = "start";
  }

  showGameOver(r: Result): void {
    const narrow = window.innerWidth < 820;
    this.headingEl.replaceChildren(letterCanvas("FIN DEL VIAJE", { ...RED, size: narrow ? 27 : 32, weight: 2.4 }));
    this.resultEl.replaceChildren(
      letterCanvas(String(r.score), { ...RED, fill: INK, streak: "#6b5566", size: narrow ? 62 : 76, weight: 2.9 }),
    );
    this.resultEl.setAttribute("aria-label", `Puntaje ${r.score}`);
    this.detailEl.textContent = `${plural(r.columns, "columna", "columnas")} + ${plural(r.fruits, "fruta", "frutas")}`;
    this.recordEl.textContent = r.isBest ? "¡Tu mejor viaje!" : `Tu mejor: ${r.best}`;
    this.recordEl.classList.toggle("is-new", r.isBest);

    const earned = [...MEDALS].reverse().find((m) => r.score >= m.min);
    const next = MEDALS.find((m) => r.score < m.min);
    const medal = medalCanvas(earned?.id ?? null, Math.min(window.devicePixelRatio || 1, 2));
    medal.className = earned ? "medal is-stamped" : "medal";
    this.medalEl.replaceChildren(medal);
    const won = earned ? (earned.id === "celeste" ? "Medalla de gran viajero." : `Medalla de ${earned.label.toLowerCase()}.`) : "";
    const missing = next
      ? `${next.min - r.score === 1 ? "Te faltó" : "Te faltaron"} ${next.min - r.score} para la ${next.id === "celeste" ? "de gran viajero" : `de ${next.label.toLowerCase()}`}.`
      : "";
    this.medalTextEl.replaceChildren(
      ...[`Llegaste hasta ${r.place}.`, won, missing].filter(Boolean).map((line) => {
        const p = document.createElement("p");
        p.textContent = line;
        return p;
      }),
    );
    this.overlayEl.dataset.screen = "over";
    this.overlayEl.scrollTop = 0;
  }

  /** Muestra el ranking global del juego en la hoja final. */
  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  /** La hoja final no entra entera y se corre con el dedo. */
  get scrolls(): boolean {
    return this.overlayEl.dataset.screen === "over" && this.overlayEl.scrollHeight > this.overlayEl.clientHeight + 4;
  }

  hide(): void {
    this.overlayEl.dataset.screen = "none";
  }
}
