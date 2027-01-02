/** Paso fijo de la simulacion (s). Todo lo que decide la partida corre a este paso. */
export const STEP = 1 / 120;
/**
 * Velocidad del cuadrado, en casillas por segundo y POR EJE: en diagonal va mas rapido,
 * como en el original. Con 4 y 120 Hz cada paso son 1/30 de casilla, y tres pasos son
 * justo 0.1: por eso el verificador puede recorrer el nivel en una grilla exacta.
 */
export const SPEED = 4;
/** Medio lado del cuadrado del jugador (casillas). */
export const PLAYER_HALF = 0.3;
/** Radio de una bolita (casillas). */
export const BALL_R = 0.23;
/** Radio de una moneda. */
export const COIN_R = 0.24;
/**
 * Perdon: lo que la bolita se puede meter en el cuadrado sin matar. Chico a proposito:
 * nadie nota que lo perdonaron, pero nadie muere por un pixel que no se tocaba.
 */
export const FORGIVE = 0.03;

/** Lo que dura el estallido antes de reaparecer (s). */
export const DEATH_TIME = 0.45;
/** Festejo al llegar a la meta y cartel del nivel siguiente (s). */
export const CLEAR_TIME = 0.75;
export const INTRO_TIME = 1.35;

export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75;
/** Tope de tiempo que se simula por cuadro (s): una pestaña dormida no salta. */
export const MAX_DT = 0.1;

/** En sala: cuantos niveles se sortean, uno por cada tramo de dificultad. */
export const ROOM_LEVELS = 5;
export const PROGRESS_KEY = "mg:casi-imposible:progress";
