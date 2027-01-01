export const TAU = Math.PI * 2;

// --- Geometria de la esfera (unidades; la escala la pone Layout) ---
export const R_PLATE = 94; // plato central con el puntaje
export const R_COLLAR = 104; // collar que lleva las agujas
export const R_INNER = 128; // carril de adentro
export const W_INNER = 27;
export const R_SUB = 178; // centro de las subesferas
export const SUB_RADIUS = 29;
export const R_OUTER = 236; // carril de afuera
export const W_OUTER = 37;
export const R_BEZEL_IN = 257;
export const R_BEZEL_OUT = 285;
/** Borde de la rueda grande que asoma detras del bisel. */
export const R_WHEEL = 300;

// --- Curva de dificultad (ver curve.ts) ---
// La dificultad se define en MILISEGUNDOS de ventana, no en radianes: el arco
// dibujado sale de multiplicarla por la velocidad. Asi el techo es humano.
export const HALF_WINDOW_START = 0.25; // s
export const HALF_WINDOW_FLOOR = 0.052; // s (ventana entera: 104 ms)
export const HALF_WINDOW_DECAY = 22; // aciertos
export const SPEED_START = 1.9; // rad/s
export const SPEED_CAP = 4.5;
export const SPEED_DECAY = 28; // aciertos
/** Cada etapa nueva arranca con la ventana mas ancha y se normaliza en unos toques. */
export const STAGE_RELIEF = 0.35;
export const STAGE_RELIEF_HITS = 4;

// --- Ubicacion de las ventanas ---
/** Tiempo minimo entre que aparece una ventana y la aguja toca su borde. */
export const MIN_LEAD_S = 0.62;
/** Lo mismo cuando el juego pasa al otro aro: hay que mover la vista. */
export const MIN_LEAD_SWITCH_S = 0.85;
export const MIN_LEAD_RAD = 1.15;
export const LEAD_SPREAD_RAD = 2.3;
/** Separacion minima entre las dos ventanas de la soneria. */
export const MIN_GAP_S = 0.42;
/** Cuanto tarda la aguja en llegar al tope de la retrograda. */
export const PIN_MIN_S = 0.55;
export const PIN_MAX_S = 0.9;
/** Aire minimo entre un tope o la aguja y el borde de la ventana. */
export const CLEARANCE_RAD = 0.42;

// --- Pendulo ---
export const SWING_AMP_MIN = 0.3;
export const SWING_AMP_MAX = 0.5;
export const SWING_RATE_MIN = 1.5; // rad/s de la oscilacion
export const SWING_RATE_MAX = 2.1;

// --- Centro perfecto ---
export const PERFECT_RATIO = 0.3;
export const PERFECT_MIN_S = 0.02;
export const STREAK_MAX = 3;
export const POINTS_HIT = 1;
export const POINTS_PERFECT = 2;
export const POINTS_STREAK = 3;

// --- Toque ---
/** Lo que tarda el cuadro en llegar a la vista: se descuenta al juzgar el toque. */
export const DISPLAY_LATENCY_S = 0.018;
/** Un segundo toque pegado al acierto es un rebote del dedo, no un intento. */
export const TAP_GUARD_S = 0.09;
/** Cuanto se deja ver el error antes de tapar la esfera con el game over. */
export const DEATH_HOLD_S = 0.95;
export const RESTART_GUARD_S = 0.5;

export const MAX_DT = 0.05;

export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75;

export const BEST_KEY = "ring-runner:best:2";

export const FONT = '"Palatino Linotype", Palatino, "Book Antiqua", "URW Palladio L", "Noto Serif", Georgia, serif';
