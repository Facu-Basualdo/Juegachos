/** Mejor racha local del modo solo (victorias seguidas contra la IA). */
export const BEST_KEY = "tic-tac-toe:best";

export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75; // segundos por numero
export const MAX_DT = 0.1; // clamp del delta para evitar saltos al volver de pestana

/** Pausa antes de que la IA juegue, para que su jugada se perciba (ms). */
export const AI_THINK_MS = 480;

/** Cuanto queda visible el resultado de una partida solo antes de la siguiente (ms). */
export const SOLO_RESULT_MS = 1500;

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

/** Las tres tizas: blanca para lo de todos, y una por jugador (X, O). */
export const WHITE = "#f4f1e4";
export const CHALKS = ["#ffdf80", "#ffa0b4"] as const;

/** Segundos desde la ultima jugada hasta que el borrador limpia el pizarron. */
export const SWEEP_SOLO_S = 1.25;
/** Lo mismo en un duelo de sala, donde no hay otra partida esperando (s). */
export const SWEEP_ROOM_S = 2.6;
/**
 * En sala, al terminar un duelo se pasa enseguida a mirar otra mesa: el Hud retiene el
 * tablero terminado este rato para que se llegue a ver quien gano (ms).
 */
export const RESULT_HOLD_MS = 1500;

/** Duraciones de los trazos (s). */
export const WRITE_S = 0.26;
export const GRID_S = 0.42;
export const STRIKE_DELAY_S = 0.28;
export const STRIKE_S = 0.15;
/** Medio borrado (la que esta por irse), borrado del todo, y pasada por todo el pizarron. */
export const HALF_WIPE_S = 0.12;
export const FULL_WIPE_S = 0.16;
export const SWEEP_S = 0.45;
/** Tope de un cuadro de animacion (s). */
export const VIEW_MAX_DT = 0.05;
