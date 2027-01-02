export const GAME_ID = "buscaoro";
export const BEST_KEY = "buscaoro:best";

export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75;

/** Paso fijo de la simulacion. */
export const STEP_DT = 1 / 120;

/** Duracion de la partida y de cada capa de la mina, en s. */
export const RUN_TIME = 60;
export const LAYER_TIME = 20;
export const LAYERS = 3;
/** Bajada del ascensor entre una capa y la siguiente, en s. */
export const DESCENT_TIME = 1.1;

// ---------- Mundo (unidades propias: la mina mide 10 x 10) ----------
export const MINE_W = 10;
export const MINE_D = 10;
/** Pivote de la soga, por encima de la superficie. */
export const PIVOT_X = MINE_W / 2;
export const PIVOT_Y = -0.7;
/** Largo de la soga con el gancho en reposo. */
export const ROPE_REST = 1.05;
export const HOOK_R = 0.24;

// ---------- Balanceo ----------
export const SWING_AMP = 1.17;
/** Periodo del balanceo por capa, en s: cada capa un poco mas nerviosa. */
export const SWING_PERIOD = [3.7, 3.35, 3.0];
/** 0 = seno puro, 1 = triangular: que tan pareja es la velocidad angular. */
export const SWING_FLAT = 0.94;

// ---------- Gancho ----------
export const LAUNCH_SPEED = 12;
export const REEL_EMPTY = 7;
/** Desde que engancho algo hasta que se puede soltar (evita el doble toque). */
export const RELEASE_GUARD = 0.3;
/**
 * Racha: cada cosa buena seguida sube el multiplicador; errarle, traer basura o volar
 * un barril la corta. Es lo que hace que apuntar rinda mas que apretar sin parar.
 */
export const STREAK_STEP = 0.5;
export const STREAK_MAX = 3;
/** Radio de la explosion del barril y cuanto queda aturdido el minero. */
export const BLAST_R = 2.1;
export const STUN_TIME = 1.1;
