export const GAME_ID = "la-pared";
export const BEST_KEY = "la-pared:best";

export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75;

/** Paso fijo de la simulacion. */
export const STEP_DT = 1 / 120;

/** Tope de paredes de una partida (en sala nadie espera para siempre). */
export const MAX_WALLS = 40;

/** Lo que tarda la primera pared en llegar, cuanto se acorta cada una y su piso, en s. */
export const TIME_FIRST = 4.5;
export const TIME_DECAY = 0.9;
export const TIME_MIN = 0.85;
/** Pasado ese piso sigue achicandose de a poco: si no, el que aguanta el ritmo llega siempre al final. */
export const TIME_CREEP = 0.013;
export const TIME_FLOOR = 0.58;
/** Segundos extra por cada tecla que pide la silueta: una pose dificil no es injusta. */
export const TIME_PER_KEY = 0.08;
/** Festejo entre una pared y la siguiente, en s (tambien se achica). */
export const REST_FIRST = 1.15;
export const REST_MIN = 0.5;

/** Que tan seguido hay truco, y desde que pared aparece cada uno. */
export const TWIST_CHANCE = 0.46;
export const TWIST_CHANCE_LATE = 0.62;
export const TWIST_DARK = 4;
export const TWIST_LATE = 7;
export const TWIST_SWAP = 11;
/** En que parte del recorrido se destapa (tapada) o cambia (cambiazo). */
export const LATE_AT = 0.36;
export const SWAP_AT = 0.4;

// ---------- Mundo (unidades: el concursante mide ~2.2) ----------
/** De donde sale la pared, donde se juzga y donde se hunde. */
export const WALL_START = -27;
export const WALL_SINK = 1.15;
export const LANE = 2.15;
export const WALL_H = 3.25;
