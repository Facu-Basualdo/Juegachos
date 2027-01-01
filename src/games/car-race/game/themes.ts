/**
 * Los seis barrios de la misma noche mojada (ver DESIGN.md). Un tema define los
 * colores, lo que hay construido y el clima; no toca la geometria de la pista.
 */
export type Weather = "drizzle" | "storm" | "mist" | "dust" | "snow" | "embers";
export type Foliage = "round" | "palm" | "pine";

export interface Theme {
  id: string;
  /** Barrio, para el menu y el HUD. */
  name: string;
  /** Neon que manda: pared, minimapa, selector. */
  accent: string;
  /** Neones de carteles y fachadas (el primero suele ser el que manda). */
  neons: [string, string, string];
  /** Luz de las luminarias de la calle. */
  lamp: string;
  /** Ventanas encendidas. */
  windows: string;
  /** Piso alrededor de la pista y su dibujo. */
  ground: string;
  groundLine: string;
  /** Vereda o banquina pegada a la pared. */
  apron: string;
  asphalt: string;
  /** Brillo del agua sobre el asfalto (rgb). */
  sheen: string;
  kerb: [string, string];
  /** Techos y fachadas. */
  roof: string;
  facade: string;
  weather: Weather;
  /** Bruma de los bordes de la pantalla. */
  haze: string;
  /** Tamanio de los edificios: [minimo, maximo] de lado y altura maxima. */
  lot: [number, number];
  tall: number;
  foliage: Foliage | null;
  /** De 0 a 1: cuanto verde en vez de edificios. */
  green: number;
  /** Extras propios del barrio. */
  feature: "harbor" | "none" | "stands" | "snow" | "slag";
  signs: string[];
}

export const THEMES: Record<string, Theme> = {
  city: {
    id: "city",
    name: "Puerto viejo",
    accent: "#00e0ff",
    neons: ["#00e0ff", "#ffc65c", "#ff5f8f"],
    lamp: "#ffd9a0",
    windows: "#ffcf87",
    ground: "#0c121c",
    groundLine: "rgba(130,170,220,0.07)",
    apron: "#182231",
    asphalt: "#252d3b",
    sheen: "120,190,235",
    kerb: ["#dfe6ee", "#c8304a"],
    roof: "#1a2433",
    facade: "#101825",
    weather: "drizzle",
    haze: "4,10,20",
    lot: [110, 190],
    tall: 0.3,
    foliage: "palm",
    green: 0.12,
    feature: "harbor",
    signs: ["CASINO", "HOTEL", "RIVIERA", "BAR", "YATES"],
  },
  space: {
    id: "space",
    name: "Megaciudad",
    accent: "#b46bff",
    neons: ["#b46bff", "#ff3fa4", "#3fd8ff"],
    lamp: "#e7c8ff",
    windows: "#b9c8ff",
    ground: "#0e0b1a",
    groundLine: "rgba(190,150,255,0.07)",
    apron: "#1d1830",
    asphalt: "#2a273c",
    sheen: "190,140,255",
    kerb: ["#e6e0f2", "#8a3fe0"],
    roof: "#1f1a33",
    facade: "#120e22",
    weather: "storm",
    haze: "10,4,26",
    lot: [120, 210],
    tall: 0.46,
    foliage: null,
    green: 0,
    feature: "none",
    signs: ["霓虹", "面馆", "酒店", "KARAOKE", "24 H", "茶"],
  },
  jungle: {
    id: "jungle",
    name: "Autódromo",
    accent: "#3dff94",
    neons: ["#3dff94", "#f2ffe8", "#ffd23d"],
    lamp: "#eafff2",
    windows: "#e9ffd8",
    ground: "#0a1710",
    groundLine: "rgba(120,220,150,0.06)",
    apron: "#16261c",
    asphalt: "#29332f",
    sheen: "160,235,200",
    kerb: ["#eef4ee", "#d8342c"],
    roof: "#1b2a24",
    facade: "#0f1b16",
    weather: "mist",
    haze: "8,20,16",
    lot: [120, 200],
    tall: 0.2,
    foliage: "round",
    green: 0.62,
    feature: "stands",
    signs: ["BOXES", "PADDOCK", "GOMAS", "PRENSA"],
  },
  desert: {
    id: "desert",
    name: "Ruta del desierto",
    accent: "#ffae34",
    neons: ["#ffae34", "#ff5a4d", "#48e0c8"],
    lamp: "#ffc27a",
    windows: "#ffb566",
    ground: "#1b110a",
    groundLine: "rgba(255,180,110,0.06)",
    apron: "#2b1d12",
    asphalt: "#362c25",
    sheen: "255,190,120",
    kerb: ["#f0e2cc", "#c8562a"],
    roof: "#2c1f16",
    facade: "#1c130d",
    weather: "dust",
    haze: "26,12,4",
    lot: [110, 180],
    tall: 0.16,
    foliage: "palm",
    green: 0.4,
    feature: "none",
    signs: ["MOTEL", "NAFTA", "TACOS", "OASIS", "BILLAR"],
  },
  ice: {
    id: "ice",
    name: "Barrio del hielo",
    accent: "#c9f4ff",
    neons: ["#c9f4ff", "#5aa8ff", "#ff9ecb"],
    lamp: "#dff4ff",
    windows: "#ffdca8",
    ground: "#132430",
    groundLine: "rgba(210,240,255,0.08)",
    apron: "#2b4252",
    asphalt: "#2b3a46",
    sheen: "190,230,255",
    kerb: ["#f4fbff", "#3f7fd0"],
    roof: "#a9c3d2",
    facade: "#182a38",
    weather: "snow",
    haze: "10,26,38",
    lot: [110, 180],
    tall: 0.2,
    foliage: "pine",
    green: 0.5,
    feature: "snow",
    signs: ["TERMAS", "REFUGIO", "SKI", "CAFÉ"],
  },
  volcano: {
    id: "volcano",
    name: "Acería",
    accent: "#ff5a36",
    neons: ["#ff5a36", "#ffb03a", "#ff3f6e"],
    lamp: "#ffb27a",
    windows: "#ff9a4a",
    ground: "#160c0c",
    groundLine: "rgba(255,140,100,0.06)",
    apron: "#271717",
    asphalt: "#302829",
    sheen: "255,140,100",
    kerb: ["#efe2dc", "#e04a24"],
    roof: "#281c1d",
    facade: "#170e0f",
    weather: "embers",
    haze: "24,5,4",
    lot: [120, 210],
    tall: 0.32,
    foliage: null,
    green: 0,
    feature: "slag",
    signs: ["ACERÍA", "TURNO 3", "FUNDICIÓN", "MUELLE 9"],
  },
};

export function themeFor(id: string): Theme {
  return THEMES[id] ?? THEMES.city;
}

/** "#rrggbb" a "r,g,b", para armar rgba() con alfa. */
export function rgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}
