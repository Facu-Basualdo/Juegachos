import type { PowerId } from "./constants";

/** Iconos de las mejoras en una caja de 24x24: los usan las capsulas (canvas) y el HUD (svg). */
export const POWER_ICON: Record<PowerId, string> = {
  // Barra con flechas hacia los dos lados.
  wide: "M1 12 L7 6 V10 H17 V6 L23 12 L17 18 V14 H7 V18 Z",
  // Tres puntos de luz.
  multi:
    "M12 2.5 a4 4 0 1 0 0.01 0 Z M5.5 13 a4 4 0 1 0 0.01 0 Z M18.5 13 a4 4 0 1 0 0.01 0 Z",
  // Herradura.
  magnet: "M3 3 H9 V13 a3 3 0 0 0 6 0 V3 H21 V13 a9 9 0 0 1 -18 0 Z M3 5.5 H9 V7.5 H3 Z M15 5.5 H21 V7.5 H15 Z",
  // Rayo hacia arriba que cruza una pieza.
  pierce: "M12 1 L19 9 H14.5 V23 H9.5 V9 H5 Z",
  // Reloj de arena.
  slow: "M4 2 H20 V5 C20 9 14.5 10 14.5 12 C14.5 14 20 15 20 19 V22 H4 V19 C4 15 9.5 14 9.5 12 C9.5 10 4 9 4 5 Z",
  // Llama.
  candle: "M12 1 C13 6 19 9 19 15 A7 7 0 0 1 5 15 C5 11 8 10 9 6 C10.5 8 11 8.5 11.5 9 C12.5 6.5 12 3.5 12 1 Z",
};

/** Color del vidrio de cada medallon (el icono va oscuro encima). */
export const POWER_COLOR: Record<PowerId, string> = {
  wide: "#f6c65a",
  multi: "#f4ead0",
  magnet: "#ff8a8a",
  pierce: "#ffa04a",
  slow: "#8fd0ff",
  candle: "#ffe08a",
};
