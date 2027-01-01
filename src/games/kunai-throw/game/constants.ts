export const BEST_KEY = "kunai-throw:best";

// Campo de juego en unidades del mundo. La pantalla completa se dibuja con la misma
// escala: lo que sobra a los costados es bosque.
export const VIEW_WIDTH = 480;
export const VIEW_HEIGHT = 760;

export const MAX_DT = 0.05; // tope para huecos largos (cambio de pestana)

// Tronco.
export const LOG_CENTER_X = VIEW_WIDTH / 2;
export const LOG_CENTER_Y = 250;
export const LOG_RADIUS = 108;

// Kunai: la punta es el origen y el cuerpo va hacia atras.
export const KUNAI_LENGTH = 120;
export const KUNAI_WIDTH = 16;
export const KUNAI_EMBED = 18; // cuanto se hunde en la madera

export const KUNAI_SPEED = 2200; // px/s en vuelo
export const KUNAI_READY_TIP_Y = VIEW_HEIGHT - 150; // punta del kunai listo

// El kunai llega siempre al punto de abajo del tronco (y crece hacia abajo).
export const IMPACT_ANGLE = Math.PI / 2;

// Separacion minima entre dos kunais clavados; mas cerca es choque y termina la partida.
export const COLLISION_ANGLE = 0.2;

// Kunais para completar el nivel 1 (uno mas por nivel).
export const KUNAIS_BASE = 6;

export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.7;

/** Tras el choque: cuanto se ve la escena antes del cartel, y cuanto se ignora el toque. */
export const GAME_OVER_DELAY = 0.55;
export const RESTART_LOCK = 1.0;

/** Transicion del clima y la luz entre niveles (segundos). */
export const MOOD_FADE = 1.5;
/** Entrada del tronco nuevo. Solo dibujo: se puede tirar desde el primer instante. */
export const LOG_ENTER = 0.3;

export const SOUND_VOLUME = 0.18;

export const INK = "#16222c";
export const PAPER = "#efe6cf";
export const LACQUER = "#b3262a";
export const GOLD = "#d9a441";
export const SERIF = "'Palatino Linotype', Palatino, 'Book Antiqua', 'Noto Serif', Georgia, serif";
