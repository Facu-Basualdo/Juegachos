/**
 * Tuning de Camaleon. Lo que manda el server (duracion de cada fase, bolitas, puntos)
 * vive en `server/src/games/camaleon.ts` y llega en el estado: aca no se duplica.
 */

// ---- Arranque ----
export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75;
/** Los ultimos segundos del cartel de rol son la cuenta regresiva. */
export const COUNTDOWN_MS = COUNTDOWN_LABELS.length * COUNTDOWN_STEP * 1000;
/** Sin noticias del server en este tiempo, se avisa y se reporta 0 para no trabar la sala. */
export const SERVER_GRACE_MS = 15_000;
export const MAX_DT = 0.05;

// ---- Jugadores ----
/** Un color por asiento: el mismo que en el resto de los juegos de sala. */
export const SEAT_COLORS = ["#e2433b", "#3f7fe0", "#46b04a", "#f2c230", "#9b59d0", "#f08a2c", "#36c2c9", "#ef6fae"];
export const seatColor = (seat: number): string => SEAT_COLORS[((seat % 8) + 8) % 8];

/** Los que se esconden miden esto contra el que busca: un metro escaso contra 1.70. */
export const HIDER_SCALE = 0.6;

// ---- Movimiento (controlador cinematico de paso fijo, como La Feria) ----
export const PHYSICS_STEP = 1 / 120;
export const GRAVITY = 17;
/** 0.95 m de salto: alcanza para subirse a una mesa o una cama, no a un ropero. */
export const JUMP_VELOCITY = 5.7;
export const TERMINAL_VELOCITY = 14;
export const COYOTE_TIME = 0.1;
export const JUMP_BUFFER = 0.12;
export const STEP_UP = 0.3;
export const HIDER_SPEED = 3.1;
/** Con una pose puesta se corre de a poquito, para acomodarse. */
export const SHUFFLE_SPEED = 0.7;
export const SEEKER_SPEED = 3.3;
/** Giro en el lugar (Q / E o los botones), rad/s. */
export const TURN_SPEED = 1.9;
export const EYE_HEIGHT = 1.5;

// ---- Camaras ----
// Las distancias de la orbita son para un cuerpo entero: `CameraRig.unit` las lleva al que se mira.
export const FOV = 62;
/** En vertical la pantalla es angosta: el FOV vertical se abre para no mirar por un tubo. */
export const FOV_PORTRAIT = 74;
export const ORBIT_MIN = 0.75;
export const ORBIT_MAX = 3.6;
export const ORBIT_START = 2.3;
export const ORBIT_PITCH = 0.3;
export const PITCH_LIMIT = 1.45;
export const ZOOM_FOV = 32;

// ---- Pintura ----
/** Perdon (px) para acertarle con el dedo a una parte del cuerpo. */
export const ZONE_FORGIVE_PX = 8;
/** Radio de cada pincel, en metros sobre un cuerpo entero (al chico se le achica con el). */
export const BRUSHES = [0.022, 0.05, 0.11];
export const UNDO_STEPS = 14;
export const RECENT_COLORS = 6;
/** Mantener apretada la escena este tiempo abre la lupa del gotero. */
export const LOUPE_HOLD_MS = 230;
/** Movimiento (px) a partir del cual un toque pasa a ser arrastre. */
export const DRAG_SLOP = 7;
/** Envio de la pintura en vivo a los otros escondidos. */
export const PAINT_SEND_MS = 1600;
/** El blanco con el que arranca cada maniqui. */
export const PRIMER = "#f6f3ec";

// ---- Busqueda ----
export const SHOT_COOLDOWN_MS = 380;
/** En el celu el dedo tapa lo que se apunta: se perdonan estos px alrededor del toque. */
export const TAP_FORGIVE_PX = 11;
export const TAP_MAX_MS = 260;
/** Tiempo de vuelo de la bolita (solo se ve: el tiro ya esta resuelto). */
export const BALL_SPEED = 26;
export const WHISTLE_COOLDOWN_MS = 6000;

// ---- Red ----
export const POS_SEND_MS = 66;
/** Quieto se reafirma la posicion una vez por segundo. */
export const POS_IDLE_MS = 1000;
export const REMOTE_EASE = 14;
