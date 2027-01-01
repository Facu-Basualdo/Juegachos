/** Una abertura del disco: centro (al momento de llegar a la esfera) y medio ancho, en rad. */
export interface Opening {
  center: number;
  half: number;
  /** Abertura angosta con premio: no es la salida facil. */
  prize: boolean;
}

export interface Gate {
  index: number;
  /** Segundo de partida en el que llega a la esfera. */
  time: number;
  /** Distancia recorrida en ese segundo: `distanceAt(time)`. */
  s: number;
  openings: Opening[];
  /** Giro (rad/s). Los `center` valen en `time`; en otro instante se corren `spin * (t - time)`. */
  spin: number;
  pattern: PatternId;
  /** Posicion dentro del patron, para la melodia. */
  step: number;
  zone: number;
}

export interface Orb {
  time: number;
  s: number;
  angle: number;
  taken: boolean;
}

/** Frontera entre dos zonas. */
export interface ZoneMark {
  zone: number;
  s: number;
}

export type PatternId =
  | "pasillo"
  | "espiral"
  | "zigzag"
  | "saltos"
  | "escalera"
  | "medias"
  | "dobles"
  | "triples"
  | "molino"
  | "tijera"
  | "horquilla";

/** Forma del disco: cuantas aberturas y como se reparten alrededor de la principal. */
export type GateShape = "single" | "half" | "double" | "triple" | "fork";

/** Un paso de un patron, relativo al anterior. */
export interface Step {
  /** Cuanto se corre la abertura principal respecto de la anterior (rad). */
  turn: number;
  shape?: GateShape;
  /** Compases hasta este disco (1 = `beatAt`). */
  beats?: number;
  /** Factor sobre el tamano de la abertura. */
  size?: number;
  spin?: number;
  /** Pone un nucleo a mitad de camino, corrido estos rad de la linea facil. */
  detour?: number;
}
