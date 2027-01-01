/** Teclado dibujado: letras, y teclas anchas con nombre (`id:rotulo`). */
const ROWS: readonly (readonly string[])[] = [
  ["Tab:Tab", ..."qwertyuiop", "Backspace:Retroceso"],
  ["CapsLock:Fija", ..."asdfghjklñ", "Enter:Retorno"],
  ["Shift:Mayús", ..."zxcvbnm,.-", "ShiftRight:Mayús"],
];

const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)");

/** Contador a tambor: una celda por caracter, y solo se toca la que cambia. */
class DrumCounter {
  readonly root = document.createElement("div");
  private readonly cells: HTMLSpanElement[];
  private readonly digits: number;
  private readonly suffix: string;
  private shown = "";

  constructor(label: string, digits: number, suffix = "") {
    this.digits = digits;
    this.suffix = suffix;
    this.root.className = "counter";
    const drums = document.createElement("div");
    drums.className = "counter__drums";
    this.cells = Array.from({ length: digits + suffix.length }, () => {
      const cell = document.createElement("span");
      drums.append(cell);
      return cell;
    });
    const caption = document.createElement("div");
    caption.className = "counter__label";
    caption.textContent = label;
    this.root.append(drums, caption);
    this.set(0);
  }

  set(value: number): void {
    const text = String(value).padStart(this.digits, "0").slice(-this.digits) + this.suffix;
    if (text === this.shown) return;
    this.cells.forEach((cell, i) => {
      if (text[i] !== this.shown[i]) cell.textContent = text[i];
    });
    this.shown = text;
  }
}

/**
 * La maquina: rodillo, cabezal, contadores y teclado. Solo reacciona: nada de lo que
 * hace aca demora la escritura, que ya esta en la hoja cuando se llama a `strike`.
 */
export class Machine {
  readonly root = document.createElement("div");
  /** Hueco de la hoja (queda detras del rodillo). */
  readonly paper = document.createElement("div");

  readonly time = new DrumCounter("segundos", 2);
  readonly wpm = new DrumCounter("palabras / min", 3);
  readonly accuracy = new DrumCounter("precisión", 3, "%");

  private readonly carrier = document.createElement("div");
  private readonly ball = document.createElement("div");
  private readonly keys = new Map<string, HTMLElement>();

  constructor() {
    this.root.className = "machine";
    this.paper.className = "paper";

    const platen = document.createElement("div");
    platen.className = "platen";
    platen.innerHTML = '<i class="platen__knob"></i><i class="platen__roller"></i><i class="platen__knob"></i>';

    // El riel tiene el mismo margen que el texto: la x de la hoja sirve tal cual.
    const slot = document.createElement("div");
    slot.className = "slot";
    const rail = document.createElement("div");
    rail.className = "rail";
    this.carrier.className = "carrier";
    this.ball.className = "carrier__ball";
    const guide = document.createElement("div");
    guide.className = "carrier__guide";
    const ribbon = document.createElement("div");
    ribbon.className = "carrier__ribbon";
    this.carrier.append(guide, ribbon, this.ball);
    rail.append(this.carrier);
    slot.append(rail);

    const deck = document.createElement("div");
    deck.className = "deck";
    const badge = document.createElement("div");
    badge.className = "badge";
    badge.innerHTML = "<b>mecano</b><span>30</span>";
    const counters = document.createElement("div");
    counters.className = "counters";
    this.time.root.classList.add("counter--time");
    counters.append(this.time.root, this.wpm.root, this.accuracy.root);
    deck.append(badge, counters);

    this.root.append(this.paper, platen, slot, deck, this.buildKeyboard());
  }

  private buildKeyboard(): HTMLDivElement {
    const board = document.createElement("div");
    board.className = "keyboard";
    board.setAttribute("aria-hidden", "true");
    for (const row of ROWS) {
      const rowEl = document.createElement("div");
      rowEl.className = "keyboard__row";
      for (const def of row) {
        const [id, label] = def.length > 1 ? def.split(":") : [def, def.toUpperCase()];
        rowEl.append(this.buildKey(id, label, def.length > 1 ? "key key--wide" : "key"));
      }
      board.append(rowEl);
    }
    board.append(this.buildKey(" ", "", "key key--space"));
    return board;
  }

  private buildKey(id: string, label: string, className: string): HTMLElement {
    const key = document.createElement("span");
    key.className = className;
    key.textContent = label;
    this.keys.set(id, key);
    return key;
  }

  /** Mueve el cabezal a la columna `x` (px de la hoja). */
  moveTo(x: number, lineChanged: boolean): void {
    this.carrier.classList.toggle("is-returning", lineChanged);
    this.carrier.style.transform = `translateX(${x}px)`;
  }

  /** Baja la tecla y cabecea el cabezal. Se pisa solo si llega otra enseguida. */
  strike(key: string, printed: boolean): void {
    if (REDUCED_MOTION.matches) return;
    this.keys
      .get(key.length === 1 ? key.toLowerCase() : key)
      ?.animate([{ translate: "0 var(--travel)", boxShadow: "0 1px 0 #a4936b" }, {}], { duration: 130, easing: "ease-out" });
    if (!printed) return;
    // Cada letra esta en otra cara de la esfera: el giro depende de cual es.
    const turn = ((key.charCodeAt(0) % 7) - 3) * 9;
    this.ball.animate(
      [{ transform: `translateY(-32%) rotate(${turn}deg)` }, { transform: "none" }],
      { duration: 90, easing: "ease-in" },
    );
  }

  setUrgent(urgent: boolean): void {
    this.time.root.classList.toggle("is-urgent", urgent);
  }
}
