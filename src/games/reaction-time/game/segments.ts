/**
 * Numeros de siete segmentos en SVG: el "tablero de tiempos" del juego. Se dibujan
 * por codigo para verse igual en cualquier sistema (no dependen de una tipografia).
 */
const SVG_NS = "http://www.w3.org/2000/svg";

/** Segmentos a-g sobre una celda de 20 x 34. */
const SHAPES: Record<string, string> = {
  a: "4,1 16,1 13.5,4.6 6.5,4.6",
  b: "17,2 17,16 15.2,16.4 13.6,14.6 13.6,5.6",
  c: "17,18 17,32 13.6,28.4 13.6,19.4 15.2,17.6",
  d: "6.5,29.4 13.5,29.4 16,33 4,33",
  e: "3,18 4.8,17.6 6.4,19.4 6.4,28.4 3,32",
  f: "3,2 6.4,5.6 6.4,14.6 4.8,16.4 3,16",
  g: "5.4,17 7.2,15.2 12.8,15.2 14.6,17 12.8,18.8 7.2,18.8",
};

const DIGITS: Record<string, string> = {
  "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc",
  "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcdfg",
  "-": "g", " ": "",
};

const CELL = 20;

/** `text` admite digitos, guion, espacio y punto decimal (no ocupa celda propia). */
export function segments(text: string, label = text): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "seg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", label);

  let x = 0;
  const group = document.createElementNS(SVG_NS, "g");
  group.setAttribute("transform", "skewX(-5)");
  for (const ch of text) {
    if (ch === ".") {
      group.append(shape("rect", { x: x - 0.6, y: 29.2, width: 3.6, height: 3.8 }, true));
      x += 4;
      continue;
    }
    const on = DIGITS[ch] ?? "";
    for (const [name, points] of Object.entries(SHAPES)) {
      const el = shape("polygon", { points, transform: `translate(${x} 0)` }, on.includes(name));
      group.append(el);
    }
    x += CELL;
  }
  svg.append(group);
  svg.setAttribute("viewBox", `-3 0 ${x + 3} 34`);
  return svg;
}

function shape(tag: string, attrs: Record<string, string | number>, on: boolean): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.setAttribute("class", on ? "seg__on" : "seg__off");
  return el;
}
