/** Todo el tuning del juego. Distancias en unidades de cancha, tiempos en segundos. */

// ---- Cancha ----
export const VIEW_WIDTH = 540;
export const VIEW_HEIGHT = 760;

// ---- Vitral (grilla de piezas) ----
export const COLS = 9;
export const ROWS = 11;
export const CELL_W = VIEW_WIDTH / COLS;
export const CELL_H = 30;
/** Alto libre entre el techo y la primera fila: por ahi la pelota se mete atras. */
export const GRID_TOP = 48;
/** Rendija que se ve entre piezas. Es solo dibujo: el choque usa la celda entera. */
export const CELL_GAP = 0.5;

// ---- Barra ----
export const PADDLE_Y = 704;
export const PADDLE_HEIGHT = 16;
export const PADDLE_WIDTH = 112;
export const PADDLE_WIDTH_MIN = 34;
/** Cuanto se angosta la barra con cada vitral superado. */
export const PADDLE_SHRINK_PER_WAVE = 7;
export const PADDLE_WIDE_FACTOR = 1.55;
/** Velocidad con el teclado. */
export const PLAYER_SPEED = 680;
/** Arrastre con el dedo: la barra se mueve un poco mas que el dedo. */
export const TOUCH_GAIN = 1.3;
/** Angulo de salida (desde la vertical) al pegar en la punta de la barra. */
export const PADDLE_MAX_ANGLE = 1.02;
/** Nunca sale perfectamente vertical: una barra quieta no puede sostener la pelota. */
export const PADDLE_MIN_ANGLE = 0.07;

// ---- Pelota ----
export const BALL_RADIUS = 8;
export const BALL_SPEED_INITIAL = 470;
export const BALL_SPEED_PER_WAVE = 82;
export const BALL_SPEED_MAX = 1650;
/** Cada rebote en la barra acelera; se reinicia con cada vitral y cada vela. */
export const RALLY_SPEED_PER_HIT = 9;
export const RALLY_SPEED_MAX = 190;
export const MAX_BALLS = 6;
/** Componente vertical minima: sin esto la pelota queda yendo de pared a pared. */
export const MIN_VERTICAL = 0.26;
/** La pelota sale sola de la barra a los tantos segundos. */
export const SERVE_AUTO = 2;
export const MAGNET_HOLD = 1.3;

// ---- Antitrabas ----
/** Rebotes seguidos sin tocar barra ni vidrio antes de torcer el rumbo. */
export const LOOP_BOUNCES = 9;
/** Y a los tantos, la reja que toque cede. */
export const LOOP_BREAK_BOUNCES = 22;
/** Sin romper nada este tiempo, la barra empieza a apuntar sola al vidrio que queda. */
export const STALL_ASSIST = 6;
/** Y a este, una pieza se rinde sola. */
export const STALL_CRACK = 12;
/** Con tan pocas piezas en pie los dos tiempos anteriores se reducen a la mitad. */
export const FEW_LEFT = 3;

// ---- Partida ----
export const LIVES = 3;
export const CHAIN_MAX = 10;
export const POINTS_PANE = 10;
export const POINTS_CRACK = 5;
export const POINTS_THICK = 25;
export const POINTS_ROUNDEL = 20;
export const POINTS_IRON = 50;
export const POINTS_CAPSULE = 50;
export const POINTS_WAVE = 200;
export const FUSE_TIME = 0.09;
/** Entre un vitral y el siguiente: se va la luz y se arma el nuevo. */
export const CLEAR_TIME = 1.1;
export const ASSEMBLE_TIME = 0.9;

// ---- Capsulas ----
export const CAPSULE_W = 46;
export const CAPSULE_H = 26;
export const CAPSULE_SPEED = 165;
export const CAPSULE_CHANCE = 0.13;
/** Como mucho tantas roturas seguidas sin capsula. */
export const CAPSULE_DROUGHT = 10;
export const MAX_CAPSULES = 3;
/** Despues de este vitral no salen mas velas: ninguna partida es eterna. */
export const CANDLE_LAST_WAVE = 10;

export type PowerId = "wide" | "multi" | "magnet" | "pierce" | "slow" | "candle";
/** Duracion de cada mejora; 0 = instantanea. */
export const POWER_TIME: Record<PowerId, number> = {
  wide: 18,
  multi: 0,
  magnet: 14,
  pierce: 6,
  slow: 10,
  candle: 0,
};
export const POWER_WEIGHT: Record<PowerId, number> = {
  wide: 3,
  multi: 3,
  magnet: 2,
  pierce: 2,
  slow: 2,
  candle: 0.4,
};
export const POWER_NAME: Record<PowerId, string> = {
  wide: "Barra ancha",
  multi: "Tres luces",
  magnet: "Imán",
  pierce: "Rayo",
  slow: "Lenta",
  candle: "Vela",
};
export const SLOW_FACTOR = 0.66;

// ---- Tiempo ----
/** Paso fijo de la simulacion: el resultado no depende de los cuadros por segundo. */
export const STEP = 1 / 240;
export const MAX_DT = 0.1;
export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75;
/** Tras perder, cuanto se ignora el toque para no reintentar sin querer. */
export const RETRY_GUARD = 0.7;

export const BEST_KEY = "block-paddle:best:2";
