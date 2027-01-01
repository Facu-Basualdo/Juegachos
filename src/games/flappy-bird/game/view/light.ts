import { hex, mix, tintBy, type RGB } from "./color";

/** Una hora del dia: el cielo, el aire y como tine todo lo demas. */
export interface Light {
  id: "dia" | "siesta" | "atardecer" | "noche" | "amanecer";
  label: string;
  sky: readonly [RGB, RGB, RGB];
  /** Color del aire: a donde se va aclarando lo lejano. */
  haze: RGB;
  tint: RGB;
  cloud: RGB;
  cloudShade: RGB;
  /** Sol o luna: color y altura (fraccion del cielo). */
  disc: RGB;
  discGlow: RGB;
  discY: number;
  stars: boolean;
}

const light = (
  id: Light["id"],
  label: string,
  sky: [string, string, string],
  haze: string,
  tint: RGB,
  cloud: [string, string],
  disc: [string, string, number],
): Light => ({
  id,
  label,
  sky: [hex(sky[0]), hex(sky[1]), hex(sky[2])],
  haze: hex(haze),
  tint,
  cloud: hex(cloud[0]),
  cloudShade: hex(cloud[1]),
  disc: hex(disc[0]),
  discGlow: hex(disc[1]),
  discY: disc[2],
  stars: id === "noche",
});

/** El orden de las horas: una por paisaje. */
export const LIGHTS: readonly Light[] = [
  light("dia", "de mañana", ["#63b4d6", "#a5d8e0", "#f3eccb"], "#cfe5da", [1, 1, 1],
    ["#fdf6e3", "#c9dfe4"], ["#ffe9a0", "#fbf3c8", 0.2]),
  light("siesta", "a la siesta", ["#6fb3bf", "#cfdcb4", "#fbd28a"], "#efd6a0", [1.03, 0.95, 0.82],
    ["#fff0cf", "#e6c795"], ["#fff3b8", "#fde29c", 0.3]),
  light("atardecer", "al atardecer", ["#54508f", "#c9708a", "#fbab66"], "#d48c8a", [0.96, 0.74, 0.76],
    ["#f7b294", "#96618f"], ["#ffd98a", "#f99a6a", 0.62]),
  light("noche", "de noche", ["#14224a", "#27427a", "#5f82a3"], "#36557f", [0.42, 0.52, 0.86],
    ["#5a78a6", "#2c477a"], ["#fbf3d3", "#4a6a9c", 0.22]),
  light("amanecer", "al amanecer", ["#7d97c9", "#edb9c2", "#fde2b4"], "#e2c2c9", [0.97, 0.86, 0.9],
    ["#fff0e6", "#d5a9bd"], ["#fff0c0", "#fbcfae", 0.66]),
];

/** Color de un objeto del paisaje segun su distancia (0 = cerca, 1 = horizonte). */
export const lit = (l: Light, base: string, depth: number): RGB =>
  mix(tintBy(hex(base), l.tint), l.haze, depth);

/** Las columnas, el pajaro y las frutas apenas se tinen: tienen que leerse siempre. */
export const litFront = (l: Light, base: string, amount = 0.45): RGB => {
  const c = hex(base);
  return mix(c, tintBy(c, l.tint), amount);
};
