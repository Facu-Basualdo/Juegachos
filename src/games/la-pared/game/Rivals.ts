import { decode, REST, type Pose } from "./poses";

/**
 * Los demas concursantes. Cada uno juzga lo suyo y avisa: cambio de pose, paso una
 * pared, se cayo. Todos los mensajes llevan el estado completo y un numero de orden,
 * asi uno perdido o desordenado no importa.
 */
export interface Rival {
  name: string;
  seat: number;
  pose: Pose;
  passed: number;
  score: number;
  fallen: boolean;
  /** Termino en pie: ya esta en la foto final de su pantalla. */
  done: boolean;
  /** Chapoteos (solo para verlos y oirlos). */
  quacks: number;
  seq: number;
  /** performance.now() del ultimo mensaje. */
  seen: number;
}

export interface LpLive {
  [key: string]: string | number | boolean;
  g: "lp";
  r: number;
  n: number;
  /** Pose, paredes pasadas, puntaje, fin (0 sigue, 1 se cayo, 2 termino en pie) y chapoteos. */
  p: number;
  w: number;
  s: number;
  f: number;
  q: number;
}

/**
 * Cuanto se espera a uno que no da señales. Al que ya se cayo y solo mira le alcanza con
 * poco (menos si la sala lo da por desconectado). El que sigue en pie no pierde nada por
 * seguir jugando: a el un corte de red ajeno no le puede cerrar la partida, porque el
 * otro puede volver y pasarlo.
 */
const STALE_ABSENT_MS = 6000;
const STALE_MS = 14000;
const STALE_PLAYING_MS = 24000;
/** Margen de carga: hasta ahora no se supo nada de el. */
const LOAD_MS = 14000;

export class Rivals {
  readonly list: Rival[];
  private readonly byName = new Map<string, Rival>();

  constructor(players: string[], me: string) {
    const now = performance.now();
    this.list = players
      .map((name, seat) => ({ name, seat }))
      .filter((p) => p.name !== me)
      .map((p) => ({ ...p, pose: REST, passed: 0, score: 0, fallen: false, done: false, quacks: 0, seq: -1, seen: now + LOAD_MS }));
    for (const r of this.list) this.byName.set(r.name, r);
  }

  /** Aplica un mensaje y dice que cambio (para la animacion). */
  apply(name: string, m: LpLive): { rival: Rival; passed: boolean; fell: boolean; quack: boolean } | null {
    const r = this.byName.get(name);
    if (!r) return null;
    r.seen = Math.max(r.seen, performance.now());
    if (m.n <= r.seq) return null;
    r.seq = m.n;
    r.pose = decode(m.p);
    const passed = m.w > r.passed;
    r.passed = Math.max(r.passed, m.w);
    r.score = Math.max(r.score, m.s);
    const fell = m.f === 1 && !r.fallen;
    r.fallen ||= m.f === 1;
    r.done ||= m.f === 2;
    const quack = m.q > r.quacks;
    r.quacks = Math.max(r.quacks, m.q);
    return { rival: r, passed, fell, quack };
  }

  /** Quienes estan conectados segun la sala (null = no se sabe). */
  present: Set<string> | null = null;

  /** `playing`: si el que pregunta sigue en pie (ver los topes de arriba). */
  stale(r: Rival, playing = false): boolean {
    const quiet = performance.now() - r.seen;
    if (playing) return quiet > STALE_PLAYING_MS;
    return quiet > STALE_MS || (quiet > STALE_ABSENT_MS && this.present !== null && !this.present.has(r.name));
  }

  /** Los que siguen en carrera. */
  alive(playing: boolean): Rival[] {
    return this.list.filter((r) => !r.fallen && !r.done && !this.stale(r, playing));
  }

  get bestPassed(): number {
    return this.list.reduce((a, r) => Math.max(a, r.passed), 0);
  }
}

export function parseLive(d: Record<string, unknown>, round: number): LpLive | null {
  if (d.g !== "lp" || d.r !== round) return null;
  const num = (k: string): number => (typeof d[k] === "number" && Number.isFinite(d[k]) ? (d[k] as number) : 0);
  return { g: "lp", r: round, n: num("n"), p: num("p"), w: num("w"), s: num("s"), f: num("f"), q: num("q") };
}
