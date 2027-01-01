export const TOTAL_ROUNDS = 1;
export const MIN_TARGET_TIME = 3.0; // seconds
export const MAX_TARGET_TIME = 12.0; // seconds
export const BLIND_THRESHOLD = 1.5; // seconds
export const BEST_KEY = "blind-time:best:2";

export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75; // seconds
export const MAX_DT = 0.1; // capping delta time to avoid jumps on tab blur

/** Segundos por vuelta de la esfera. Tiene que cubrir el objetivo maximo y el tope de espera (15 s). */
export const DIAL_SECONDS = 15;
