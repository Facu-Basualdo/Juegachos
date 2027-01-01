import { bandIndex, floorsIntoBand } from "./bands";
import {
  BREATH_FLOORS,
  BREATH_HIGH,
  BREATH_LOW,
  DART_FROM,
  ENTER_EXTRA,
  ENTER_TIME,
  PAUSE_FROM,
  PAUSE_HOLD,
  SPEED_CREEP,
  SPEED_FLOORS,
  SPEED_GAIN,
  SPEED_START,
  SWING_FROM,
} from "./constants";

/**
 * Como cruza cada bloque. La posicion es una funcion del tiempo desde que aparecio:
 * no se integra nada cuadro a cuadro, asi el resultado es el mismo a 30 y a 165 fps.
 *  - `steady`: ida y vuelta a velocidad constante.
 *  - `pause`: se queda quieto en cada punta y cruza parejo (broches).
 *  - `swing`: frena suave en las puntas y pasa rapido por el medio (globo).
 *  - `dart`: arranca lento y acelera durante todo el cruce (avioncito).
 */
export type MotionKind = "steady" | "pause" | "swing" | "dart";

export interface Motion {
  kind: MotionKind;
  /** Lado por el que entra: -1 izquierda, 1 derecha. */
  side: -1 | 1;
  amplitude: number;
  /** Duracion de un cruce de punta a punta (s), sin contar la pausa. */
  crossing: number;
}

/** Potencia del acelerado: a mitad de camino va 1.28 veces mas rapido que el promedio. */
const DART_POWER = 1.7;

/** Velocidad media del cruce que deja al bloque en el piso `floor` (1 = el primero). */
export function speedFor(floor: number): number {
  const base = SPEED_START + SPEED_GAIN * (1 - Math.exp(-floor / SPEED_FLOORS)) + SPEED_CREEP * floor;
  if (bandIndex(floor) === 0) return base;
  const k = Math.min(1, floorsIntoBand(floor) / BREATH_FLOORS);
  return base * (BREATH_LOW + (BREATH_HIGH - BREATH_LOW) * k);
}

/**
 * Movimiento de cada piso. Es una tabla fija (igual para todos, tambien en sala): cada
 * especial se estrena solo, nunca salen dos seguidos y entre medio siempre hay normales.
 */
export function kindFor(floor: number): MotionKind {
  if (floor === PAUSE_FROM) return "pause";
  if (floor === SWING_FROM) return "swing";
  if (floor === DART_FROM) return "dart";
  if (floor < PAUSE_FROM) return "steady";
  // Alrededor de un estreno no aparece ningun otro especial.
  for (const f of [SWING_FROM, DART_FROM]) if (Math.abs(floor - f) < 3) return "steady";
  const every = floor < 50 ? 4 : 3;
  if (floor % every !== 2) return "steady";
  const known: MotionKind[] = ["pause"];
  if (floor > SWING_FROM) known.push("swing");
  if (floor > DART_FROM) known.push("dart");
  return known[Math.floor(floor / every) % known.length];
}

/** Aviso del piso que estrena un movimiento; null en los demas. */
export function debutNotice(floor: number): string | null {
  if (floor === PAUSE_FROM) return "Broches: frena en las puntas";
  if (floor === SWING_FROM) return "Globo: se hamaca";
  if (floor === DART_FROM) return "Avioncito: va acelerando";
  return null;
}

export function makeMotion(floor: number, amplitude: number): Motion {
  const kind = kindFor(floor);
  // Se reparte el promedio para que el paso por el medio quede parecido en todos.
  const stretch = kind === "swing" ? 1.3 : kind === "dart" ? 1.18 : 1;
  return {
    kind,
    side: floor % 2 === 0 ? 1 : -1,
    amplitude,
    crossing: ((2 * amplitude) / speedFor(floor)) * stretch,
  };
}

/** Duracion de una ida, con su pausa. */
export function legTime(m: Motion): number {
  return m.crossing + (m.kind === "pause" ? PAUSE_HOLD : 0);
}

/** Desvio respecto del bloque de abajo a los `t` segundos de haber aparecido. */
export function offsetAt(m: Motion, t: number): number {
  if (t < ENTER_TIME) {
    const k = 1 - t / ENTER_TIME;
    return m.side * (m.amplitude + ENTER_EXTRA * k * k);
  }
  const time = t - ENTER_TIME;
  const leg = legTime(m);
  const n = Math.floor(time / leg);
  const local = time - n * leg;
  const hold = leg - m.crossing;
  const u = Math.max(0, local - hold) / m.crossing;
  let s: number;
  switch (m.kind) {
    case "swing":
      s = (1 - Math.cos(Math.PI * u)) / 2;
      break;
    case "dart":
      s = Math.pow(u, DART_POWER);
      break;
    default:
      s = u;
  }
  const from = n % 2 === 0 ? m.side : -m.side;
  return from * m.amplitude * (1 - 2 * s);
}

/** Sentido del cruce en ese momento: 1 hacia la derecha, -1 hacia la izquierda, 0 quieto. */
export function directionAt(m: Motion, t: number): -1 | 0 | 1 {
  if (t < ENTER_TIME) return m.side === 1 ? -1 : 1;
  const time = t - ENTER_TIME;
  const leg = legTime(m);
  const n = Math.floor(time / leg);
  if (time - n * leg < leg - m.crossing) return 0;
  const from = n % 2 === 0 ? m.side : -m.side;
  return from === 1 ? -1 : 1;
}
