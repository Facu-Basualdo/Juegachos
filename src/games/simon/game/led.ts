/** Numeros y letras de siete segmentos, como los displays LED de los 80. */

// Segmentos: a arriba, b/c derecha, d abajo, e/f izquierda, g medio. Caja de 40 x 72.
const SEGMENTS: Record<string, string> = {
  a: "8,2 32,2 27,10 13,10",
  b: "34,4 38,8 38,31 34,35 29,30 29,12",
  c: "34,37 38,41 38,64 34,68 29,60 29,42",
  d: "13,62 27,62 32,70 8,70",
  e: "6,37 11,42 11,60 6,68 2,64 2,41",
  f: "6,4 11,12 11,30 6,35 2,31 2,8",
  g: "9,36 13,31.5 27,31.5 31,36 27,40.5 13,40.5",
};

const GLYPHS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
  "-": "g",
  Y: "fgbcd",
  A: "efabcg",
  " ": "",
};

const DIGIT_W = 40;
const DIGIT_STEP = 50;
const SVG_NS = "http://www.w3.org/2000/svg";

/** Fila de digitos LED; se actualiza prendiendo y apagando segmentos. */
export class LedDisplay {
  readonly root: SVGGElement;
  private readonly cells: Record<string, SVGPolygonElement>[] = [];
  private shown = "";

  constructor(digits: number) {
    this.root = document.createElementNS(SVG_NS, "g");
    for (let i = 0; i < digits; i++) {
      const cell = document.createElementNS(SVG_NS, "g");
      cell.setAttribute("transform", `translate(${i * DIGIT_STEP} 0) skewX(-5)`);
      const segs: Record<string, SVGPolygonElement> = {};
      for (const [name, points] of Object.entries(SEGMENTS)) {
        const poly = document.createElementNS(SVG_NS, "polygon");
        poly.setAttribute("points", points);
        poly.setAttribute("class", "led-seg");
        cell.append(poly);
        segs[name] = poly;
      }
      this.cells.push(segs);
      this.root.append(cell);
    }
  }

  static width(digits: number): number {
    return (digits - 1) * DIGIT_STEP + DIGIT_W;
  }

  /** Escribe alineado a la derecha; si no entra, muestra el tope (99). */
  set(text: string): void {
    const n = this.cells.length;
    const value = (text.length > n ? "9".repeat(n) : text).padStart(n, " ");
    if (value === this.shown) return;
    this.shown = value;
    this.cells.forEach((cell, i) => {
      const on = GLYPHS[value[i]] ?? "";
      for (const name of Object.keys(cell)) {
        cell[name].classList.toggle("is-on", on.includes(name));
      }
    });
  }
}
