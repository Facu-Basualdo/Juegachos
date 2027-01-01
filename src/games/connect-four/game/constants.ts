/** Mejor racha local del modo solo (victorias seguidas contra la IA). */
export const BEST_KEY = "connect-four:best";

export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75; // segundos por numero
export const MAX_DT = 0.1; // clamp del delta para evitar saltos al volver de pestana

/** Pausa antes de que la IA juegue, para que su jugada se perciba (ms). */
export const AI_THINK_MS = 460;

/** Cuanto queda visible el resultado de una partida solo antes de la siguiente (ms). */
export const SOLO_RESULT_MS = 1600;

/** Inactividad del jugador de turno antes de que el host mueva por el (sala). */
export const AFK_MOVE_MS = 25000;

/**
 * Lo mismo, pero cuando el jugador de turno esta **desconectado**: no va a mover
 * nunca, asi que no tiene sentido reservarle la ventana AFK completa por jugada.
 */
export const AFK_ABSENT_MOVE_MS = 5000;

/** Poll de respaldo del estado compartido (ademas del broadcast "sync"). */
export const MATCH_POLL_MS = 5000;

// ---------- Vista (solo dibujo: nada de esto toca reglas ni tiempos de juego) ----------

/**
 * Segundos desde la ultima jugada hasta que se abre la traba y caen las fichas. Es casi
 * todo `SOLO_RESULT_MS`: la linea ganadora se tiene que poder mirar.
 */
export const RELEASE_SOLO_S = 1.4;
/** Lo mismo en un duelo de sala, donde no hay otra partida esperando (s). */
export const RELEASE_ROOM_S = 2.6;

/**
 * En sala, al terminar un duelo se pasa enseguida a mirar otra mesa: el Hud retiene el
 * tablero terminado este rato para que se llegue a ver quien gano (ms).
 */
export const RESULT_HOLD_MS = 1500;

/** Gravedad de las fichas, en casillas por segundo al cuadrado. */
export const GRAVITY = 80;
/** Rebote contra la ficha de abajo y contra la mesa. */
export const BOUNCE = 0.3;
export const TABLE_BOUNCE = 0.42;
/** Por debajo de esta velocidad (casillas/s) la ficha queda quieta. */
export const REST_SPEED = 2.2;
/** Tope de un cuadro de animacion (s). */
export const VIEW_MAX_DT = 0.05;

/** Radio del agujero y de la ficha, en casillas (la ficha es mas grande: el panel la recorta). */
export const HOLE_R = 0.405;
export const DISC_R = 0.455;

/** Nombre de cada color, en el orden de los jugadores. */
export const COLOR_NAMES = ["ROJO", "AMARILLO"] as const;
