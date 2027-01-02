import { ROOM_LEVELS } from "./constants";

/**
 * De que niveles (0-based) sale cada uno de los de la ronda: uno por tramo, para que
 * suba la dificultad y en tres minutos se llegue lejos. Los ultimos no entran: con el
 * reloj corriendo no los pasa nadie.
 */
const TIERS: [number, number][] = [[0, 4], [5, 8], [9, 14], [15, 19], [20, 26]];

/** Los niveles de la ronda, iguales para toda la sala (misma semilla). */
export function roomLevels(seedText: string): number[] {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) h = Math.imul(h ^ seedText.charCodeAt(i), 16777619);
  const next = (): number => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 2 ** 32;
  };
  return TIERS.slice(0, ROOM_LEVELS).map(([a, b]) => a + Math.floor(next() * (b - a + 1)));
}
