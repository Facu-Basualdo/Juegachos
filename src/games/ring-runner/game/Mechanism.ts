import {
  CLEARANCE_RAD, LEAD_SPREAD_RAD, MIN_GAP_S, MIN_LEAD_RAD, MIN_LEAD_S, MIN_LEAD_SWITCH_S,
  PERFECT_MIN_S, PERFECT_RATIO, PIN_MAX_S, PIN_MIN_S, POINTS_HIT, POINTS_PERFECT, POINTS_STREAK,
  STREAK_MAX, SWING_AMP_MAX, SWING_AMP_MIN, SWING_RATE_MAX, SWING_RATE_MIN, TAP_GUARD_S, TAU,
} from "./constants";
import { halfWindowAt, speedAt } from "./curve";
import { DEBUT_FIGURES, STAGES, STAGE_MOON, STAGE_RUBY, STAGE_TWO_RINGS, stageFor, type Figure } from "./stages";

/** Aro 0 = el de afuera, aro 1 = el de adentro. */
export type RingIndex = 0 | 1;

export interface Zone {
  base: number;
  half: number;
  /** 0 mientras no se abrio la etapa del rubi. */
  perfectHalf: number;
  amp: number;
  rate: number;
  born: number;
  /** Cuando aparecio en pantalla (la cuenta regresiva mueve `born`, no esto). */
  shown: number;
  hit: boolean;
  inside: boolean;
}

/** Movimiento de una aguja: lineal por tramos, asi se puede evaluar en cualquier instante. */
interface Hand {
  angle: number;
  since: number;
  dir: 1 | -1;
}

export interface TapResult {
  kind: "hit" | "miss" | "ignored";
  perfect: boolean;
  points: number;
  /** Donde estaba la aguja al tocar. */
  angle: number;
  zoneAngle: number;
  zoneHalf: number;
  ring: RingIndex;
  /** En un error: cuanto falto (negativo = antes de la ventana, positivo = despues), en segundos. */
  offBy: number;
  stageUp: boolean;
}

export interface MechanismEvents {
  onTick(): void;
  onBounce(angle: number): void;
  /** La aguja cruzo una ventana y no se toco: se corta la racha. */
  onPass(hadStreak: boolean): void;
}

/** Diferencia con signo llevada a (-PI, PI]. */
export function wrap(a: number): number {
  a %= TAU;
  if (a > Math.PI) return a - TAU;
  if (a <= -Math.PI) return a + TAU;
  return a;
}

/**
 * La logica entera del juego, sin dibujo ni DOM. Todo es funcion del tiempo
 * (`handAngle(t)`, `zoneAngle(z, t)`): un toque se juzga en el instante exacto del
 * evento, sin importar a cuantos cuadros por segundo se este dibujando.
 */
export class Mechanism {
  hits = 0;
  score = 0;
  streak = 0;
  stage = 0;
  speed = speedAt(0);
  active: RingIndex = 0;
  zones: Zone[] = [];
  /** Tope de la retrograda (angulo sin envolver, en el recorrido de la aguja). */
  pin: number | null = null;

  private readonly hands: [Hand, Hand] = [
    { angle: -Math.PI / 2, since: 0, dir: 1 },
    { angle: Math.PI / 2, since: 0, dir: -1 },
  ];
  private lastHitAt = -1;
  private figuresInStage = 0;
  private lastTick = 0;

  private readonly events: MechanismEvents;
  private readonly random: () => number;

  constructor(events: MechanismEvents, random: () => number = Math.random) {
    this.events = events;
    this.random = random;
  }

  reset(t: number): void {
    this.hits = this.score = this.streak = this.stage = this.figuresInStage = 0;
    this.active = 0;
    this.speed = speedAt(0);
    this.hands[0] = { angle: -Math.PI / 2, since: t, dir: 1 };
    this.hands[1] = { angle: Math.PI / 2, since: t, dir: -1 };
    this.lastHitAt = t - 1;
    this.lastTick = this.tickIndex(t);
    this.nextFigure(t, MIN_LEAD_S);
  }

  /** Reancla la aguja al instante `t`: durante la cuenta regresiva esta quieta. */
  holdAt(t: number): void {
    for (const h of this.hands) h.since = t;
    for (const z of this.zones) z.born = t;
  }

  get dir(): 1 | -1 {
    return this.hands[this.active].dir;
  }

  handAngle(ring: RingIndex, t: number): number {
    const h = this.hands[ring];
    if (ring !== this.active) return h.angle;
    const a = h.angle + h.dir * this.speed * (t - h.since);
    if (this.pin !== null && (a - this.pin) * h.dir > 0) return 2 * this.pin - a;
    return a;
  }

  zoneAngle(z: Zone, t: number): number {
    return z.base + z.amp * Math.sin(z.rate * (t - z.born));
  }

  /** Velocidad angular de la ventana, para dibujar hacia donde va. */
  zoneVelocity(z: Zone, t: number): number {
    return z.amp * z.rate * Math.cos(z.rate * (t - z.born));
  }

  /** Procesa lo que paso hasta `t`: rebote en el tope, tics y ventanas que se dejaron pasar. */
  advance(t: number): void {
    const h = this.hands[this.active];
    if (this.pin !== null) {
      const at = h.since + Math.abs(this.pin - h.angle) / this.speed;
      if (t >= at) {
        h.angle = this.pin;
        h.since = at;
        h.dir = h.dir === 1 ? -1 : 1;
        this.pin = null;
        this.events.onBounce(h.angle);
      }
    }
    const angle = this.handAngle(this.active, t);
    const tick = this.tickIndex(t);
    if (tick !== this.lastTick) {
      this.lastTick = tick;
      this.events.onTick();
    }
    for (const z of this.zones) {
      if (z.hit) continue;
      const inside = Math.abs(wrap(angle - this.zoneAngle(z, t))) <= z.half;
      if (z.inside && !inside) {
        this.events.onPass(this.streak > 0);
        this.streak = 0;
      }
      z.inside = inside;
    }
  }

  tap(t: number): TapResult {
    const angle = this.handAngle(this.active, t);
    const res: TapResult = {
      kind: "ignored", perfect: false, points: 0, angle, zoneAngle: 0, zoneHalf: 0,
      ring: this.active, offBy: 0, stageUp: false,
    };
    if (t - this.lastHitAt < TAP_GUARD_S) return res;

    let target: Zone | null = null;
    let best = Infinity;
    for (const z of this.zones) {
      if (z.hit) continue;
      const edge = Math.abs(wrap(angle - this.zoneAngle(z, t))) - z.half;
      if (edge < best) {
        best = edge;
        target = z;
      }
    }
    if (!target) return res;

    res.zoneAngle = this.zoneAngle(target, t);
    res.zoneHalf = target.half;
    const off = wrap(angle - res.zoneAngle);
    if (best > 0) {
      res.kind = "miss";
      res.offBy = (Math.sign(off) * this.dir * best) / this.speed;
      return res;
    }

    res.kind = "hit";
    res.perfect = Math.abs(off) <= target.perfectHalf;
    this.streak = res.perfect ? Math.min(this.streak + 1, STREAK_MAX) : 0;
    res.points = res.perfect ? (this.streak >= STREAK_MAX ? POINTS_STREAK : POINTS_PERFECT) : POINTS_HIT;
    this.score += res.points;
    this.hits++;
    target.hit = true;
    this.lastHitAt = t;

    if (this.zones.every((z) => z.hit)) {
      const stage = stageFor(this.hits);
      if (stage !== this.stage) {
        this.stage = stage;
        this.figuresInStage = 0;
        res.stageUp = true;
      }
      this.advanceFigure(t);
    }
    return res;
  }

  private advanceFigure(t: number): void {
    // Congela la aguja que jugo y, si toca, pasa el juego al otro aro.
    const h = this.hands[this.active];
    h.angle = this.handAngle(this.active, t) % TAU;
    h.since = t;
    this.pin = null;
    let lead = MIN_LEAD_S;
    if (this.stage >= STAGE_TWO_RINGS && (this.figuresInStage < DEBUT_FIGURES + 1 || this.random() < 0.5)) {
      this.active = this.active === 0 ? 1 : 0;
      this.hands[this.active].since = t;
      lead = MIN_LEAD_SWITCH_S;
    }
    this.speed = speedAt(this.hits);
    this.lastTick = this.tickIndex(t);
    this.nextFigure(t, lead);
  }

  private pickFigure(): Figure {
    const stage = STAGES[this.stage];
    if (this.figuresInStage < DEBUT_FIGURES) return stage.debut;
    return stage.pool[Math.floor(this.random() * stage.pool.length)];
  }

  private between(a: number, b: number): number {
    return a + this.random() * Math.max(0, b - a);
  }

  private makeZone(t: number, swing: boolean): Zone {
    const amp = swing ? this.between(SWING_AMP_MIN, SWING_AMP_MAX) : 0;
    const rate = swing ? this.between(SWING_RATE_MIN, SWING_RATE_MAX) * (this.random() < 0.5 ? 1 : -1) : 0;
    // La ventana se agranda por lo que ella misma se mueve: yendo de frente contra
    // la aguja dura lo mismo que una quieta, nunca menos.
    const closing = this.speed + amp * Math.abs(rate);
    const window = halfWindowAt(this.hits);
    return {
      base: 0,
      half: window * closing,
      perfectHalf: this.stage >= STAGE_RUBY ? Math.max(window * PERFECT_RATIO, PERFECT_MIN_S) * closing : 0,
      amp, rate, born: t, shown: t, hit: false, inside: false,
    };
  }

  /** Arma la figura siguiente, siempre con tiempo de reaccion delante de la aguja. */
  private nextFigure(t: number, leadS: number): void {
    const figure = this.pickFigure();
    this.figuresInStage++;
    const hand = this.hands[this.active];
    const from = hand.angle;
    const dir = hand.dir;
    // Con la luna abierta las figuras se combinan: tambien se mueve la de la retrograda.
    const swing = figure === "swing" || (figure === "retro" && this.stage >= STAGE_MOON && this.random() < 0.5);
    const first = this.makeZone(t, swing);
    const reach = first.half + first.amp;

    if (figure === "retro") {
      const toPin = this.speed * this.between(Math.max(PIN_MIN_S, leadS - 0.2), PIN_MAX_S);
      const nearest = reach + CLEARANCE_RAD;
      const behind = this.between(nearest, Math.min(nearest + 1.6, TAU - toPin - reach - CLEARANCE_RAD));
      this.pin = from + dir * toPin;
      first.base = from - dir * behind;
      this.zones = [first];
      return;
    }

    const lead = Math.max(this.speed * leadS, MIN_LEAD_RAD) + reach;
    const limit = TAU - reach - CLEARANCE_RAD;
    if (figure === "double") {
      const second = this.makeZone(t, false);
      const gap = this.speed * MIN_GAP_S + first.half + second.half;
      // Recien cambiado de aro la espera es mas larga y puede no quedar lugar para
      // dos sin que la segunda caiga encima de la aguja: ahi sale una sola.
      if (lead + gap <= limit) {
        const start = this.between(lead, Math.min(lead + 1.2, limit - gap));
        first.base = from + dir * start;
        second.base = from + dir * (start + gap + this.between(0, Math.min(0.9, limit - gap - start)));
        this.zones = [first, second];
        return;
      }
    }
    first.base = from + dir * this.between(lead, Math.min(lead + LEAD_SPREAD_RAD, limit));
    this.zones = [first];
  }

  private tickIndex(t: number): number {
    return Math.floor((this.handAngle(this.active, t) / TAU) * 12);
  }
}
