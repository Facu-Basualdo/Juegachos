import {
  HALF_WINDOW_DECAY, HALF_WINDOW_FLOOR, HALF_WINDOW_START, SPEED_CAP, SPEED_DECAY, SPEED_START,
  STAGE_RELIEF, STAGE_RELIEF_HITS,
} from "./constants";
import { STAGES, stageFor } from "./stages";

/** Velocidad de la aguja (rad/s) tras `hits` aciertos: sube rapido al principio y se acerca al techo. */
export function speedAt(hits: number): number {
  return SPEED_START + (SPEED_CAP - SPEED_START) * (1 - Math.exp(-hits / SPEED_DECAY));
}

/** Media ventana de toque en segundos, con el alivio de estreno de cada etapa. */
export function halfWindowAt(hits: number): number {
  const base = HALF_WINDOW_FLOOR + (HALF_WINDOW_START - HALF_WINDOW_FLOOR) * Math.exp(-hits / HALF_WINDOW_DECAY);
  const stage = stageFor(hits);
  if (stage === 0) return base;
  const since = hits - STAGES[stage].from;
  return base * (1 + STAGE_RELIEF * Math.max(0, 1 - since / STAGE_RELIEF_HITS));
}
