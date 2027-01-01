export const DEFAULT_GRID_SIZE = 4;
export const GRID_SIZES = [3, 4, 5];
export const BEST_KEY_PREFIX = "sliding_puzzle_best_";
export const COUNTDOWN_LABELS = ["3", "2", "1", "YA!"];
export const COUNTDOWN_STEP = 0.8; // seconds per label
export const MAX_DT = 0.1; // clamp delta time to avoid large jumps

/** Duración del deslizamiento de una ficha. Solo visual: la grilla ya cambió. */
export const SLIDE_MS = 210;
/** Momento del golpe de cerámica dentro del deslizamiento. */
export const CLACK_MS = 120;
/** Cuánto se ve el panel terminado antes de que aparezcan los resultados. */
export const REVEAL_MS = 1150;
/** Tras ganar, los toques se ignoran un instante: el clic de más reiniciaba sin querer. */
export const RETRY_TAP_GUARD_MS = 500;

/** Aguadas del mismo cobalto, más el esmalte y el ocre (ver DESIGN.md). */
export const INK = "#10246b";
export const COBALT = "#2450b0";
export const MID = "#6b93dc";
export const WASH = "#c3d5f3";
export const GLAZE = "#f9f7f0";
export const OCHRE = "#d9961c";
