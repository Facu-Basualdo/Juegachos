export const GAME_ID = "buscaminas";
export const BEST_KEY_PREFIX = "buscaminas_best_";

export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.8; // segundos por cartel
export const MAX_DT = 0.1;

/**
 * Tope de sorteos del generador. Medido: en Experto hacen falta 8 de mediana y 31 en el
 * peor de 60 tableros, asi que 400 es una red que no se usa (y tarda ~0.2 s).
 */
export const MAX_TRIES = 400;

/** Segundos que tardan en aparecer las demas minas despues de pisar una. */
export const REVEAL_TIME = 0.9;
/** Pausa para mirar el tablero terminado antes de que lo tape el cartel. */
export const LOSS_PAUSE = 0.8;
export const WIN_PAUSE = 0.9;

/**
 * En sala el juego se corta solo un instante antes que el reloj de la sala: asi reporta
 * cuanto despejo en vez del parcial generico de RoomMode, que en un juego "lower" empata
 * a todos ultimos (quedaria detras de los que ya explotaron).
 */
export const DEADLINE_MARGIN_MS = 400;

/** Lado de la casilla en px. Con el dedo, menos de 30 es errarle y perder. */
export const CELL_MAX = 36;
export const CELL_MIN_MOUSE = 22;
export const CELL_MIN_TOUCH = 30;

/** Dejar apretado para poner una bandera, y cuanto se puede mover el dedo. */
export const LONG_PRESS_MS = 320;
export const TAP_SLOP_PX = 12;
