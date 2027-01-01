/** Las complicaciones del reloj: que figura suma cada etapa y cuando entra. */
export type Figure = "plain" | "swing" | "double" | "retro";

export interface Stage {
  /** Aciertos con los que se abre. */
  from: number;
  numeral: string;
  name: string;
  hint: string;
  /** Figura que se estrena: las primeras de la etapa son siempre esa. */
  debut: Figure;
  /** Sorteo del resto de la etapa (repetir una figura le da mas peso). */
  pool: readonly Figure[];
}

export const STAGES: readonly Stage[] = [
  { from: 0, numeral: "I", name: "La hora", hint: "Tocá cuando la aguja pase por la ventana", debut: "plain", pool: ["plain"] },
  { from: 4, numeral: "II", name: "Rubí", hint: "El centro rojo vale 2. Tres seguidos: 3", debut: "plain", pool: ["plain"] },
  { from: 10, numeral: "III", name: "Péndulo", hint: "La ventana va y viene", debut: "swing", pool: ["swing", "swing", "plain"] },
  { from: 17, numeral: "IV", name: "Sonería", hint: "Dos ventanas: tocá en las dos", debut: "double", pool: ["double", "double", "swing", "plain"] },
  { from: 26, numeral: "V", name: "Retrógrada", hint: "La aguja rebota en el tope y vuelve", debut: "retro", pool: ["retro", "retro", "double", "swing", "plain"] },
  { from: 35, numeral: "VI", name: "Doble esfera", hint: "Se turnan los dos aros: mirá el encendido", debut: "plain", pool: ["plain", "retro", "double", "swing"] },
  { from: 48, numeral: "VII", name: "Luna llena", hint: "Todo junto. Hasta donde llegues", debut: "swing", pool: ["retro", "double", "swing", "plain"] },
];

export const STAGE_RUBY = 1;
export const STAGE_SWING = 2;
export const STAGE_DOUBLE = 3;
export const STAGE_RETRO = 4;
export const STAGE_TWO_RINGS = 5;
export const STAGE_MOON = 6;
/** Cuantas figuras seguidas del estreno al abrir una etapa. */
export const DEBUT_FIGURES = 2;

export function stageFor(hits: number): number {
  let s = 0;
  while (s + 1 < STAGES.length && hits >= STAGES[s + 1].from) s++;
  return s;
}
