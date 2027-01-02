/**
 * Constantes de la SIMULACION. Todo lo que decide el resultado de una partida
 * vive en `sim/` y es aritmetica de ENTEROS: posiciones en "subpixeles" (1/256
 * de px), tiempo en numeros de paso. Nada de reloj real, azar del navegador ni
 * trigonometria: con la misma semilla y los mismos pasos de inversion, el
 * recorrido y los metros salen identicos en cualquier navegador o equipo.
 */

/** Pasos de simulacion por segundo. */
export const STEPS_PER_SEC = 120;
/** Subpixeles por pixel logico. */
export const SUB = 256;

// --- Carrera (subpixeles por paso) ---
/** 270 px/s al largar. */
export const V0 = 576;
/** 460 px/s de tope. */
export const V_MAX = 981;
/** La velocidad crece `n * V_RAMP / 1024`: llega al tope a los ~70 s. */
export const V_RAMP = 49;

// --- Gravedad ---
/** 4800 px/s^2: cruzar el pasillo entero lleva ~41 pasos (0.34 s). */
export const GRAVITY = 85;
/** 1200 px/s de velocidad terminal. */
export const FALL_MAX = 2560;

// --- El gato (px). La caja que choca es mas chica que el dibujo. ---
export const CAT_H = 36;
export const CAT_HALF_W = 15;

// --- El mundo (px, y = 0 es el medio del pasillo; positivo es abajo) ---
export const FLOOR_Y = 150;
export const CEIL_Y = -150;
/** Hasta donde llegan los edificios (fuera de cuadro en cualquier pantalla). */
export const DEEP = 2000;
/** Pasado esto, el gato se cayo al vacio. */
export const VOID_Y = 340;

// --- Perdones (que se sienta justo) ---
/** 12 pasos = 100 ms: apretar antes de aterrizar, o apenas despues del borde. */
export const BUFFER_STEPS = 12;
export const COYOTE_STEPS = 12;
/** Rozar el canto de una terraza por menos de esto te sube en vez de matarte. */
export const LIP = 10;
/** Rozar algo con la cabeza por menos de esto no cuenta. */
export const HEAD_FORGIVE = 7;

export const PX_PER_M = 30;

/** Alto de los pinches (dibujo) y lo que perdona su caja que mata. */
export const SPIKE_H = 24;
export const SPIKE_FORGIVE_X = 6;
export const SPIKE_FORGIVE_Y = 7;
