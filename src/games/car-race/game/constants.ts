/** Neon Drift: toda la afinacion del juego. Unidades: px de mundo, segundos, radianes. */

// ---------- Reloj de simulacion ----------

/** Paso fijo de la fisica: la carrera sale identica a 30 y a 165 fps. */
export const STEP_DT = 1 / 120;
/** Tope de tiempo a recuperar por cuadro (pestania frenada): lo que sobra no se
 *  simula, pero el cronometro (reloj de pared) lo cobra igual. */
export const MAX_CATCH_UP = 0.25;

// ---------- Motor y manejo ----------

export const ENGINE_ACCEL = 640;
export const BRAKE_DECEL = 1050;
export const MAX_SPEED = 470;
export const MAX_REVERSE = 150;
/** Rozamiento longitudinal (proporcional a la velocidad de avance). */
export const ROLL_DRAG = 0.7;
/** Por encima del tope (se corto el turbo) la velocidad vuelve sola a este ritmo. */
export const OVERSPEED_DECAY = 2.4;

/** Agarre lateral: tasa de decaimiento (1/s) de la velocidad transversal. */
export const GRIP_ON = 9.5;
/** A tope de velocidad el agarre baja esta fraccion. */
export const GRIP_SPEED_FALLOFF = 0.32;

/** Velocidad de giro maxima y velocidad a la que la direccion ya responde del todo. */
export const TURN_RATE = 3.0;
export const TURN_FULL_SPEED = 150;
/** Suavizado del volante (1/s): saca el tironeo digital sin agregar demora. */
export const STEER_EASE = 20;

// ---------- Derrape ----------

/** Velocidad minima para entrar en derrape y para sostenerlo. */
export const DRIFT_MIN_SPEED = 190;
export const DRIFT_KEEP_SPEED = 130;
/** Angulo de deriva (morro contra direccion de marcha) segun el volante: contra
 *  la curva casi se endereza, suelto es el radio comodo, a fondo cierra. */
export const DRIFT_SLIP_LOOSE = 0.06;
export const DRIFT_SLIP_NEUTRAL = 0.42;
export const DRIFT_SLIP_TIGHT = 0.78;
/** Que tan rapido la cola busca su angulo (1/s). */
export const DRIFT_SLIP_EASE = 7.5;
/** Cuanto dobla la trayectoria por radian de deriva. */
export const DRIFT_BITE = 5.6;
/** Motor y tope derrapando (en recta pierde contra ir derecho). */
export const DRIFT_ENGINE = 1;
export const DRIFT_TOP = 0.9;
/** Velocidad que se lleva la goma: crece con el angulo. */
export const DRIFT_SCRUB = 0.55;
/** Al soltar, las gomas muerden de nuevo conservando esta parte de la velocidad
 *  que el agarre se comeria, durante estos segundos. */
export const DRIFT_EXIT_KEEP = 0.9;
export const DRIFT_EXIT_TIME = 0.4;

/** La carga del mini turbo se mide en lo que DOBLO la trayectoria (radianes), no en
 *  segundos: culebrear en una recta no carga. */
export const DRIFT_LEVELS = [0.8, 1.4, 2.1] as const;
/** Mini turbo de cada nivel: tope extra, duracion y empuje. */
export const TURBO_BONUS = [70, 145, 215] as const;
export const TURBO_TIME = [0.6, 1.1, 1.7] as const;
export const TURBO_ACCEL = 900;

// ---------- Flechas de turbo del piso ----------

export const BOOST_ACCEL = 1200;
export const BOOST_MAX_BONUS = 220;
export const BOOST_DURATION = 1.3;

// ---------- Rebufo ----------

export const DRAFT_MIN_DIST = 40;
export const DRAFT_MAX_DIST = 300;
/** Medio ancho de la estela pegado al rival y cuanto se abre por px de distancia. */
export const DRAFT_HALF_WIDTH = 20;
export const DRAFT_SPREAD = 0.07;
export const DRAFT_MIN_SPEED = 230;
/** Tiempo para llenarlo y para perderlo. */
export const DRAFT_BUILD_TIME = 0.55;
export const DRAFT_FADE_TIME = 0.45;
export const DRAFT_TOP_BONUS = 52;
export const DRAFT_ACCEL = 190;

// ---------- Paredes y barreras ----------

/** Separacion del centro del auto al filo: de costado y lo que suma de punta. */
export const WALL_MARGIN = 13;
export const WALL_NOSE_MARGIN = 8;
export const WALL_RESTITUTION = 0.18;
/** Lo que se pierde del avance por cada px/s de golpe contra la pared. */
export const WALL_HIT_LOSS = 0.5;
/** Rozamiento extra mientras raspa (1/s). */
export const WALL_SCRAPE_DRAG = 2.2;
/** La pared endereza el morro hacia el sentido del asfalto (1/s): raspar cuesta
 *  velocidad pero nunca deja clavado. */
export const WALL_ALIGN = 10;
/** Golpe minimo (px/s hacia la pared) para contarlo como choque y no como roce. */
export const WALL_HIT_MIN = 70;

/** Barreras: restitucion del rebote. */
export const BARRIER_RESTITUTION = 0.4;
/** Radio de colision del auto contra las barreras (aprox. como circulo). */
export const CAR_RADIUS = 15;

/** Medidas del auto dibujado. */
export const CAR_LENGTH = 46;
export const CAR_WIDTH = 23;

// ---------- Fantasma ----------

/** Cada cuantos pasos de fisica se guarda una muestra (12 = 10 por segundo). */
export const GHOST_EVERY_STEPS = 12;

// ---------- Red ----------

/**
 * Cadencia de envio de la posicion propia por el broadcast de Supabase (el
 * fallback sin game server). El trafico del canal es
 * `jugadores x (1000 / NET_SEND_MS)` y la sala llena son 8: a 100ms son 80 msg/s,
 * debajo del tope de ~100/s por canal de Realtime. No bajarlo sin hacer esa
 * multiplicacion (ver el CLAUDE.md raiz, "Canales efimeros").
 */
export const NET_SEND_MS = 100;
/**
 * Cadencia cuando el enlace es el game server (`/carrace`). Ahi no existe el tope
 * por canal de Realtime — el server es propio y un relay de 8 jugadores a 16/s son
 * ~130 mensajes entrando y ~1000 saliendo, nada para socket.io — asi que se puede
 * emitir mas seguido y los autos rivales se ven bastante mas fluidos.
 */
export const NET_SEND_SERVER_MS = 60;
/** Un auto quieto (o ya terminado) repite su snapshot solo cada tanto. */
export const NET_IDLE_MS = 1000;
/** Un auto remoto sin updates por este tiempo se considera desconectado. */
export const REMOTE_STALE_MS = 6000;

// ---------- Datos guardados ----------

/** Temporada 2 (derrape con turbo): los tiempos de antes no son comparables, asi que
 *  las claves llevan el sufijo `:2`. */
export const bestKey = (trackId: string): string => `car-race:best:${trackId}:2`;
export const ghostKey = (trackId: string): string => `car-race:ghost:${trackId}:2`;
export const CAMERA_KEY = "car-race:camera";

/** Paleta de autos; cada jugador recibe un color estable por hash del nick. */
export const CAR_COLORS = [
  "#00f0ff",
  "#ff3f81",
  "#39ff14",
  "#ffd700",
  "#ff8a3d",
  "#a020f0",
  "#ff2a5f",
  "#5ce1a6",
];

/** Hash 32-bit deterministico (djb2) para seeds y colores por nick. */
export function hashStr(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  }
  return h >>> 0;
}

export function colorFor(player: string): string {
  return CAR_COLORS[hashStr(player) % CAR_COLORS.length];
}

/** PRNG determinista (mulberry32) a partir de una seed entera. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Angulo llevado a (-PI, PI]. */
export function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/** Formatea milisegundos de carrera como "1:02.34". */
export function formatRaceTime(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const cs = Math.floor((total % 1000) / 10);
  return `${m}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}
