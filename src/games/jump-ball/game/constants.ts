/** Valores ajustables de Bounce Rush. Ajustar aca primero. */

// --- Ranking ---
/** Sufijo ":2" = temporada 2 (puntaje y recorrido nuevos, ver meta.ts). */
export const BEST_SCORE_KEY = "jump-ball:best:2";
export const POINTS_PER_GEM = 10;

// --- Carriles (unidades de mundo) ---
/** Medio carril: el generador ubica las islas en multiplos de esto. */
export const STEP_X = 1.35;
/** Centro del carril de afuera (los carriles son -LANE_X, 0, +LANE_X). */
export const LANE_X = STEP_X * 2;
/** Hasta donde puede ir la bola hacia los costados. */
export const MAX_BALL_X = LANE_X + 1.1;

// --- Bola ---
export const BALL_RADIUS = 0.5;
/** Velocidad lateral, unidades por segundo (igual con teclado, mouse y dedo). */
export const STEER_SPEED = 10.5;
/** Cuanto perdona el borde de una isla: se aterriza con el centro un poco afuera. */
export const EDGE_FORGIVE = 0.24;
/** Distancia lateral a la que se agarra una gema. */
export const GEM_REACH = 0.95;
/** Altura del centro de una gema apoyada sobre una isla. */
export const GEM_Y = 0.95;

// --- Ritmo: duracion de un salto (s), ver pace.ts ---
export const HOP_START = 0.59;
export const HOP_SETTLED = 0.385;
export const HOP_TAU = 48;
/** Despues de esto el salto se sigue acortando despacito, hasta HOP_FLOOR. */
export const HOP_CREEP_FROM = 130;
export const HOP_CREEP = 0.00035;
export const HOP_FLOOR = 0.31;

// --- Velocidad hacia adelante (m/s) ---
export const SPEED_START = 9;
export const SPEED_TOP = 19;
export const SPEED_TAU = 60;

// --- Dificultad del recorrido: 1 - exp(-t / DIFFICULTY_TAU) ---
export const DIFFICULTY_TAU = 85;
/** Parte del tiempo de un salto que puede pedir el cruce lateral (facil / dificil). */
export const LOAD_EASY = 0.5;
export const LOAD_HARD = 0.8;
/** El cruce se mide hasta quedar a esta fraccion del ancho del centro del destino. */
export const LOAD_LANDING = 0.35;
/** Segundo en que entra cada baldosa especial, con un tramo facil de presentacion. */
export const UNLOCK = { hongo: 9, laja: 22, balsa: 36, zarza: 52 } as const;

// --- Altura del salto ---
export const HOP_HEIGHT = 2.05;
export const SPRING_HEIGHT = 4.3;

// --- Dibujado ---
/** Hasta donde se ven islas del camino (m adelante) y cuando se dejan de dibujar. */
export const VIEW_AHEAD = 92;
export const VIEW_BEHIND = 9;
export const FOG_NEAR = 30;
export const FOG_FAR = 250;
export const CLOUD_SEA_Y = -17;

// --- Bucle ---
/** Tope de dt por cuadro (s), para que un tiron no adelante la partida de golpe. */
export const MAX_DT = 0.05;
export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75;
/** Lo que dura la caida antes de mostrar el final. */
export const FALL_TIME = 0.95;
