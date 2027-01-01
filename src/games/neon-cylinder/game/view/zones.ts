/**
 * Las seis zonas del tunel. Cada una cambia cuatro cosas a la vez: la seccion del tubo,
 * la trama de la pared y el cielo (los dos por `mode`, ver `glsl.ts`) y la paleta.
 */
export interface Zone {
  name: string;
  /** Cual de las tramas / cielos del shader usa. */
  mode: number;
  /** Lados de la seccion del tubo; 0 = redonda. */
  sides: number;
  skyLow: string;
  skyHigh: string;
  /** La luz del fondo: tambien la que derraman las aberturas. */
  glow: string;
  wallA: string;
  wallB: string;
  line: string;
  /** Filo de los discos: siempre casi blanco, apenas teñido. */
  lip: string;
  /** Cuerpo de los discos: siempre casi negro. */
  ink: string;
  /** Color del HUD. */
  accent: string;
  /** Melodia: nota base (Hz) y grados en semitonos que van sonando disco a disco. */
  root: number;
  notes: readonly number[];
}

export const ZONES: readonly Zone[] = [
  {
    name: "Ocaso",
    mode: 0,
    sides: 0,
    skyLow: "#ff7a3c",
    skyHigh: "#3b0f5c",
    glow: "#ffb35c",
    wallA: "#1c0a2b",
    wallB: "#4a1450",
    line: "#ff3f86",
    lip: "#fff0d8",
    ink: "#12061c",
    accent: "#ffb35c",
    root: 220,
    notes: [0, 3, 7, 10, 12, 10, 7, 3],
  },
  {
    name: "Medianoche",
    mode: 1,
    sides: 6,
    skyLow: "#0b1c5c",
    skyHigh: "#050a26",
    glow: "#7fb0ff",
    wallA: "#070d2c",
    wallB: "#122565",
    line: "#ff4056",
    lip: "#eaf3ff",
    ink: "#04060f",
    accent: "#8fbaff",
    root: 196,
    notes: [0, 7, 10, 14, 15, 14, 10, 7],
  },
  {
    name: "Damero",
    mode: 2,
    sides: 8,
    skyLow: "#5a1390",
    skyHigh: "#2a0a5e",
    glow: "#ff7ad9",
    wallA: "#1d0938",
    wallB: "#5b1a8f",
    line: "#ff2fa8",
    lip: "#ffeefb",
    ink: "#0d0419",
    accent: "#ff8fdd",
    root: 233.1,
    notes: [0, 4, 7, 11, 14, 11, 7, 4],
  },
  {
    name: "Eclipse",
    mode: 3,
    sides: 0,
    skyLow: "#4a0712",
    skyHigh: "#1c0309",
    glow: "#ff5a36",
    wallA: "#120406",
    wallB: "#7a1018",
    line: "#ff6a3d",
    lip: "#ffe9df",
    ink: "#070203",
    accent: "#ff7a55",
    root: 174.6,
    notes: [0, 1, 7, 8, 12, 8, 7, 1],
  },
  {
    name: "Aurora",
    mode: 4,
    sides: 0,
    skyLow: "#06434f",
    skyHigh: "#04172f",
    glow: "#8dfbe6",
    wallA: "#04202f",
    wallB: "#0b5a66",
    line: "#8f6bff",
    lip: "#edfffb",
    ink: "#020b12",
    accent: "#8dfbe6",
    root: 261.6,
    notes: [0, 2, 7, 9, 14, 9, 7, 2],
  },
  {
    name: "Cenit",
    mode: 5,
    sides: 12,
    skyLow: "#7a4a12",
    skyHigh: "#0c2f2c",
    glow: "#ffe3a0",
    wallA: "#04201f",
    wallB: "#0d4540",
    line: "#f0a63a",
    lip: "#fff6e0",
    ink: "#020d0c",
    accent: "#ffd47a",
    root: 207.7,
    notes: [0, 5, 7, 12, 17, 12, 7, 5],
  },
];

export function zoneAt(index: number): Zone {
  return ZONES[index % ZONES.length];
}

const ROMAN = ["", "", " II", " III", " IV", " V", " VI"];

/** Nombre para el cartel: la segunda vuelta por las zonas es "Ocaso II". */
export function zoneTitle(index: number): string {
  const lap = Math.floor(index / ZONES.length) + 1;
  return zoneAt(index).name + (ROMAN[lap] ?? ` ${lap}`);
}
