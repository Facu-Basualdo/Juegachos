/** Contador rojo de siete segmentos. Los apagados se ven apenas, como en un display real. */

const SEGMENTS: Record<string, string> = {
  a: "1.5,.5 10.5,.5 8,3 4,3",
  b: "11.5,1.5 11.5,10 10,10.8 9,9.8 9,4",
  c: "11.5,20.5 11.5,12 10,11.2 9,12.2 9,18",
  d: "1.5,21.5 10.5,21.5 8,19 4,19",
  e: ".5,20.5 .5,12 2,11.2 3,12.2 3,18",
  f: ".5,1.5 .5,10 2,10.8 3,9.8 3,4",
  g: "2.5,11 3.8,9.7 8.2,9.7 9.5,11 8.2,12.3 3.8,12.3",
};

const LIT: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abdeg",
  "3": "abcdg",
  "4": "bcfg",
  "5": "acdfg",
  "6": "acdefg",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
  "-": "g",
  Y: "bcdfg",
  A: "abcefg",
};

const DIGIT_SVG =
  `<svg class="led__digit" viewBox="0 0 12 22" aria-hidden="true">` +
  Object.entries(SEGMENTS)
    .map(([id, points]) => `<polygon data-seg="${id}" points="${points}"/>`)
    .join("") +
  `</svg>`;

export class Led {
  readonly root = document.createElement("div");
  private text = "";

  constructor(className = "") {
    this.root.className = `led ${className}`.trim();
  }

  /** Siempre tres digitos, como el original: 007, 999, -03. */
  setNumber(n: number): void {
    const v = Math.max(-99, Math.min(999, Math.trunc(n)));
    this.setText(v < 0 ? `-${String(-v).padStart(2, "0")}` : String(v).padStart(3, "0"));
  }

  setText(text: string): void {
    if (text === this.text) return;
    if (text.length !== this.text.length) this.root.innerHTML = DIGIT_SVG.repeat(text.length);
    this.text = text;
    [...this.root.children].forEach((digit, i) => {
      const lit = LIT[text[i]] ?? "";
      for (const seg of digit.children) {
        seg.classList.toggle("is-lit", lit.includes((seg as SVGElement).dataset.seg!));
      }
    });
  }
}
