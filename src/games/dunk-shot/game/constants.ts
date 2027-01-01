export const BEST_KEY = "dunk-shot:best";

// Campo de juego en unidades del mundo (y crece hacia abajo). La pantalla completa se
// dibuja con la misma escala: lo que sobra a los costados y arriba es escenario.
export const VIEW_WIDTH = 480;
export const VIEW_HEIGHT = 760;
/** Ancho minimo de medianera que se ve a cada lado, aun en un celular. */
export const WALL_VISIBLE = 14;

export const MAX_DT = 0.05; // tope para huecos largos (cambio de pestana)

// Fisica. Nada de esto se toca: define la dificultad.
export const PHYSICS_STEP = 1 / 120; // paso fijo
export const GRAVITY = 2400; // px/s^2
export const BALL_RADIUS = 21;
export const WALL_RESTITUTION = 0.72; // energia que conserva contra la pared
export const RIM_RESTITUTION = 0.5; // energia que conserva contra el aro

// Aro: abertura de 2 * RIM_RADIUS centrada en (x, y); solo las dos puntas son solidas.
export const RIM_RADIUS = 46;
export const RIM_END_RADIUS = 7;
export const NET_DEPTH = 50; // alto de la red (dibujo)

// Gomera: velocidad = vector del arrastre * LAUNCH_POWER.
export const LAUNCH_POWER = 9;
export const MAX_LAUNCH_SPEED = 1650;
export const MIN_DRAG = 26; // arrastres mas cortos se cancelan

// Donde aparece el aro siguiente respecto del actual.
export const HOOP_MIN_RISE = 90;
export const HOOP_MAX_RISE = 230;
export const HOOP_MARGIN_X = 80;

// Aros moviles: desde esta cantidad de canastas, con rampa.
export const HOOP_MOVE_START = 4;
export const HOOP_MOVE_RAMP = 8;
export const HOOP_MOVE_AMP_MIN = 36;
export const HOOP_MOVE_AMP_MAX = 85;
export const HOOP_MOVE_SPEED_MIN = 1.4; // rad/s
export const HOOP_MOVE_SPEED_MAX = 3.0;

// La camara deja el aro actual a esta altura de la vista.
export const CAMERA_HOOP_VIEW_Y = 560;
export const CAMERA_EASE = 6; // por segundo
/** La pelota se pierde al pasar esta altura de la vista (o el borde visible, si es mas bajo). */
export const FALL_VIEW_Y = VIEW_HEIGHT + 80;
/** Piso de la cancha: 150 px debajo del primer aro. */
export const GROUND_Y = 150;

/** Pelota trabada entre la pared y la punta del aro: cuanto espera antes de zafarla. */
export const WEDGE_TIME = 0.6;

/** La guia de tiro muestra este tramo del vuelo (segundos). */
export const AIM_PREVIEW_TIME = 0.7;

/** Despues de perder, cuanto se ignora el toque (para no reiniciar sin querer). */
export const RESTART_LOCK = 0.55;

export const COUNTDOWN_LABELS = ["3", "2", "1", "YA"];
export const COUNTDOWN_STEP = 0.7;

export const SOUND_VOLUME = 0.18;

/** Tipografia de pared pintada (solo fuentes del sistema). */
export const SIGN_FONT = "Impact, Haettenschweiler, 'Arial Narrow Bold', 'Roboto Condensed', sans-serif-condensed, sans-serif";

// Escenario: las medianeras se arman por pisos.
export const FLOOR_HEIGHT = 200;
/** Primer piso de cada tramo de la subida. */
export const SECTION = { homes: 1, roof: 5, signs: 6, works: 12, tower: 20 } as const;
