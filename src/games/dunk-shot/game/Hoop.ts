import {
  HOOP_MARGIN_X,
  HOOP_MAX_RISE,
  HOOP_MIN_RISE,
  HOOP_MOVE_AMP_MAX,
  HOOP_MOVE_AMP_MIN,
  HOOP_MOVE_RAMP,
  HOOP_MOVE_SPEED_MAX,
  HOOP_MOVE_SPEED_MIN,
  HOOP_MOVE_START,
  RIM_RADIUS,
  VIEW_WIDTH,
} from "./constants";

/** Abertura del aro en (x, y). Los moviles oscilan alrededor de baseX (amp = 0: fijo). */
export interface Hoop {
  x: number;
  /** x del paso anterior, para interpolar el dibujo. */
  prevX: number;
  y: number;
  baseX: number;
  amp: number;
  speed: number; // rad/s
  phase: number;
  /** Numero de aro desde el comienzo: elige la chapa que le toca. */
  index: number;
}

export function makeHoop(x: number, y: number, index = 0): Hoop {
  return { x, prevX: x, y, baseX: x, amp: 0, speed: 0, phase: 0, index };
}

/** Aro nuevo en la mitad opuesta, mas arriba; desde HOOP_MOVE_START canastas se mueve. */
export function spawnTarget(from: Hoop, baskets: number, rnd: () => number = Math.random): Hoop {
  const onLeft = from.baseX < VIEW_WIDTH / 2;
  const min = onLeft ? VIEW_WIDTH / 2 + 30 : HOOP_MARGIN_X;
  const max = onLeft ? VIEW_WIDTH - HOOP_MARGIN_X : VIEW_WIDTH / 2 - 30;
  const baseX = min + rnd() * (max - min);
  const hoop = makeHoop(baseX, from.y - (HOOP_MIN_RISE + rnd() * (HOOP_MAX_RISE - HOOP_MIN_RISE)), from.index + 1);

  if (baskets >= HOOP_MOVE_START) {
    const t = Math.min(1, (baskets - HOOP_MOVE_START) / HOOP_MOVE_RAMP);
    const amp = HOOP_MOVE_AMP_MIN + t * (HOOP_MOVE_AMP_MAX - HOOP_MOVE_AMP_MIN);
    hoop.speed = HOOP_MOVE_SPEED_MIN + t * (HOOP_MOVE_SPEED_MAX - HOOP_MOVE_SPEED_MIN);
    // El recorrido completo (aro incluido) queda adentro de las paredes.
    hoop.amp = Math.max(0, Math.min(amp, baseX - RIM_RADIUS - 8, VIEW_WIDTH - RIM_RADIUS - 8 - baseX));
  }
  hoop.phase = rnd() * Math.PI * 2;
  return hoop;
}
