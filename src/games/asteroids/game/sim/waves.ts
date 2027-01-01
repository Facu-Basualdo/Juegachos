import { WAVE_SPEED_MAX, WAVE_SPEED_STEP } from "../constants";
import type { EnemyKind } from "./types";

/**
 * Oleadas. Las seis primeras presentan una idea cada una; despues el ciclo se repite
 * con mas cantidad y mezclando lo ya aprendido. Cada entrada dice QUE entra y CUANDO;
 * el donde lo resuelve el mundo (lejos de la nave, trazandose).
 */
export interface SpawnOrder {
  at: number;
  what: "rock" | EnemyKind;
  size: number;
  /** Rumbo comun de la lluvia; undefined = cada roca elige el suyo. */
  heading?: number;
}

export interface WaveDef {
  name: string;
  tip: string;
  orders: SpawnOrder[];
}

export const waveSpeed = (wave: number): number => Math.min(WAVE_SPEED_MAX, 1 + (wave - 1) * WAVE_SPEED_STEP);

const rocks = (count: number, size: number, at = 0, every = 0.12): SpawnOrder[] =>
  Array.from({ length: count }, (_, i) => ({ at: at + i * every, what: "rock" as const, size }));

const foes = (what: EnemyKind, count: number, at: number, every: number): SpawnOrder[] =>
  Array.from({ length: count }, (_, i) => ({ at: at + i * every, what, size: 0 }));

export function buildWave(wave: number, rng: () => number): WaveDef {
  const lap = Math.floor((wave - 1) / 6);
  switch ((wave - 1) % 6) {
    case 0:
      return {
        name: lap === 0 ? "CAMPO ABIERTO" : "CAMPO DENSO",
        tip: lap === 0 ? "ROMPÉ TODO" : "MÁS ROCA, MENOS LUGAR",
        orders: [...rocks(4 + lap * 2, 3), ...rocks(lap * 2, 2, 1), ...foes("saucer", lap, 7, 6)],
      };
    case 1:
      return {
        name: lap === 0 ? "PLATILLO" : "PATRULLA",
        tip: "TIRA ROMBOS CON MALA PUNTERÍA",
        orders: [...rocks(3 + lap * 2, 3), ...foes("saucer", 1 + lap * 2, 3, 4), ...foes("hunter", lap, 11, 7)],
      };
    case 2: {
      const heading = rng() * Math.PI * 2;
      const orders: SpawnOrder[] = [];
      const count = 12 + lap * 6;
      for (let i = 0; i < count; i++) orders.push({ at: i * (0.5 / (1 + lap * 0.35)), what: "rock", size: i % 3 === 0 ? 2 : 1, heading });
      orders.push(...foes("saucer", lap, 4, 5));
      return { name: "LLUVIA DE PIEDRAS", tip: "TODAS VIENEN DEL MISMO LADO", orders };
    }
    case 3:
      return {
        name: lap === 0 ? "CAZADOR" : "JAURÍA",
        tip: "CUANDO TE MARCA, CORRETE DE LA LÍNEA",
        orders: [...rocks(3 + lap * 2, 3), ...foes("hunter", 1 + lap, 3, 4.5), ...foes("saucer", lap, 9, 6)],
      };
    case 4:
      return {
        name: "CAMPO MINADO",
        tip: "TU DISPARO LAS REVIENTA SIN LASTIMARTE",
        orders: [...foes("mine", 5 + lap * 2, 0, 0.25), ...rocks(3 + lap * 2, 3, 0.4), ...foes("hunter", lap, 8, 6)],
      };
    default:
      return {
        name: lap === 0 ? "COLOSO" : "COLOSOS",
        tip: "AGUANTA SEIS TIROS",
        orders: [
          ...rocks(1 + Math.min(1, lap), 4, 0, 1),
          ...rocks(3 + lap * 2, 1, 0.6),
          ...foes("saucer", 1 + lap, 7, 7),
          ...foes("hunter", lap, 12, 8),
        ],
      };
  }
}
