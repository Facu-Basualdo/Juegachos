/**
 * Paleta de "Siete Vidas" (ver DESIGN.md). La regla que la ordena: lo que se TOCA
 * es oscuro con el canto iluminado; lo que es FONDO es claro, brumoso y sin canto.
 */
export const C = {
  // Cielo: de la noche de arriba a la hora dorada de abajo.
  skyTop: "#5a5fb0",
  skyHigh: "#8d86cc",
  skyMid: "#e7a7b8",
  skyLow: "#ffc48a",
  skyBottom: "#ffdf9e",
  sun: "#fff3cf",

  // Fondos, de lejos a cerca.
  dayFar: "#f3b392",
  dayMid: "#e0917f",
  dayNear: "#cf7d78",
  nightFar: "#8580c6",
  nightMid: "#6a66b2",
  nightNear: "#5e5aa6",
  // La bruma que sube de cada calle: por eso un hueco brilla, y se lee como vacio.
  dayFog: "#ffd9a0",
  nightFog: "#aaa4ec",

  // Lo que se toca.
  dayWall: "#5e2440",
  dayWallDark: "#451a33",
  dayWallLight: "#7c3550",
  dayEdge: "#ffe6a6",
  dayTile: "#d9694a",
  nightWall: "#1d1b4b",
  nightWallDark: "#131236",
  nightWallLight: "#302e6e",
  nightEdge: "#b9dcff",
  nightTile: "#5b78d8",
  windowLit: "#ffcf5c",
  windowDay: "#f7a35f",
  brick: "#8c3038",
  brickLine: "#5f1c2b",
  tank: "#2f4f9e",
  tankLine: "#1d3272",

  // Peligro, movimiento, jugador: tres colores que no aparecen en ningun otro lado.
  danger: "#ff3355",
  dangerTip: "#fff6ee",
  mover: "#ffc21f",
  wood: "#a8653a",
  woodDark: "#6e3b24",
  me: "#13d3c0",

  ink: "#1a1026",
  cream: "#fff4dc",
} as const;

/** Rivales, por asiento. Nunca turquesa: ese soy yo en todas las pantallas. */
export const RIVALS = [
  "#e02f6d",
  "#2f6bff",
  "#2e9e46",
  "#f07818",
  "#8a35d6",
  "#a0522d",
  "#e8e2d2",
  "#4a4660",
];

export const FONT = `"Avenir Next", "Futura", "Century Gothic", "Trebuchet MS", system-ui, sans-serif`;
