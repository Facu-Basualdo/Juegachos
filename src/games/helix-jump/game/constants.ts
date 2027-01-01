/** Sufijo ":2": temporada nueva, el record viejo no es comparable. */
export const BEST_SCORE_KEY = "mg:helix-jump:best:2";

// --- Simulacion -------------------------------------------------------------
/** Paso fijo. El resultado no depende de los fps: ver `sim/Simulation.ts`. */
export const SIM_DT = 1 / 120;
/** Tope de tiempo que se recupera en un cuadro (pestana trabada). */
export const MAX_FRAME_DT = 0.25;
export const GRAVITY = 24;
export const BOUNCE_VELOCITY = 8.2;
/** Saltito despues de romper el ultimo piso en llamas: da tiempo a mirar abajo. */
export const BREAK_HOP_VELOCITY = 5.5;
export const MAX_FALL_VELOCITY = 18;
/** El tiempo del juego se acelera con la profundidad: 1 -> 1 + PACE_GAIN. */
export const PACE_GAIN = 0.4;
export const PACE_FLOORS = 110;

// --- Medidas ----------------------------------------------------------------
export const BALL_RADIUS = 0.24;
/** Distancia de la pelota al eje. Siempre adelante, del lado de la camara (+Z). */
export const BALL_DISTANCE = 1.55;
export const PILLAR_RADIUS = 0.82;
export const RING_INNER = 0.78;
export const RING_OUTER = 2.3;
export const RING_THICKNESS = 0.34;
export const FLOOR_SPACING = 3.2;

// --- Pisos (angulos en celdas de 15 grados) ----------------------------------
export const CELLS = 24;
export const CELL = (Math.PI * 2) / CELLS;
export const FLOORS_PER_LEVEL = 10;
/** Cuanto perdona el borde de una pua: se ve un poco mas grande de lo que mata. */
export const DANGER_FORGIVENESS = CELL * 0.22;

// --- Racha y puntaje ----------------------------------------------------------
/** Cada tantos pisos seguidos sin picar se gana una carga de fuego. */
export const COMBO_PER_FIRE = 3;
export const MAX_FIRE_CHARGES = 3;
/** Un piso vale su puesto en la racha (1, 2, 3...) hasta este tope. */
export const MAX_FLOOR_POINTS = 10;

// --- Control ------------------------------------------------------------------
export const KEY_SPEED = 5.8;
/** Velocidad del primer instante de la tecla: un toque corto gira poco. */
export const KEY_START_SPEED = 2.4;
export const KEY_ACCEL = 42;
/** 1 = el frente de la torre va pegado al dedo. */
export const DRAG_GAIN = 1.55;

// --- Camara -------------------------------------------------------------------
export const CAM_FOV = 46;
export const CAM_PITCH = 0.47;
/** Ancho de mundo que siempre tiene que entrar (celu parado). */
export const CAM_MIN_WIDTH = 5.5;
export const CAM_MIN_DISTANCE = 13.2;
/** Altura de la pelota en pantalla, de 0 (arriba) a 1 (abajo). */
export const CAM_BALL_SCREEN = 0.34;
export const CAM_FOLLOW = 18;

// --- Vista --------------------------------------------------------------------
export const FLOORS_AHEAD = 6;
export const DANGER_COLOR = 0x3a2450;
export const SPIKE_COLOR = 0xff3b46;
export const SPIKE_TIP_COLOR = 0xffd9c9;
export const FIRE_COLORS = [0xff7a1a, 0xffb020, 0xffdc4a, 0xff4d2e];

export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75;
/** Lo que se ve la pelota reventada antes de que aparezca el game over. */
export const DEATH_PAUSE = 0.75;
