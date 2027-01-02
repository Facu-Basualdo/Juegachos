// COPIA de src/games/hornero/game/constants.ts (server/scripts/sync-hornero.sh). No editar aca.
export const GAME_ID = "hornero";
export const BEST_KEY = "hornero:best";
export const REACHED_KEY = "hornero:reached";
export const MUTE_KEY = "hornero:mute";

export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75;

/** La simulacion corre a paso fijo; el dibujo interpola entre los dos ultimos pasos. */
export const STEP = 1 / 120;
/** Tope de tiempo real por cuadro: una pestaña que se durmio no simula de golpe. */
export const MAX_FRAME = 0.1;

export const COLS = 15;
export const ROWS = 13;

// ---------- El hornero ----------
export const BIRD_SPEED = 5.6;
export const BIRD_SPEED_MATE = 7.6;
/** Quieto, apretar otra direccion primero gira; si se sostiene este rato, camina. */
export const TURN_HOLD = 0.065;
/** Un toque de direccion o de barro hecho en el aire se guarda este rato. */
export const TAP_BUFFER = 0.16;
export const ACT_BUFFER = 0.22;
/** Pausa del picotazo, y cadencia con la que la hilera avanza una celda. */
export const PECK_TIME = 0.13;
export const WORK_STEP = 0.028;
export const LIVES = 3;
export const MAX_LIVES = 5;
export const EXTRA_LIFE_EVERY = 12000;
export const DEAD_TIME = 1.25;
export const SAFE_TIME = 2.6;

// ---------- El barro ----------
/** Segundos al sol hasta quedar cocido. */
export const BAKE_TIME = 6;
/** Lo que tarda la comadreja en atravesar un bloque fresco y uno cocido. */
export const DIG_FRESH = 0.45;
export const DIG_BAKED = 1.5;
/** Don Overo no cava: embiste. Tarda mas que la comadreja, pero no para nunca. */
export const RAM_FRESH = 0.8;
export const RAM_BAKED = 2;
/** Ventaja que da antes de salir a perseguir. */
export const OVERO_DELAY = 4;
/** Cada cuanto vuelve a elegir presa (la mas cercana). */
export const HUNT_TIME = 6;

// ---------- Bichos ----------
export const FOE_HOLD = 1.3;
export const HIT_DIST = 0.62;
/** Encerrado del todo este rato, el bicho queda horneado. */
export const TRAP_TIME = 2;
export const TRAP_POINTS = 250;
export const RESPAWN_TIME = 14;
export const CAT_WIND = 0.5;
export const CAT_DASH = 7.4;
export const CAT_DIZZY = 1.3;

// ---------- Nivel ----------
export const LEVEL_TIME = 100;
/** Lo que se le devuelve al reloj cuando te agarran de noche. */
export const NIGHT_RESPITE = 20;
export const TIME_POINTS = 10;
export const COMBO_WINDOW = 1.5;
export const POWER_FIRST = 16;
export const POWER_EVERY = 26;
export const POWER_LIFE = 13;
export const MATE_TIME = 7;
export const SIESTA_TIME = 5;

/** Mapa compartido: envios de posicion por segundo y atraso con que se dibuja al resto. */
export const NET_SEND = 0.05;
export const NET_DELAY = 0.11;

/** Sala sin game server: foto del patio propio, 4 por segundo por jugador (32/s con 8). */
export const LIVE_SEND = 0.25;
export const LIVE_KEEPALIVE = 2;
