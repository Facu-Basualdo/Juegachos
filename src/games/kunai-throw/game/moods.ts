/** Como es la noche de cada nivel: luz, clima y madera. Se repite al llegar al final. */
export type Weather = "bambu" | "niebla" | "lluvia" | "arces" | "nieve" | "petalos";

export interface Mood {
  name: string;
  skyTop: string;
  skyLow: string;
  fog: string;
  moon: string;
  /** Cuanta niebla pasa entre las capas, 0..1. */
  haze: number;
  weather: Weather;
  /** Viento: inclina el bambu y arrastra lo que cae. */
  wind: number;
  wood: Wood;
}

export interface Wood {
  face: string;
  heart: string;
  ring: string;
  bark: string;
  barkLight: string;
  /** Corteza con rayitas negras (abedul). */
  dashes?: boolean;
}

export const MOODS: readonly Mood[] = [
  {
    name: "Claro de luna",
    skyTop: "#22343f",
    skyLow: "#9fb3ac",
    fog: "#b4c4bb",
    moon: "#f4ecd3",
    haze: 0.55,
    weather: "bambu",
    wind: 0.5,
    wood: { face: "#cf9d60", heart: "#8c5a30", ring: "#6e4422", bark: "#3d2a1e", barkLight: "#7a5636" },
  },
  {
    name: "Niebla",
    skyTop: "#43555a",
    skyLow: "#b9c6bc",
    fog: "#cdd6ca",
    moon: "#e9ebdc",
    haze: 1,
    weather: "niebla",
    wind: 0.2,
    wood: { face: "#d9b679", heart: "#a87845", ring: "#85592f", bark: "#5a4231", barkLight: "#94714e" },
  },
  {
    name: "Lluvia",
    skyTop: "#18262f",
    skyLow: "#6f8893",
    fog: "#8ba1a8",
    moon: "#d3dcd8",
    haze: 0.7,
    weather: "lluvia",
    wind: 1.1,
    wood: { face: "#b5744c", heart: "#70392a", ring: "#552a1e", bark: "#2e211d", barkLight: "#62473a" },
  },
  {
    name: "Arces",
    skyTop: "#3a2c3a",
    skyLow: "#c9a387",
    fog: "#d6b598",
    moon: "#fbe3b0",
    haze: 0.5,
    weather: "arces",
    wind: 1.4,
    wood: { face: "#d79457", heart: "#96482a", ring: "#77361f", bark: "#43281f", barkLight: "#83503a" },
  },
  {
    name: "Nieve",
    skyTop: "#33465a",
    skyLow: "#bccad4",
    fog: "#d5dfe4",
    moon: "#f5f6f0",
    haze: 0.75,
    weather: "nieve",
    wind: 0.4,
    wood: { face: "#dcc198", heart: "#b08a5c", ring: "#8d6a43", bark: "#cfc8b8", barkLight: "#efe9da", dashes: true },
  },
  {
    name: "Luna roja",
    skyTop: "#1d1620",
    skyLow: "#8d5a55",
    fog: "#a9736a",
    moon: "#eeb598",
    haze: 0.6,
    weather: "petalos",
    wind: 0.8,
    wood: { face: "#8a6a58", heart: "#3e2b2b", ring: "#33211f", bark: "#1b1517", barkLight: "#4d3b3a" },
  },
];

export const moodFor = (level: number): Mood => MOODS[(level - 1) % MOODS.length];
