/**
 * Letras de plastico: texto en SVG con el contorno redondeado (`stroke-linejoin`),
 * que le da cuerpo de juguete a cualquier tipografia del sistema. En HTML el contorno
 * de texto sale con puntas.
 */
const NS = "http://www.w3.org/2000/svg";

export class ToyText {
  readonly root: SVGSVGElement;
  private readonly layers: SVGTextElement[] = [];

  /** `className` define tamano y colores (ver `.toy` en style.css). */
  constructor(className: string) {
    this.root = document.createElementNS(NS, "svg");
    this.root.setAttribute("class", `toy ${className}`);
    for (const layer of ["toy__drop", "toy__rim", "toy__face"]) {
      const text = document.createElementNS(NS, "text");
      text.setAttribute("class", layer);
      text.setAttribute("x", "50%");
      text.setAttribute("y", "50%");
      this.root.append(text);
      this.layers.push(text);
    }
  }

  set(text: string): void {
    for (const layer of this.layers) layer.textContent = text;
  }
}

/** Titulo con cada letra de un color de la caja. */
export function buildTitle(lines: string[], colors: string[]): HTMLDivElement {
  const title = document.createElement("div");
  title.className = "title";
  title.setAttribute("role", "heading");
  title.setAttribute("aria-level", "1");
  title.setAttribute("aria-label", lines.join(" "));
  let n = 0;
  for (const line of lines) {
    const row = document.createElement("div");
    row.className = "title__row";
    for (const char of line) {
      const letter = new ToyText("toy--title");
      letter.set(char);
      letter.root.style.setProperty("--face", colors[n % colors.length]);
      letter.root.style.setProperty("--i", String(n));
      letter.root.style.setProperty("--tilt", `${n % 2 === 0 ? -5 : 4}deg`);
      if (char === "I") letter.root.classList.add("toy--narrow");
      if (char === "M") letter.root.classList.add("toy--wide");
      row.append(letter.root);
      n++;
    }
    title.append(row);
  }
  return title;
}
