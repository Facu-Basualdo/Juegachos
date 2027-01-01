/** Valores ajustables de Torre Infinita. Tocar primero aca, despues la logica. */

// --- Mundo (unidades logicas; x = 0 es el centro de la base, la altura crece para arriba) ---
/** Ancho logico que siempre entra en pantalla (lo que recorre un bloque). */
export const FIELD_WIDTH = 480;
/** Alto logico minimo visible. */
export const FIELD_HEIGHT = 720;
/** Alto de cada bloque. */
export const BLOCK_HEIGHT = 40;
/** Ancho de la base y tope absoluto de cualquier bloque. */
export const BASE_WIDTH = 240;

// --- Encastre ---
/** Desvio (unidades) hasta el cual el encastre cuenta como perfecto. */
export const PERFECT_EPS = 6;
/** Solapamiento minimo para que el bloque se quede: menos que esto es un pelo de papel. */
export const MIN_OVERLAP = 3;
/** Desde que racha de perfectos el bloque recupera ancho. */
export const STREAK_TO_GROW = 3;
/** Ancho que recupera cada perfecto con racha: arranca en GROW_MAX y se agota con la altura. */
export const GROW_MAX = 16;
export const GROW_MIN = 4;
/** Pisos en los que la recuperacion baja de GROW_MAX a GROW_MIN. */
export const GROW_FADE_FLOORS = 90;

// --- Puntaje ---
export const POINTS_FLOOR = 1;
export const POINTS_PERFECT = 1;

// --- Velocidad del cruce (unidades/s) ---
export const SPEED_START = 190;
/** Cuanto se suma, de forma saturada, a lo largo de SPEED_FLOORS. */
export const SPEED_GAIN = 250;
export const SPEED_FLOORS = 42;
/** Suba lineal de fondo: garantiza que ninguna racha sea eterna. */
export const SPEED_CREEP = 1.5;
/** Cada franja arranca con un respiro y se va apurando: multiplicador de punta a punta. */
export const BREATH_LOW = 0.86;
export const BREATH_HIGH = 1.06;
/** Pisos que tarda en irse el respiro. */
export const BREATH_FLOORS = 9;

// --- Recorrido ---
/** Media amplitud del recorrido para un bloque de ancho completo. */
export const TRAVEL_BASE = 156;
/** Lo que se agranda la amplitud por cada unidad de ancho perdida. */
export const TRAVEL_PER_LOST = 0.3;
/** Entrada: aparece este tramo mas afuera y llega a la punta en ENTER_TIME. */
export const ENTER_EXTRA = 70;
export const ENTER_TIME = 0.2;

// --- Movimientos especiales ---
/** Piso en el que se estrena cada uno (ver motion.ts). */
export const PAUSE_FROM = 10;
export const SWING_FROM = 20;
export const DART_FROM = 35;
/** Cuanto se queda quieto en la punta el bloque con broches. */
export const PAUSE_HOLD = 0.5;

// --- Camara ---
/** Donde queda la fila activa, en fraccion del alto visible desde arriba. */
export const CAMERA_ROW = 0.47;
export const CAMERA_FOLLOW = 6;
/** Aire entre el piso de la calle y el borde de abajo. */
export const GROUND_MARGIN = 118;

// --- Bucle ---
/** Tope de dt: cubre de sobra 30 fps (33 ms) y evita el salto al volver de otra pestana. */
export const MAX_DT = 0.1;
/** Cuenta regresiva: una etiqueta cada COUNTDOWN_STEP segundos. */
export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75;
/** Despues de perder, cuanto se ignora la entrada para no reiniciar sin querer. */
export const RESTART_GUARD = 0.9;
