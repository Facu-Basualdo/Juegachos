/**
 * Contrato con el game server (namespace `/camaleon`). Espeja `server/src/protocol.ts`;
 * por la regla de decoupling no se comparte modulo entre `src/` y `server/`, asi que
 * si cambia el protocolo hay que tocar los dos lados.
 */

export type CmPhase = "waiting" | "intro" | "paint" | "lock" | "hunt" | "reveal" | "over";
/** `out`: no estaba conectado cuando arranco la tanda (entra en la proxima). */
export type CmRole = "hide" | "seek" | "out";
/** Por que termino la busqueda. */
export type CmReason = "" | "time" | "all" | "ammo" | "gone" | "alone";

export interface CmState {
  phase: CmPhase;
  /** Lo que falta de la fase y su duracion total (ms). */
  msLeft: number;
  phaseMs: number;
  /** Tanda actual (desde 0) y cuantas son. */
  turn: number;
  turns: number;
  map: string;
  /** Mapa de la tanda que viene ("" si es la ultima): se va cargando. */
  next: string;
  /** Por asiento. */
  role: CmRole[];
  ready: boolean[];
  /** Orden en que lo encontraron en esta tanda (0 = primero), -1 si no. */
  found: number[];
  /** Asiento del que lo encontro, -1 si no. */
  by: number[];
  /** Bolitas de pintura del que busca (-1 para el resto). */
  ammo: number[];
  /** Puntos de esta tanda (los del chiflido van en vivo; el resto, en el reveal). */
  gain: number[];
  /** Puntos de las tandas ya cerradas. */
  total: number[];
  on: boolean[];
  reason: CmReason;
}

/** Donde esta parado (o plantado) un jugador. */
export interface CmPos {
  x: number;
  y: number;
  z: number;
  /** Giro (rotation.y). */
  r: number;
  /** El que busca: inclinacion de la mirada. */
  p: number;
  /** El que se esconde: pose. */
  s: number;
  /** 1 = caminando. */
  m: number;
}

export interface CmInit extends CmState {
  /** Numero de la partida: la pestana lo guarda y lo manda al volver a entrar. */
  match: number;
  /** Asiento propio, -1 si no esta en la partida. */
  seat: number;
  seats: string[];
  /** Al que vuelve de un F5 en la misma tanda se le devuelve su lugar. */
  me: CmPos | null;
}

export type Vec3 = [number, number, number];

export interface CmShot {
  seat: number;
  /** De donde salio, donde pego y la normal de esa superficie. */
  o: Vec3;
  h: Vec3;
  n: Vec3;
  /** Asiento del encontrado, -1 si le erro. */
  t: number;
  ammo: number;
}

export interface CmSnap {
  /** `[asiento, x, y, z, giro, inclinacion, pose, caminando, ...]`. */
  p: number[];
}

export interface CmPaint {
  seat: number;
  d: Uint8Array;
}

export interface CmWhistle {
  seat: number;
  /** 0 en los chiflidos automaticos del final. */
  pts: number;
  auto: boolean;
}
