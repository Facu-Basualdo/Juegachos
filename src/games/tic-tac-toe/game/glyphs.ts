/**
 * Abecedario de trazos: cada letra es una lista de paths en una caja de 14 de alto,
 * en el orden en que se escriben a mano. Asi el texto se puede trazar con tiza en el
 * momento y se ve igual en cualquier equipo.
 */
interface Glyph {
  w: number;
  d: string[];
}

const N = "M0 14L0.2 0L8.8 14L9 0";
const O = "M5 0C-1.6 0 -1.6 14 5 14C11.6 14 11.6 0 4.4 0.3";
const BOWL = "M0 0.2C10 -0.8 9.5 8 0.2 7.6";

const GLYPHS: Record<string, Glyph> = {
  A: { w: 10, d: ["M0 14L5 0L10 14", "M1.8 9.4L8.4 9"] },
  B: { w: 8, d: ["M0 0L0 14", "M0 0.2C8 -0.8 8 6.5 0.3 6.6C10 6.3 10 14.6 0 14"] },
  C: { w: 9, d: ["M8.8 2.2C6.5 -1.4 0 -1 0 7C0 15 6.5 15.2 9 11.8"] },
  D: { w: 9, d: ["M0 0L0 14", "M0 0.1C12 -0.4 12 14.4 0 14"] },
  E: { w: 7.5, d: ["M0.2 0L0 14L7.5 13.7", "M0.2 0.1L7.2 -0.2", "M0.2 6.9L6 6.5"] },
  F: { w: 7, d: ["M0.2 0L0 14", "M0.2 0.1L7.2 -0.2", "M0.2 7L5.8 6.6"] },
  G: { w: 9.5, d: ["M8.8 2.2C6.5 -1.4 0 -1 0 7C0 15.4 9.6 16 9.3 8L5.4 8.1"] },
  H: { w: 8.5, d: ["M0 0L0.1 14", "M8.5 0L8.4 14", "M0 7.2L8.5 6.7"] },
  I: { w: 0.8, d: ["M0.5 0L0.3 14"] },
  J: { w: 6, d: ["M6 0L6 10C6 15.5 0 15 0 10.8"] },
  K: { w: 8, d: ["M0 0L0 14", "M7.6 0L0.2 8", "M2.6 5.8L8 14"] },
  L: { w: 7, d: ["M0.2 0L0 14L7 13.6"] },
  M: { w: 11, d: ["M0 14L0.9 0L5.5 9L10.1 0L11 14"] },
  N: { w: 9, d: [N] },
  "Ñ": { w: 9, d: [N, "M2.2 -2.4C4 -4.6 5 -1.2 7 -3.4"] },
  O: { w: 10, d: [O] },
  P: { w: 7.5, d: ["M0 0L0 14", BOWL] },
  Q: { w: 10, d: [O, "M6 10L10 15"] },
  R: { w: 8, d: ["M0 0L0 14", BOWL, "M3.3 7.7L8 14"] },
  S: { w: 8, d: ["M7.6 1.8C5.5 -1.2 0 -0.4 0.3 3.4C0.7 7.2 8 6.4 8 10.6C8 15 1.6 15.2 0 12"] },
  T: { w: 9, d: ["M0 0.2L9 -0.1", "M4.6 0L4.4 14"] },
  U: { w: 8.5, d: ["M0 0L0 9C0 15.6 8.5 15.6 8.5 9L8.5 0"] },
  V: { w: 9, d: ["M0 0L4.5 14L9 0"] },
  W: { w: 12, d: ["M0 0L3 14L6 4L9 14L12 0"] },
  X: { w: 8.5, d: ["M0 0L8.5 14", "M8.5 0L0 14"] },
  Y: { w: 8.5, d: ["M0 0L4.2 7.2", "M8.5 0L3.6 14"] },
  Z: { w: 8.5, d: ["M0 0L8.3 -0.1L0.2 14L8.5 13.8"] },
  "0": { w: 8.4, d: ["M4.2 0C-1.4 0 -1.4 14 4.2 14C9.8 14 9.8 0 3.8 0.3"] },
  "1": { w: 4, d: ["M0 3L3.6 0L3.6 14"] },
  "2": { w: 8, d: ["M0.2 3C0.6 -1.2 8 -1.2 7.6 3.6C7.4 7 2.5 10 0 14L8.2 13.7"] },
  "3": { w: 8, d: ["M0.4 1.6C2.5 -1.2 8 -0.4 7.4 3.4C7 6.2 4.5 6.6 3 6.6C5 6.4 8.6 7.2 8.2 10.6C7.8 14.8 1.6 15 0 12"] },
  "4": { w: 8.5, d: ["M5.6 0L0 9.6L8.6 9.3", "M6.2 5L6 14"] },
  "5": { w: 8, d: ["M1 0.2L0.5 6C3.5 4.4 8.2 5.4 8 9.8C7.8 14.8 1.6 14.8 0 12.4", "M1 0.2L7.6 0"] },
  "6": { w: 8, d: ["M7 0.4C2 1.4 0 6 0 9.6C0 15.4 8.2 15.4 8.2 10C8.2 5 1.4 5 0.2 9.4"] },
  "7": { w: 8, d: ["M0 0.1L8 0L2.8 14"] },
  "8": { w: 8, d: ["M7.4 2.4C6 -1 0.4 -0.6 0.6 3C0.8 6.6 8.2 6.8 8.2 10.6C8.2 15 0 15 0 10.8C0 7 7.6 6.4 7.4 2.2"] },
  "9": { w: 8, d: ["M8 4.4C7.6 9.2 0.2 9 0.2 4.4C0.2 -1 8 -1 8 4.4C8 9 6.6 12.4 3.4 14"] },
  ".": { w: 1, d: ["M0 13.3L0.7 13.8"] },
  ",": { w: 1.4, d: ["M1.2 12.8L0 16"] },
  ":": { w: 1, d: ["M0.2 5L0.7 5.5", "M0.2 12.6L0.7 13.1"] },
  "-": { w: 4.5, d: ["M0 7.6L4.5 7.2"] },
  "_": { w: 7, d: ["M0 14.4L7 14.2"] },
  "+": { w: 7, d: ["M0 7.2L7 7", "M3.5 3.6L3.4 10.6"] },
  "=": { w: 7, d: ["M0 5.4L7 5.1", "M0 9.2L7 9"] },
  "!": { w: 1, d: ["M0.5 0L0.4 9.8", "M0.2 13.2L0.6 13.8"] },
  "¡": { w: 1, d: ["M0.2 1.6L0.6 2.2", "M0.4 5.4L0.5 15.4"] },
  "?": { w: 7, d: ["M0 2.6C1 -1.4 7.4 -0.8 7 3.4C6.7 6 3.4 6.4 3.5 9.8", "M3.4 13.2L3.8 13.8"] },
  "|": { w: 0.8, d: ["M0.6 0L0.2 14"] },
};

/** Palitos para contar: 1 a 4 parados, y el quinto que los cruza. */
const TALLY = 0xe000;
for (let n = 1; n <= 5; n++) {
  const d = Array.from({ length: Math.min(n, 4) }, (_, i) => `M${i * 4 + 0.6} 0L${i * 4} 14`);
  if (n === 5) d.push("M-2.4 11.6L15.4 2.2");
  GLYPHS[String.fromCharCode(TALLY + n)] = { w: Math.min(n, 4) * 4 - 3, d };
}

/** La racha en palitos de a cinco, como se anota en el pizarron. */
export function tally(n: number): string {
  const five = String.fromCharCode(TALLY + 5);
  const rest = n % 5;
  return Array<string>(Math.floor(n / 5)).fill(five).concat(rest ? String.fromCharCode(TALLY + rest) : []).join(" ");
}

const SPACE = 5.2;
/** Aire entre letras. */
const TRACK = 3.1;

export interface Lettering {
  /** Trazos en unidades de la caja, con su letra de origen ya corrida a su lugar. */
  strokes: { d: string; x: number }[];
  /** Caracteres sin trazo propio (un nombre con simbolos raros): van con letra del sistema. */
  loose: { ch: string; x: number }[];
  width: number;
}

/** Compone un texto en mayusculas. Las tildes se agregan como un trazo mas. */
export function letter(text: string): Lettering {
  const out: Lettering = { strokes: [], loose: [], width: 0 };
  let x = 0;
  for (const raw of text.toUpperCase()) {
    if (raw === " ") {
      x += SPACE;
      continue;
    }
    const [base, accent] = GLYPHS[raw] ? [raw, ""] : [...raw.normalize("NFD")];
    const g = GLYPHS[base];
    if (!g) {
      out.loose.push({ ch: raw, x });
      x += 11 + TRACK;
      continue;
    }
    for (const d of g.d) out.strokes.push({ d, x });
    if (accent) {
      const c = g.w / 2;
      out.strokes.push({ d: `M${c - 0.8} -2L${c + 1.6} -4.6`, x });
    }
    x += g.w + TRACK;
  }
  out.width = Math.max(0, x - TRACK);
  return out;
}
