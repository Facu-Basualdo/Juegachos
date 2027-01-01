import { LeaderboardPanel } from "../../../shared/LeaderboardPanel";
import { HowToPanel } from "../../../shared/HowToPanel";
import { HIT_BONUS, MAX_TIME, MISS_PENALTY } from "./constants";
import { buildFanDeck, catalogueStrips } from "./FanDeck";
import { toneName } from "./toneNames";

/** Una lamina (ronda): los dos colores tal cual los calculo la logica. */
export interface Plate {
  size: number;
  hue: number;
  /** Diferencia de luminosidad entre las dos pinturas, en puntos de % HSL. */
  delta: number;
  baseColor: string;
  oddColor: string;
  oddIndex: number;
}

/** Cuantas laminas entran en el abanico del final sin que se tapen del todo. */
const FAN_MAX = 14;
/** Apertura del abanico en el inicio y en el final, en grados. */
const START_SPREAD = 124;
const END_SPREAD = 78;
const LOW_TIME_RATIO = 0.3;
const COLUMN_LETTERS = "ABCDEFGH";

function div(className: string, text = ""): HTMLDivElement {
  const node = document.createElement("div");
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** Coordenada de catalogo de una ficha: fila con letra, columna con numero. */
function coordinate(index: number, size: number): string {
  return `${COLUMN_LETTERS[Math.floor(index / size)]}${(index % size) + 1}`;
}

/** Porcentaje con coma y sin ceros de mas: 24 / 12,9. */
function percent(value: number): string {
  return `${(Math.round(value * 10) / 10).toString().replace(".", ",")} %`;
}

export class Hud {
  private readonly scoreEl = div("score__value", "0");
  private readonly bestEl = div("best__value", "--");
  private readonly nameEl = div("tone__name");
  private readonly specEl = div("tone__spec");

  private readonly sheetEl = div("sheet");
  private readonly rulerEl = div("ruler");
  private readonly timeFillEl = div("ruler__fill");
  private readonly rowsEl = div("index index--rows");
  private readonly colsEl = div("index index--cols");
  private readonly boardEl = div("board");
  private readonly countdownEl = div("countdown");

  private readonly overlayEl = div("overlay");
  private readonly titleEl = div("overlay__title");
  private readonly subtitleEl = div("overlay__subtitle");
  private readonly scoreLineEl = div("overlay__score");
  private readonly pairEl = div("pair");
  private readonly hintEl = div("overlay__hint");
  private readonly fanEl = div("overlay__fan");

  private readonly leaderboard = new LeaderboardPanel();

  private plates: Plate[] = [];
  private shownScore = 0;

  constructor(container: HTMLElement) {
    const score = div("score");
    score.append(this.scoreEl, div("score__label", "aciertos"));

    const tone = div("tone");
    tone.append(this.nameEl, this.specEl);

    const best = div("best");
    best.append(div("best__label", "Tu mejor carta"), this.bestEl);

    // Regla de tiempo impresa en la lamina: un numero cada dos segundos.
    const track = div("ruler__track");
    track.append(this.timeFillEl);
    this.rulerEl.append(track);
    for (let s = 0; s <= MAX_TIME; s += 2) {
      const mark = div("ruler__mark", String(s));
      mark.style.left = `${(s / MAX_TIME) * 100}%`;
      this.rulerEl.append(mark);
    }

    this.sheetEl.append(this.rulerEl, this.rowsEl, this.boardEl, this.colsEl, this.countdownEl);

    const page = div("page");
    page.append(score, this.sheetEl, tone, best);

    const intro = div("overlay__intro");
    intro.append(this.titleEl, this.subtitleEl, this.scoreLineEl, this.pairEl);
    const side = div("overlay__side");
    this.leaderboard.mount(side);
    // Como se juega con iconos (el howTo del meta.ts): solo en la pantalla de inicio.
    new HowToPanel("odd-one-out").follow(this.leaderboard);
    this.leaderboard.clear();
    this.overlayEl.append(this.fanEl, intro, side, this.hintEl);

    container.append(page, this.overlayEl);
  }

  get overlay(): HTMLDivElement {
    return this.overlayEl;
  }

  showStart(best: number | null): void {
    this.overlayEl.classList.remove("hidden", "overlay--end");

    // Una sola letra en otro tono: el juego entero, en el titulo.
    this.titleEl.innerHTML = '<span>Odd</span><span>One</span><span><i>O</i>ut</span>';
    this.subtitleEl.textContent = "Una ficha de la lámina no es del mismo tono. Tocala antes de que se acabe el tiempo.";
    this.scoreLineEl.textContent = best !== null ? `Tu mejor carta: ${best}` : "";
    this.pairEl.replaceChildren();
    this.hintEl.textContent = "Tocá la pantalla o presioná Enter";
    this.fanEl.replaceChildren(buildFanDeck(catalogueStrips(toneName), START_SPREAD));
    this.leaderboard.clear();
  }

  showGameOver(score: number, isNewBest: boolean, best: number, roomMode: boolean): void {
    this.overlayEl.classList.remove("hidden");
    this.overlayEl.classList.add("overlay--end");

    this.titleEl.textContent = String(score);
    this.subtitleEl.textContent = score === 1 ? "acierto" : "aciertos";
    this.scoreLineEl.textContent = isNewBest ? "Es tu mejor carta" : `Tu mejor carta: ${best}`;

    const lost = this.plates[this.plates.length - 1];
    if (lost) this.pairEl.replaceChildren(...this.buildPair(lost));

    const first = Math.max(0, this.plates.length - FAN_MAX);
    this.fanEl.replaceChildren(
      buildFanDeck(
        // Solo la de arriba lleva nombre: en las demas el rotulo queda tapado.
        this.plates.slice(first).map((p) => ({
          colors: [p.baseColor, p.oddColor],
          label: p === lost ? toneName(p.hue) : "",
          code: percent(p.delta),
        })),
        END_SPREAD,
        true,
      ),
    );

    this.hintEl.textContent = roomMode ? "" : "Tocá la pantalla o presioná Enter para jugar otra vez";
  }

  /** Los dos tonos de la lamina que corto la partida, en grande y tocandose. */
  private buildPair(plate: Plate): HTMLElement[] {
    const swatches = div("pair__swatches");
    for (const color of [plate.baseColor, plate.oddColor]) {
      const half = div("pair__half");
      half.style.backgroundColor = color;
      swatches.append(half);
    }
    const text = div("pair__text");
    text.append(
      div("pair__name", toneName(plate.hue)),
      div("pair__spec", `La que faltó: ${coordinate(plate.oddIndex, plate.size)}, a ${percent(plate.delta)}`),
    );
    return [swatches, text];
  }

  /** Muestra el ranking global (mayor puntaje = mejor) al terminar. */
  showRanking(gameId: string, score: number): void {
    void this.leaderboard.render(gameId, { score });
  }

  hideOverlay(): void {
    this.overlayEl.classList.add("hidden");
  }

  showCountdown(text: string | null): void {
    if (text === null) {
      this.countdownEl.classList.remove("is-shown");
      this.countdownEl.textContent = "";
      return;
    }

    if (this.countdownEl.textContent === text) return;
    this.countdownEl.textContent = text;
    this.countdownEl.classList.remove("is-shown");
    // Trigger reflow to restart animation
    void this.countdownEl.offsetWidth;
    this.countdownEl.classList.add("is-shown");
  }

  /**
   * Dibuja la lamina de la ronda. Los colores van tal cual a `background-color`: la
   * superficie de una ficha no puede llevar nada mas (ver CLAUDE.md).
   */
  renderBoard(plate: Plate, onPick: (index: number, tile: HTMLButtonElement) => void): void {
    const { size, baseColor, oddColor, oddIndex } = plate;
    this.plates.push(plate);

    const total = size * size;
    const tiles: HTMLButtonElement[] = [];
    for (let i = 0; i < total; i++) {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "tile";
      tile.style.backgroundColor = i === oddIndex ? oddColor : baseColor;
      tile.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        onPick(i, tile);
      });
      tiles.push(tile);
    }
    this.boardEl.style.setProperty("--n", String(size));
    this.boardEl.replaceChildren(...tiles);

    this.renderIndexes(size);
    this.nameEl.textContent = toneName(plate.hue);
    this.specEl.textContent = `Lámina ${this.plates.length}, diferencia ${percent(plate.delta)}`;
  }

  private renderIndexes(size: number): void {
    if (this.rowsEl.childElementCount === size) return;
    this.sheetEl.style.setProperty("--n", String(size));
    const label = (text: string): HTMLDivElement => div("index__mark", text);
    this.rowsEl.replaceChildren(...Array.from({ length: size }, (_, i) => label(COLUMN_LETTERS[i])));
    this.colsEl.replaceChildren(...Array.from({ length: size }, (_, i) => label(String(i + 1))));
  }

  /** Lamina en blanco y partida sin historial. */
  clearBoard(): void {
    this.boardEl.classList.remove("is-revealing");
    this.boardEl.replaceChildren();
    this.rowsEl.replaceChildren();
    this.colsEl.replaceChildren();
    this.nameEl.textContent = "";
    this.specEl.textContent = "";
  }

  /** Arranca una partida: olvida las laminas de la anterior. */
  resetRun(): void {
    this.plates = [];
  }

  /** Al perder, achica las demas (con su color intacto) y encierra en tinta la distinta. */
  revealOdd(oddIndex: number): void {
    this.boardEl.classList.add("is-revealing");
    this.boardEl.children[oddIndex]?.classList.add("is-odd");
  }

  /** Marca visualmente una ficha equivocada (sacudida breve) y lo que costo. */
  markMiss(tile: HTMLButtonElement): void {
    tile.classList.remove("is-miss");
    void tile.offsetWidth;
    tile.classList.add("is-miss");
    this.note(`-${MISS_PENALTY} s`, "ruler__note ruler__note--miss");
  }

  /** Anotacion al final de la regla: cuanto tiempo sumo o resto la ultima jugada. */
  private note(text: string, className: string): void {
    for (const old of this.rulerEl.querySelectorAll(".ruler__note")) old.remove();
    const note = div(className, text);
    note.addEventListener("animationend", () => note.remove());
    this.rulerEl.append(note);
  }

  updateScore(score: number): void {
    this.scoreEl.textContent = String(score);
    if (score > this.shownScore) {
      this.note(`+${String(HIT_BONUS).replace(".", ",")} s`, "ruler__note");
      // La hoja que se acaba de resolver sale de la pila, por DEBAJO de las fichas.
      const turned = div("sheet__turned");
      turned.addEventListener("animationend", () => turned.remove());
      this.sheetEl.prepend(turned);
    }
    this.shownScore = score;
  }

  updateBest(best: number | null): void {
    this.bestEl.textContent = best !== null ? String(best) : "--";
  }

  /** ratio en [0, 1]; engrosa y pasa a lapiz rojo cuando queda poco. */
  updateTime(ratio: number): void {
    const clamped = Math.max(0, Math.min(1, ratio));
    this.timeFillEl.style.transform = `scaleX(${clamped})`;
    this.rulerEl.classList.toggle("is-low", clamped < LOW_TIME_RATIO);
  }
}
