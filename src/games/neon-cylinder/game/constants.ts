/** Medidas del tunel (unidades de mundo). El eje del tunel es Z; lo que viene esta en -Z. */
export const TUNNEL_RADIUS = 6;
/** Radio de la orbita de la esfera: apoyada en la pared. */
export const ORBIT_RADIUS = 5.42;
export const BALL_RADIUS = 0.55;
/** Radio del ojo hueco del disco. Por ahi se ven los discos de atras y pasa quien salta justo. */
export const HUB_RADIUS = 2.6;

/** Giro de la esfera (rad/s). Es el control de siempre: no tocar sin volver a simular. */
export const TURN_SPEED = Math.PI * 1.15;
/** Duracion del salto al lado opuesto. */
export const JUMP_TIME = 0.18;
/** Un salto pedido durante otro salto se guarda este tiempo. */
export const JUMP_BUFFER = 0.14;
/**
 * Parte del salto en la que todavia vale la abertura de salida (y, simetrica, desde
 * donde ya vale la de llegada). Mas de 0.5 = se pisan, a favor del jugador.
 */
export const JUMP_GRACE = 0.62;

/** Media esfera en angulo para el choque: mas chica que la que se ve (0.1), a favor del jugador. */
export const HIT_HALF_ANGLE = 0.06;
/** Radio util del ojo para pasar saltando. */
export const EYE_RADIUS = 2.6;

/** Angulo de captura de un nucleo. */
export const ORB_CATCH_ANGLE = 0.24;

export const POINTS_GATE = 1;
export const POINTS_ORB = 5;
export const POINTS_EYE = 2;

/** Paso maximo de la simulacion: a 30 fps se hacen 4 pasos por cuadro. */
export const MAX_STEP = 1 / 120;

/** Hasta donde se ve (y se dibuja) hacia adelante. */
export const VIEW_AHEAD = 150;
/** Lo que se conserva del recorrido una vez pasado (hasta detras de la camara). */
export const KEEP_BEHIND = 18;
/** Los discos desaparecen apenas pasan: a mitad de camino a la camara taparian la esfera. */
export const VIEW_BEHIND = 7;

/** Lo que se demora la pantalla de fin, para ver contra que se choco. */
export const DEATH_TIME = 0.75;

export const BEST_SCORE_KEY = "neon-cylinder-best:2";
