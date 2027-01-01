/** Clave nueva con la temporada 2: las marcas viejas eran de otra dificultad. */
export const BEST_KEY = "asteroids:best:2";

export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.75; // segundos por paso

// ---------------------------------------------------------------------------
// Campo logico. El AREA es constante y la forma sigue a la pantalla: un monitor
// ancho y un celu parado juegan con el mismo lugar por roca y las mismas
// velocidades, solo cambia la escala con la que se dibuja.
// ---------------------------------------------------------------------------
export const FIELD_AREA = 660_000;
/** Proporcion maxima entre lados, para que una ventana finita no sea un pasillo. */
export const FIELD_MAX_ASPECT = 2.4;

// Nave (unidades del campo y segundos)
export const SHIP_SIZE = 18;
/** Radio de golpe: menor que el dibujo, los roces de punta de ala perdonan. */
export const SHIP_HIT_RADIUS = 11.5;
export const SHIP_SHIELD_RADIUS = 29;
export const SHIP_ROTATION_SPEED = 5;
export const SHIP_THRUST = 400;
/** Rozamiento exponencial (equivale al 0.985 por cuadro de la version vieja). */
export const SHIP_DRAG = 0.907;
export const SHIP_MASS = 420;
export const START_LIVES = 3;
export const RESPAWN_DELAY = 1.5;
export const RESPAWN_INVULNERABLE = 2.4;
/** Cuanto se puede estirar la proteccion si justo al vencer hay algo encima. */
export const INVULNERABLE_GRACE = 1.2;
/** Aire minimo alrededor de la nave para reaparecer. */
export const RESPAWN_CLEARANCE = 130;

// Disparo propio
export const SHOT_SPEED = 720;
export const SHOT_LIFE = 0.85;
export const SHOT_COOLDOWN = 0.19;
export const SHOT_RADIUS = 3;
export const MAX_SHOTS = 24;
export const TRIPLE_SPREAD = 0.19;
export const RAY_COOLDOWN = 0.36;
export const RAY_LENGTH = 640;
export const RAY_HALF_WIDTH = 7;

// Rocas: indice = tamanio (1 chica, 2 mediana, 3 grande, 4 coloso)
export const ROCK_RADII = [0, 13, 25, 45, 82];
export const ROCK_SPEED_MIN = [0, 90, 65, 42, 26];
export const ROCK_SPEED_MAX = [0, 165, 120, 82, 38];
/** Tope despues de choques y estallidos, para que nada se vuelva ilegible. */
export const ROCK_SPEED_CAP = [0, 300, 235, 170, 80];
export const ROCK_SCORES = [0, 100, 50, 20, 250];
export const ROCK_HP = [0, 1, 1, 1, 6];
export const ROCK_RESTITUTION = 0.92;
/** Separacion que toman los pedazos al partirse. */
export const SPLIT_KICK = [0, 78, 62, 48, 0];

/** Cuanto tarda el haz en trazar algo nuevo. Hasta que cierra, no lastima. */
export const TRACE_TIME = 1.15;
/** Distancia minima a la nave de cualquier cosa que empieza a trazarse. */
export const SPAWN_MIN_DIST = 235;

// Enemigos
export const SAUCER_RADIUS = 20;
export const SAUCER_SCORE = 200;
export const SAUCER_SPEED = 95;
export const SAUCER_FIRE_EVERY = 2.3;
export const SAUCER_AIM_TIME = 0.6;
export const SAUCER_ERROR = 0.34; // radianes de punteria floja
export const ENEMY_SHOT_SPEED = 235;
export const ENEMY_SHOT_LIFE = 3.2;
export const ENEMY_SHOT_RADIUS = 6;

export const HUNTER_RADIUS = 18;
export const HUNTER_SCORE = 300;
export const HUNTER_HP = 2;
export const HUNTER_STALK_SPEED = 130;
export const HUNTER_LOCK_RANGE = 320;
export const HUNTER_LOCK_TIME = 0.85;
/** En el ultimo tramo del aviso ya no corrige: ahi se esquiva. */
export const HUNTER_LOCK_FREEZE = 0.32;
export const HUNTER_DASH_SPEED = 560;
export const HUNTER_DASH_TIME = 0.68;
export const HUNTER_RECOVER_TIME = 1.5;
/** Los cazadores de "te demoraste" casi no pagan: no se puede vivir de ellos. */
export const REINFORCEMENT_SCORE = 50;

export const MINE_RADIUS = 14;
export const MINE_SCORE = 100;
export const MINE_TRIGGER_RADIUS = 112;
export const MINE_BLAST_RADIUS = 108;
export const MINE_FUSE = 0.95;

// Mejoras
export const POWER_KINDS = ["triple", "ray", "shield", "slow", "bomb"] as const;
export type PowerKind = (typeof POWER_KINDS)[number];
/** Duracion en segundos; la bomba es instantanea. */
export const POWER_TIME: Record<PowerKind, number> = { triple: 9, ray: 7, shield: 14, slow: 6, bomb: 0 };
export const POWER_LABEL: Record<PowerKind, string> = {
  triple: "TRIPLE",
  ray: "RAYO",
  shield: "ESCUDO",
  slow: "CÁMARA LENTA",
  bomb: "BOMBA",
};
export const CAPSULE_RADIUS = 15;
export const CAPSULE_LIFE = 10;
export const CAPSULE_PULL_RADIUS = 115;
export const MAX_CAPSULES = 2;
/** Chance de soltar por tamanio de roca, mas lo que suma cada roca sin premio. */
export const DROP_CHANCE = [0, 0.03, 0.05, 0.05, 1];
export const DROP_PITY = 0.0065;
/** Aire entre una capsula y la siguiente: jugar bien no puede ser vivir mejorado. */
export const DROP_GAP = 11;
export const SLOW_FACTOR = 0.4;
export const BOMB_RADIUS = 330;
export const BOMB_TIME = 0.5;

// Oleadas
export const WAVE_BREAK = 1.7;
export const WAVE_SPEED_STEP = 0.08;
export const WAVE_SPEED_MAX = 2.3;
/** Si la oleada se estira, llega un cazador a apurar. */
export const WAVE_PATIENCE = 42;
export const WAVE_PATIENCE_REPEAT = 17;

export const SOUND_VOLUME = 0.5;
