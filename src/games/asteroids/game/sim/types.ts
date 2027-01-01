import type { PowerKind } from "../constants";

export interface Ship {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  alive: boolean;
  thrusting: boolean;
  /** Segundos de proteccion que quedan (reaparicion, escudo recien roto). */
  invulnerable: number;
  /** Cuenta hasta reaparecer, mientras esta rota. */
  respawnIn: number;
}

export interface Rock {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 1 chica, 2 mediana, 3 grande, 4 coloso. */
  size: number;
  r: number;
  hp: number;
  /** Tiempo de trazado que le falta: mientras es > 0 no choca con nada. */
  trace: number;
  /** Recien partida: no choca con sus hermanas hasta separarse. */
  fresh: number;
  /** Ultima onda de bomba que la toco (los pedazos la heredan). */
  blastId: number;
  hitFlash: number;
  // Dibujo: que malla usa y como rueda.
  shape: number;
  spin: number;
  spinSpeed: number;
  tumble: number;
  tumbleSpeed: number;
}

export type EnemyKind = "saucer" | "hunter" | "mine";
export type EnemyState = "cruise" | "aim" | "stalk" | "lock" | "dash" | "recover" | "idle" | "armed";

export interface Enemy {
  kind: EnemyKind;
  state: EnemyState;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  angle: number;
  /** Tiempo en el estado actual. */
  t: number;
  /** Tiempo de vida total (fase del vaiven, giros). */
  age: number;
  trace: number;
  blastId: number;
  hitFlash: number;
  heading: number;
  burst: number;
  /** Cazador que vino a apurar: paga poco, no suelta nada, no traba la oleada. */
  reinforcement: boolean;
  dead: boolean;
}

export interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export interface Capsule {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: PowerKind;
  life: number;
  age: number;
}

/** Onda de choque: la bomba del jugador o una mina. */
export interface Blast {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  time: number;
  duration: number;
  id: number;
  source: "bomb" | "mine" | "mine-shot";
}

/** Rayo recien disparado, para dibujarlo apagandose. */
export interface RayShot {
  x: number;
  y: number;
  angle: number;
  life: number;
}

/** Lo que paso en el paso: el juego lo traduce a sonido, destellos y escombros. */
export type WorldEvent =
  | { type: "shot"; weapon: "normal" | "triple" | "ray" }
  | { type: "rockBreak"; rock: Rock; points: number }
  | { type: "rockHit"; rock: Rock }
  | { type: "bump"; x: number; y: number; force: number }
  | { type: "enemyBreak"; enemy: Enemy; points: number }
  | { type: "enemyHit"; enemy: Enemy }
  | { type: "enemyAim"; enemy: Enemy }
  | { type: "enemyShot"; x: number; y: number }
  | { type: "hunterLock"; enemy: Enemy }
  | { type: "hunterDash"; enemy: Enemy }
  | { type: "mineArmed"; enemy: Enemy }
  | { type: "blast"; blast: Blast }
  | { type: "capsule"; capsule: Capsule }
  | { type: "power"; kind: PowerKind; x: number; y: number }
  | { type: "powerEnd"; kind: PowerKind }
  | { type: "shieldHit"; x: number; y: number; broke: boolean }
  | { type: "shipBreak"; x: number; y: number; vx: number; vy: number; angle: number }
  | { type: "respawn"; x: number; y: number }
  | { type: "waveStart"; wave: number; name: string; tip: string }
  | { type: "waveClear"; wave: number; points: number }
  | { type: "hurry" }
  | { type: "gameOver" };

export interface ShipControls {
  /** -1 izquierda, 1 derecha, 0 nada. */
  turn: number;
  /** Angulo al que apunta el mouse; null si no manda. */
  aim: number | null;
  thrust: boolean;
  /** Gatillo apretado (dispara solo mientras se mantiene). */
  fire: boolean;
}
