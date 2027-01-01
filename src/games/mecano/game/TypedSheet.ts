/** Estado de una letra de la hoja: a lapiz, en tinta, en rojo o salteada. */
type CharState = "" | "is-ok" | "is-bad" | "is-missing";

interface PlacedWord {
  el: HTMLSpanElement;
  chars: HTMLSpanElement[];
  states: CharState[];
  col: number;
  line: number;
}

/** Letras de mas que se dibujan; el resto se cuenta ("+12"). */
const MAX_EXTRA_SHOWN = 16;

/**
 * La hoja: el texto repartido en renglones fijos que se va pasando a tinta.
 *
 * `render` es idempotente y sincronico: lo llama el juego en el mismo evento de
 * teclado y solo toca las letras que cambiaron, asi una rafaga no cuesta nada. Las
 * posiciones se calculan en columnas (tipografia monoespaciada), sin leer el layout.
 */
export class TypedSheet {
  readonly root: HTMLDivElement;
  private readonly page: HTMLDivElement;
  private readonly marker: HTMLDivElement;
  private readonly caret: HTMLDivElement;
  private readonly header: HTMLDivElement;

  private placed: PlacedWord[] = [];
  private source: readonly string[] = [];
  /** Lo tipeado en cada palabra ya confirmada (para rearmar la hoja al cambiar el ancho). */
  private history: string[] = [];
  private index = 0;
  private typed = "";

  private charWidth = 18;
  private lineHeight = 57;
  private columns = 40;
  private nextCol = 0;
  private nextLine = 0;
  private line = 0;

  /** Posicion del cabezal en px dentro de la hoja. */
  private readonly onMove: (x: number, lineChanged: boolean) => void;

  constructor(onMove: (x: number, lineChanged: boolean) => void) {
    this.onMove = onMove;
    this.root = document.createElement("div");
    this.root.className = "type-stream";
    this.page = document.createElement("div");
    this.page.className = "type-stream__page";
    this.marker = document.createElement("div");
    this.marker.className = "marker";
    this.caret = document.createElement("div");
    this.caret.className = "caret";
    this.header = document.createElement("div");
    this.header.className = "type-stream__header";
    this.header.textContent = "Prueba de mecanografía: 30 segundos";
    this.root.append(this.page);

    new ResizeObserver(() => this.relayout()).observe(this.root);
  }

  /** Pone una hoja nueva. */
  reset(): void {
    this.history = [];
    this.source = [];
    this.index = 0;
    this.typed = "";
    this.clearPage();
  }

  render(words: readonly string[], currentIndex: number, typed: string): void {
    this.source = words;
    while (this.placed.length < words.length) this.place(words[this.placed.length]);
    while (this.index < currentIndex) {
      this.history.push(this.typed);
      this.freeze(this.index, this.typed);
      this.index++;
      this.typed = "";
    }
    this.typed = typed;
    this.paintCurrent();
  }

  /** Copia de los primeros renglones, tal como quedaron, para el informe final. */
  excerpt(lines: number): HTMLDivElement {
    const copy = document.createElement("div");
    copy.className = "excerpt";
    for (let i = 0; i < this.index; i++) {
      const word = this.placed[i];
      if (word.line >= lines) break;
      if (i > 0) copy.append(" ");
      const clone = word.el.cloneNode(true) as HTMLSpanElement;
      clone.removeAttribute("style");
      clone.querySelector(".extra")?.remove();
      copy.append(clone);
    }
    return copy;
  }

  private clearPage(): void {
    this.placed = [];
    this.nextCol = 0;
    this.nextLine = 0;
    this.line = 0;
    this.page.replaceChildren(this.header, this.marker, this.caret);
    this.page.style.transform = "";
    this.marker.style.width = "0";
  }

  private measure(): boolean {
    const width = this.root.clientWidth;
    if (width === 0) return false;
    const probe = document.createElement("span");
    probe.className = "type-stream__probe";
    probe.textContent = "0".repeat(50);
    this.page.append(probe);
    this.charWidth = probe.getBoundingClientRect().width / 50;
    this.lineHeight = parseFloat(getComputedStyle(this.page).lineHeight);
    probe.remove();
    this.columns = Math.max(14, Math.floor(width / this.charWidth));
    return true;
  }

  /** Rearma la hoja con el ancho actual conservando lo escrito. */
  private relayout(): void {
    if (!this.measure() || this.source.length === 0) return;
    this.clearPage();
    for (const word of this.source) this.place(word);
    this.history.forEach((typed, i) => this.freeze(i, typed));
    this.paintCurrent();
  }

  private place(word: string): void {
    if (this.nextCol > 0 && this.nextCol + word.length > this.columns) {
      this.nextCol = 0;
      this.nextLine++;
    }
    const el = document.createElement("span");
    el.className = "word";
    el.style.transform = `translate(${this.nextCol * this.charWidth}px, ${this.nextLine * this.lineHeight}px)`;
    const chars = Array.from(word, (letter) => {
      const ch = document.createElement("span");
      ch.className = "char";
      ch.textContent = letter;
      el.append(ch);
      return ch;
    });
    this.page.append(el);
    this.placed.push({ el, chars, states: chars.map(() => ""), col: this.nextCol, line: this.nextLine });
    this.nextCol += word.length + 1;
  }

  private setState(word: PlacedWord, i: number, state: CharState): void {
    if (word.states[i] === state) return;
    word.states[i] = state;
    word.chars[i].className = state ? `char ${state}` : "char";
  }

  private paintWord(i: number, typed: string, rest: CharState): PlacedWord {
    const word = this.placed[i];
    const target = this.source[i];
    for (let j = 0; j < target.length; j++) {
      this.setState(word, j, j >= typed.length ? rest : typed[j] === target[j] ? "is-ok" : "is-bad");
    }
    this.paintExtra(word, typed.slice(target.length));
    return word;
  }

  /** Letras de mas: golpeadas arriba del renglon, sin correr el resto del texto. */
  private paintExtra(word: PlacedWord, extra: string): void {
    let el = word.el.querySelector<HTMLSpanElement>(".extra");
    if (!extra) {
      el?.remove();
      return;
    }
    if (!el) {
      el = document.createElement("span");
      el.className = "extra";
      word.el.append(el);
    }
    const shown = Math.min(extra.length, MAX_EXTRA_SHOWN + 3);
    el.classList.toggle("extra--inward", word.col + word.chars.length + shown * 0.8 > this.columns);
    const hidden = extra.length - MAX_EXTRA_SHOWN;
    el.textContent = hidden > 0 ? `${extra.slice(0, MAX_EXTRA_SHOWN)}+${hidden}` : extra;
  }

  private freeze(i: number, typed: string): void {
    this.paintWord(i, typed, "is-missing").el.className = "word word--done";
  }

  private paintCurrent(): void {
    if (!this.placed[this.index]) return;
    const word = this.paintWord(this.index, this.typed, "");
    word.el.className = "word word--current";

    const length = word.chars.length;
    const wrong = this.typed.length > length || word.states.includes("is-bad");
    const x = word.col * this.charWidth;
    const y = word.line * this.lineHeight;
    this.marker.style.transform = `translate(${x}px, ${y}px)`;
    this.marker.style.width = `${length * this.charWidth}px`;
    this.marker.classList.toggle("is-wrong", wrong);

    const caretX = x + Math.min(this.typed.length, length) * this.charWidth;
    this.caret.style.transform = `translate(${caretX}px, ${y}px)`;

    const lineChanged = word.line !== this.line;
    this.line = word.line;
    if (lineChanged) this.page.style.transform = `translateY(${-y}px)`;
    this.onMove(caretX, lineChanged);
  }
}
