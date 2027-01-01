// --- Campo de vuelo. Se guarda por eje LARGO y CORTO, no por x / y: en pantalla
// parada el largo es el vertical (ver layout.ts). Es la misma prueba girada. ---
export const FIELD_HALF_LONG = 9;
export const FIELD_HALF_SHORT = 6;

// --- La nave. ---
export const PLAYER_HALF_WIDTH = 0.5;
export const PLAYER_HALF_HEIGHT = 0.4;
export const PLAYER_MOVE_SPEED = 15; // unidades/s, por eje
export const PLAYER_Z = 0;
/** Respuesta de la velocidad (1/s): a 12 tarda ~0.08 s en arrancar y ~0.17 s en invertir. */
export const PLAYER_SMOOTHING = 12;

// --- Camara fija sobre el eje del corredor. ---
export const CAMERA_FOV = 75;
export const CAMERA_Z = 14; // minimo; en pantalla parada se aleja (layout.ts)
/** Aire entre el borde del campo y el de la pantalla, en unidades. */
export const CAMERA_FIELD_MARGIN = 0.9;

// --- Fondo. ---
export const BACKGROUND_COLOR = 0x03040c;
export const FOG_NEAR = 44; // distancia a la camara, con la camara en CAMERA_Z
export const FOG_FAR = 250;
export const STAR_COUNT = 900;
export const CORRIDOR_COLOR = 0x2f6f9e;

// --- Curva de dificultad (Pace.ts): todo sale del TIEMPO de la corrida. ---
/** Constante de la intensidad: 0 al largar, 0.70 al minuto, 0.91 a los dos. */
export const INTENSITY_TAU = 50;
export const SPEED_START = 26; // unidades/s
export const SPEED_LIMIT = 86; // asintota
/** Segundos entre un campo y el siguiente: lo que manda. La separacion sale de aca. */
export const INTERVAL_START = 1.25;
export const INTERVAL_LIMIT = 0.53;
/** Margen libre del centro de la nave dentro del carril, por lado. */
export const FREE_LONG_START = 2.75;
export const FREE_LONG_LIMIT = 1.15;
export const FREE_SHORT_START = 2.05;
export const FREE_SHORT_LIMIT = 0.95;
/** Parte del salto posible que se le pide a la nave de un carril al otro. */
export const PRESSURE_START = 0.34;
export const PRESSURE_LIMIT = 0.92;

// --- Recorrido (Course.ts). ---
export const FIRST_GATE_TIME = 2.8;
/** Tiempo que se le regala a la persona en cada tramo, ademas de la inercia. */
export const HUMAN_MARGIN = 0.14;
/** Aire entre el carril y el borde del corredor. */
export const LANE_EDGE_PADDING = 0.3;

// --- Celdas de energia: el incentivo para arriesgar. ---
/** Campos de descanso minimos entre una celda y otra, y chance de ahi en mas. */
export const CELL_MIN_GAP = 2;
export const CELL_CHANCE = 0.55;
/** Donde va, del centro (0) al borde del margen libre (1). */
export const CELL_OFFSET = 0.72;
/** La agarra el casco o el ala: distancia al centro de la nave, por eje. */
export const CELL_REACH = 0.7;
export const CELL_BONUS = 3;

export const COLLISION_TOLERANCE = 0.08; // perdon, en unidades

// --- Campos en pantalla. ---
/** Aparecen a esta distancia de la nave, ya adentro de la niebla: nada salta de golpe. */
export const SPAWN_AHEAD = 232;
/** Se van apenas pasan a la nave: un objeto pegado a la camara revienta el bloom. */
export const DESPAWN_BEHIND = 6;
export const MAX_FIELDS = 16;

// --- Objetos: son el decorado de la pared, no lo que choca. Pocos a proposito. ---
export const DEBRIS_CELL = 4.5;
export const DEBRIS_KEEP_CHANCE = 0.9;
export const DEBRIS_OBJ_MIN_RADIUS = 0.85;
export const DEBRIS_OBJ_MAX_RADIUS = 1.35;

// --- Paleta. ---
export const LANE_COLOR = 0xffa62b; // marco ambar: el unico lugar por donde se pasa
export const CELL_COLOR = 0x4dffa6; // verde: lo unico que se agarra
export const BARRIER_COLOR = 0xff4a2a; // rayado de la pared y marco que mato
export const ROCK_COLOR = 0x6b6f7a;
export const ICE_COLOR = 0x8fd6ff;
export const DEBRIS_COLOR = 0x9aa0ab;

// ":2" = temporada 2: la curva es otra y las marcas viejas no se comparan.
export const BEST_SCORE_KEY = "vector-rush-best:2";
