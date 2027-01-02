import {
  LATE_AT,
  MAX_WALLS,
  REST_FIRST,
  REST_MIN,
  SWAP_AT,
  TIME_CREEP,
  TIME_DECAY,
  TIME_FIRST,
  TIME_FLOOR,
  TIME_MIN,
  TIME_PER_KEY,
  TWIST_CHANCE,
  TWIST_CHANCE_LATE,
  TWIST_DARK,
  TWIST_LATE,
  TWIST_SWAP,
} from "./constants";
import { encode, keysFor, POSES, REST, same, toggle, type Part, type Pose } from "./poses";
import { hashSeed, mulberry32 } from "./rng";

/**
 * Trucos: `dark` la pantalla gigante no muestra la silueta, `late` el agujero viene
 * tapado un rato, `swap` puede cambiar de silueta por el camino (una de cada tres veces
 * amaga y no cambia: si cambiara siempre, convendria ignorar la primera).
 */
export type Twist = "none" | "dark" | "late" | "swap";

export interface Wall {
  i: number;
  /** La silueta que vale al llegar. */
  pose: Pose;
  /** En un cambiazo, la que muestra al principio (igual a `pose` si era un amague). */
  decoy: Pose | null;
  twist: Twist;
  /** Cuando sale y cuando llega, en s desde el arranque. */
  from: number;
  at: number;
}

/** El programa entero, sembrado: misma semilla, mismas paredes a la misma hora. */
export function buildShow(seed: number): Wall[] {
  const rnd = mulberry32(hashSeed(`show:${seed}`));
  const out: Wall[] = [];
  let t = 0.35;
  let last = encode(REST);
  const recent: number[] = [];
  for (let i = 0; i < MAX_WALLS; i++) {
    // De que mazo sale: al principio facil, despues mezclado, al final casi todo dificil.
    const hard = Math.min(1, Math.max(0, (i - 2) / 12));
    const roll = rnd();
    const deck = i < 2 ? 0 : roll < 0.75 * (1 - hard) + 0.08 ? 0 : roll < 0.75 * (1 - hard) + 0.08 + 0.55 ? 1 : 2;
    const pick = (d: number): Pose => {
      for (let k = 0; k < 40; k++) {
        const p = POSES[d][Math.floor(rnd() * POSES[d].length)];
        const e = encode(p);
        if (e !== last && !recent.includes(e)) return p;
      }
      return POSES[d][0];
    };
    const pose = pick(deck);
    // Nunca el mismo truco dos veces seguidas: al tercero ya no sorprende a nadie.
    const open: Twist[] = [];
    if (i >= TWIST_DARK) open.push("dark");
    if (i >= TWIST_LATE) open.push("late");
    if (i >= TWIST_SWAP) open.push("swap");
    const before = out[i - 1]?.twist ?? "none";
    const choices = open.filter((t) => t !== before);
    const roll2 = rnd();
    const twist: Twist = roll2 < (i >= 20 ? TWIST_CHANCE_LATE : TWIST_CHANCE) && choices.length ? choices[Math.floor(rnd() * choices.length)] : "none";
    let decoy: Pose | null = null;
    if (twist === "swap") {
      decoy = pose;
      if (rnd() > 0.34) for (let k = 0; k < 20 && same(decoy, pose); k++) decoy = pick(Math.max(0, deck - 1));
    }
    const bottom = Math.ceil(Math.log(TIME_MIN / TIME_FIRST) / Math.log(TIME_DECAY));
    const base = Math.max(TIME_MIN, TIME_FIRST * TIME_DECAY ** i) - Math.max(0, i - bottom) * TIME_CREEP;
    let time = Math.max(TIME_FLOOR, base) + keysFor(pose) * TIME_PER_KEY;
    // Con truco se ve la silueta menos tiempo: la pared viene un poco mas despacio.
    if (twist === "late") time = time * 1.18 + 0.25;
    if (twist === "swap") time = time * 1.25 + 0.35;
    const rest = Math.max(REST_MIN, REST_FIRST * 0.95 ** i);
    out.push({ i, pose, decoy, twist, from: t, at: t + time });
    t += time + rest;
    last = encode(pose);
    recent.push(last);
    if (recent.length > 4) recent.shift();
  }
  return out;
}

export type ShowEvent =
  | { type: "wall"; wall: Wall }
  | { type: "reveal"; wall: Wall }
  | { type: "swap"; wall: Wall; changed: boolean }
  | { type: "pose"; part: Part; pose: Pose }
  | { type: "pass"; wall: Wall; margin: number }
  | { type: "fall"; wall: Wall; pose: Pose }
  | { type: "end" };

/**
 * La partida de un concursante. Solo sabe de tiempo y de poses: compara la pose, no los
 * pixeles (metodo aprobado, ver CLAUDE.md). `step` avanza un paso fijo, `press` cambia
 * una parte del cuerpo.
 */
export class Show {
  readonly walls: Wall[];
  t = 0;
  pose: Pose = REST;
  /** Paredes pasadas. */
  passed = 0;
  /** Suma de lo temprano que se clavo cada pose (0-1 por pared): desempata. */
  style = 0;
  fallen = false;
  over = false;
  /** Pared que viene (o la que lo tiro). */
  index = 0;
  readonly events: ShowEvent[] = [];
  /** Desde cuando esta bien puesto para la pared que viene. */
  private rightSince = -1;
  private announced = -1;
  private revealed = -1;

  constructor(seed: number) {
    this.walls = buildShow(seed);
  }

  get wall(): Wall {
    return this.walls[Math.min(this.index, this.walls.length - 1)];
  }

  /** 0 cuando sale la pared, 1 cuando llega. */
  progress(w: Wall = this.wall): number {
    return (this.t - w.from) / (w.at - w.from);
  }

  /** Puntaje: las paredes mandan y el estilo desempata. */
  get score(): number {
    const avg = this.passed ? this.style / this.passed : 0;
    return this.passed * 1000 + Math.round(avg * 999);
  }

  /** La silueta que se esta mostrando ahora (null = todavia no se ve ninguna). */
  shown(w: Wall = this.wall): Pose | null {
    const k = this.progress(w);
    if (k < 0 || (w.twist === "late" && k < LATE_AT)) return null;
    return w.decoy && k < SWAP_AT ? w.decoy : w.pose;
  }

  press(part: Part): void {
    if (this.fallen || this.over) return;
    // Durante el festejo tambien vale: el que ya vio la siguiente se adelanta.
    this.pose = toggle(this.pose, part);
    this.events.push({ type: "pose", part, pose: this.pose });
    this.check();
  }

  private check(): void {
    const ok = same(this.pose, this.wall.pose) && this.t >= this.wall.from;
    if (!ok) this.rightSince = -1;
    else if (this.rightSince < 0) this.rightSince = this.t;
  }

  step(dt: number): void {
    if (this.over) return;
    this.t += dt;
    const w = this.wall;
    if (this.announced < w.i && this.t >= w.from) {
      this.announced = w.i;
      this.events.push({ type: "wall", wall: w });
      this.check();
    }
    if (this.revealed < w.i && w.twist !== "none" && w.twist !== "dark") {
      const at = w.twist === "late" ? LATE_AT : SWAP_AT;
      if (this.progress(w) >= at) {
        this.revealed = w.i;
        if (w.twist === "late") this.events.push({ type: "reveal", wall: w });
        else this.events.push({ type: "swap", wall: w, changed: !same(w.decoy ?? w.pose, w.pose) });
      }
    }
    if (this.t < w.at) return;
    if (this.fallen) {
      // El que ya se cayo sigue viendo pasar el programa.
      this.advance();
      return;
    }
    if (same(this.pose, w.pose)) {
      // Se mide desde que la silueta se pudo ver: en una tapada, desde que se destapo.
      const cut = w.twist === "late" ? LATE_AT : w.twist === "swap" ? SWAP_AT : 0;
      const seen = w.from + (w.at - w.from) * cut;
      const margin = Math.min(1, Math.max(0, (this.t - Math.max(seen, this.rightSince)) / (w.at - seen)));
      this.passed++;
      this.style += margin;
      this.events.push({ type: "pass", wall: w, margin });
      this.pose = REST;
      this.rightSince = -1;
      this.advance();
    } else {
      this.fallen = true;
      this.events.push({ type: "fall", wall: w, pose: this.pose });
      this.advance();
    }
  }

  private advance(): void {
    this.index++;
    if (this.index >= this.walls.length) {
      this.over = true;
      this.events.push({ type: "end" });
    }
  }

  /** Retoma una partida recargada: si alguna pared paso sin que estuviera, se cayo. */
  resume(t: number, passed: number, style: number, fallen: boolean): void {
    this.passed = passed;
    this.style = style;
    this.fallen = fallen;
    this.t = t;
    while (this.index < this.walls.length && this.walls[this.index].at <= t) this.index++;
    if (this.index > passed) this.fallen = true;
    this.announced = this.index - 1;
  }
}
