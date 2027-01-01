import { ORB_CATCH_ANGLE } from "../constants";
import { normalizeAngle } from "../mathUtils";
import { beatAt, distanceAt, intensityAt, openingAt, reactionAt, steeringAt } from "./difficulty";
import { PATTERN_RULES, PATTERNS, ZONE_PATTERNS } from "./patterns";
import { maneuverTime, worstManeuver } from "./reach";
import { Rng } from "./rng";
import type { Gate, GateShape, Opening, Orb, PatternId, Step, ZoneMark } from "./types";

/** Segundo en el que llega el primer disco. */
const FIRST_GATE_AT = 2.1;
/** Duracion minima de una zona: cambia en el primer respiro despues de cumplirla. */
const ZONE_TIME = 17;
/** Respiro entre patrones, en compases, sumado al hueco normal. */
const REST_BEATS = 0.55;
const ZONE_REST_BEATS = 1.5;
/** Cuanto pesa de mas un patron en su zona. */
const SIGNATURE_WEIGHT = 3.5;

/**
 * El recorrido: una secuencia de discos con **hora de llegada** exacta. La posicion sale
 * de esa hora (`distanceAt`), asi que la separacion entre discos siempre corresponde a
 * la velocidad y no se corre con el avance. Funcion pura de la semilla.
 */
export class Course {
  readonly gates: Gate[] = [];
  readonly orbs: Orb[] = [];
  readonly zones: ZoneMark[] = [{ zone: 0, s: 0 }];

  private readonly rng: Rng;
  private readonly recent: PatternId[] = [];
  private lane = 0;
  private gateCount = 0;
  private zone = 0;
  private zoneStart = 0;
  private last: Gate | null = null;

  constructor(seed: number) {
    this.rng = new Rng(seed);
  }

  /** Genera patrones hasta cubrir la distancia `s`. */
  ensure(s: number): void {
    while (!this.last || this.last.s < s) this.addPattern();
  }

  /** Descarta lo que quedo atras de la distancia `s`. */
  prune(s: number): void {
    while (this.gates.length > 1 && this.gates[0].s < s) this.gates.shift();
    while (this.orbs.length > 0 && this.orbs[0].s < s) this.orbs.shift();
    while (this.zones.length > 1 && this.zones[1].s < s) this.zones.shift();
  }

  private addPattern(): void {
    const t = this.last?.time ?? 0;
    const zoneEnds = this.last !== null && t - this.zoneStart >= ZONE_TIME;
    if (zoneEnds) {
      this.zone++;
      this.zoneStart = t;
      this.zones.push({ zone: this.zone, s: distanceAt(t + beatAt(t) * 0.9) });
    }
    const id = this.pick(t, zoneEnds);
    const steps = PATTERNS[id](this.rng, intensityAt(t));
    steps.forEach((step, i) => {
      const rest = i > 0 ? 0 : zoneEnds ? ZONE_REST_BEATS : REST_BEATS;
      this.addGate(step, id, i, rest);
    });
  }

  private pick(t: number, fresh: boolean): PatternId {
    const signature = ZONE_PATTERNS[this.zone % ZONE_PATTERNS.length];
    const ids = Object.keys(PATTERN_RULES) as PatternId[];
    const options = ids.filter((id) => PATTERN_RULES[id].from <= t && !this.recent.includes(id));
    // Una zona nueva se presenta con uno de sus patrones.
    const own = fresh ? options.filter((id) => signature.includes(id)) : [];
    const pool = own.length > 0 ? own : options;
    const weight = (id: PatternId): number => PATTERN_RULES[id].weight * (signature.includes(id) ? SIGNATURE_WEIGHT : 1);
    let roll = this.rng.next() * pool.reduce((sum, id) => sum + weight(id), 0);
    const chosen = pool.find((id) => (roll -= weight(id)) < 0) ?? pool[pool.length - 1];
    this.recent.push(chosen);
    if (this.recent.length > 2) this.recent.shift();
    return chosen;
  }

  private addGate(step: Step, pattern: PatternId, index: number, restBeats: number): void {
    const prev = this.last;
    const t = prev?.time ?? 0;
    const lane = normalizeAngle(this.lane + step.turn);
    const openings = this.openings(lane, step.shape ?? "single", openingAt(t) * (step.size ?? 1));
    const prize = openings.find((o) => o.prize);
    const spin = step.spin ?? 0;

    let time = FIRST_GATE_AT;
    if (prev) {
      const beat = beatAt(t);
      const react = reactionAt(t) * (spin !== 0 ? 1.3 : 1);
      const steering = steeringAt(t);
      let gap = beat * ((step.beats ?? 1) + restBeats);
      // La maniobra manda: si el compas no alcanza, el disco se aleja lo que haga falta.
      gap = Math.max(gap, react + worstManeuver(prev, openings, steering));
      // La rendija con premio tambien tiene que llegar a tiempo: si no, es una trampa.
      if (prize) gap = Math.max(gap, react + worstManeuver(prev, [prize], steering));
      if (step.detour !== undefined) gap = Math.max(gap, this.addDetour(prev, step.detour, openings, react, steering));
      time = t + gap;
    }

    const gate: Gate = {
      index: this.gateCount++,
      time,
      s: distanceAt(time),
      openings,
      spin,
      pattern,
      step: index,
      zone: this.zone,
    };
    if (prize) this.orbs.push({ time, s: gate.s, angle: prize.center, taken: false });
    this.gates.push(gate);
    this.last = gate;
    this.lane = lane;
  }

  /**
   * Nucleo a mitad de camino, corrido de la linea facil. Devuelve el hueco entre discos que
   * hace falta para ir a buscarlo saliendo del medio de la abertura y llegar a la que sigue.
   */
  private addDetour(prev: Gate, offset: number, next: readonly Opening[], react: number, steering: number): number {
    const angle = normalizeAngle(prev.openings[0].center + offset);
    const target: Opening = { center: angle, half: ORB_CATCH_ANGLE, prize: false };
    const go = react + maneuverTime(prev.openings[0].center, [target], steering);
    const back = react + maneuverTime(angle, next, steering);
    const time = prev.time + Math.max(go, beatAt(prev.time) * 0.5);
    this.orbs.push({ time, s: distanceAt(time), angle, taken: false });
    return time - prev.time + back;
  }

  private openings(lane: number, shape: GateShape, size: number): Opening[] {
    const half = size / 2;
    const at = (center: number, h: number, prize = false): Opening => ({ center: normalizeAngle(center), half: h, prize });
    switch (shape) {
      case "single":
        return [at(lane, half)];
      case "half":
        return [at(lane, Math.PI * 0.48)];
      case "double":
        return [at(lane, half), at(lane + Math.PI, half)];
      case "triple":
        return [at(lane, half), at(lane + (Math.PI * 2) / 3, half), at(lane - (Math.PI * 2) / 3, half)];
      case "fork":
        return [at(lane, half), at(lane + Math.PI + this.rng.range(-0.5, 0.5), Math.max(0.26, half * 0.6), true)];
    }
  }
}
