/** Todo lo tuneable de Flappy Bird. Tocar aca antes que la logica. */

// --- Mundo (unidades propias, no pixeles) ---
/** Alto de la franja que siempre entra en pantalla (cielo volable + suelo). */
export const VIEW_HEIGHT = 720;
/** Altura del suelo: tocarlo termina la partida. */
export const FLOOR_Y = 624;
/** Ancho minimo visible; en un celular parado la escala sale de aca. */
export const MIN_VIEW_WIDTH = 500;
/** Lugar del pajaro en la pantalla angosta (fraccion del ancho). */
export const BIRD_SCREEN_X = 0.23;
/**
 * Cuanto se ve por delante del pajaro como mucho: en una pantalla ancha el pajaro
 * se corre hacia el centro en vez de ver cada vez mas lejos.
 */
export const MAX_AHEAD = 760;
/** De lo que sobra de alto en un celular, que parte va al cielo (el resto, al suelo). */
export const EXTRA_SKY = 0.42;
export const MAX_PIXEL_RATIO = 2;

// --- Pajaro (el tacto de siempre: no tocar) ---
export const GRAVITY = 1900;
export const FLAP_VELOCITY = -560;
/** Radio dibujado. */
export const BIRD_RADIUS = 17;
/** Radio que choca: un poco menor, el error de ojo siempre a favor del jugador. */
export const HIT_RADIUS = 15;
export const START_Y = VIEW_HEIGHT * 0.45;
export const MAX_FALL_TILT_SPEED = 700;
export const TILT_UP = -0.5;
export const TILT_DOWN = 1.35;

// --- Columnas ---
/** Ancho de la tapa (lo mas ancho de la columna) y del cuerpo. */
export const COLUMN_WIDTH = 76;
export const COLUMN_BODY = 66;
export const CAP_HEIGHT = 22;
/** Aire minimo entre el borde de un hueco y el techo o el suelo. */
export const COLUMN_MARGIN = 62;
export const FIRST_COLUMN = 560;

// --- Curva (n = columnas pasadas; todas tienen techo) ---
/** Columnas que tarda en recorrer el 63% de la curva. */
export const RAMP_COLUMNS = 32;
export const SPEED_START = 190;
export const SPEED_MAX = 240;
export const GAP_START = 226;
export const GAP_MIN = 164;
export const SPACING_START = 272;
export const SPACING_MAX = 308;

// --- Frutas ---
export const FRUIT_RADIUS = 15;
/** Distancia a la que se come (generosa: bird + fruta + un poco). */
export const FRUIT_REACH = 34;
export const FRUIT_CHANCE = 0.45;
export const FRUIT_POINTS = 1;

// --- Viaje ---
/** Columnas por paisaje. */
export const STAGE_COLUMNS = 12;
/** Lo que tarda la pincelada que trae el paisaje nuevo (s). */
export const WIPE_SECONDS = 1.7;

// --- Medallas (puntaje minimo) ---
export const MEDALS = [
  { id: "bronce", label: "Bronce", min: 10 },
  { id: "plata", label: "Plata", min: 25 },
  { id: "oro", label: "Oro", min: 50 },
  { id: "celeste", label: "Gran viajero", min: 100 },
] as const;

// --- Tiempo ---
/** Paso fijo de la simulacion: la partida es identica a 30 y a 165 Hz. */
export const STEP = 1 / 120;
/** Tope de tiempo real por cuadro: un tiron no se paga con un salto. */
export const MAX_FRAME = 0.1;

// --- Choque ---
/** Pausa seca al chocar (s). */
export const HIT_STOP = 0.11;
/** Del choque a la pantalla final (ms). */
export const GAME_OVER_DELAY_MS = 1000;
/** Espera antes de poder reintentar, para no tragarse la pantalla (ms). */
export const RETRY_LOCK_MS = 450;
