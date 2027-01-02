import type { Course } from "../sim/Course.ts";
import { ALIVE, Runner } from "../sim/Runner.ts";
import { StepClock, type FlipMessage } from "./wire.ts";

/** Cuanto en el pasado se dibuja a un rival (pasos): 0.2 s, como Birome. */
export const DELAY_STEPS = 24;
/** Si un rival me saca mas que esto, se lo muestra donde esta y no en mi fila. */
const ALIGN_MAX = 360;
/** Desfase a partir del cual se salta en vez de acercarse de a poco. */
const SNAP_STEPS = 240;

/**
 * Un rival, reconstruido con la misma simulacion del juego.
 *
 * Lleva dos corredores. `base` solo avanza por lo CONFIRMADO: cada mensaje asegura
 * que hasta su paso `n` no falta ninguna inversion. `head` es el que se dibuja y
 * puede adelantarse suponiendo que no toco nada. Si llega tarde una inversion que
 * `head` ya paso, se vuelve a `base` y se repite: son unos cientos de pasos, nada.
 * Por eso el recorrido final es SIEMPRE el del original, con la red que sea.
 */
export class Ghost {
  readonly name: string;
  readonly head: Runner;
  private readonly base: Runner;
  private readonly clock = new StepClock();
  private flips = new Int32Array(256);
  private have = 0;
  private headFlip = 0;
  private baseFlip = 0;
  private confirmed = 0;
  private run = -1;
  /** Paso en que perdio, segun el, o 0. */
  deadStep = 0;
  /** Paso (con decimales) que se esta dibujando. */
  shown = 0;
  lastAt = 0;
  /** Patas en el paso anterior, para interpolar el dibujo. */
  prevY = 0;
  prevDir = 1;
  /** Correcciones visibles que hubo (para medir). */
  rollbacks = 0;
  private started = false;

  constructor(name: string, course: Course) {
    this.name = name;
    this.head = new Runner(course);
    this.base = new Runner(course);
    this.restart(-1);
  }

  private restart(run: number): void {
    this.run = run;
    this.head.reset();
    this.base.reset();
    this.prevY = this.head.y;
    this.prevDir = 1;
    this.have = 0;
    this.headFlip = 0;
    this.baseFlip = 0;
    this.confirmed = 0;
    this.deadStep = 0;
    this.clock.known = false;
    this.started = false;
  }

  /** True cuando ya se lo vio morir en pantalla. */
  get isDead(): boolean {
    return this.deadStep > 0 && this.head.dead !== ALIVE && this.head.n >= this.deadStep;
  }

  receive(m: FlipMessage, now: number): void {
    if (m.r !== this.run) this.restart(m.r);
    this.lastAt = now;
    if (m.d === 0) this.clock.sample(now, m.n);
    const first = m.c - m.f.length;
    // Falta un pedazo en el medio: se espera al proximo mensaje con la lista entera.
    if (first > this.have) return;
    let step = 0;
    let late = false;
    for (let i = 0; i < m.f.length; i++) {
      step += m.f[i];
      if (first + i < this.have) continue;
      this.push(step);
      if (step <= this.head.n) late = true;
    }
    if (m.d > 0) this.deadStep = m.d;
    this.confirmed = Math.max(this.confirmed, m.n);
    // Si se habia adelantado hasta morir sin confirmacion, tambien hay que repetir.
    if (late || (this.head.dead !== ALIVE && this.head.n > this.base.n && !this.isDead)) this.rewind(late);
  }

  private push(step: number): void {
    if (this.have === this.flips.length) {
      const next = new Int32Array(this.have * 2);
      next.set(this.flips);
      this.flips = next;
    }
    this.flips[this.have++] = step;
  }

  private rewind(visible: boolean): void {
    const to = this.head.n;
    this.head.copyFrom(this.base);
    this.headFlip = this.baseFlip;
    if (visible) this.rollbacks++;
    this.runTo(to);
  }

  private runTo(n: number): void {
    const h = this.head;
    while (h.n < n && h.dead === ALIVE) {
      this.prevY = h.y;
      this.prevDir = h.dir;
      const press = this.headFlip < this.have && this.flips[this.headFlip] === h.n + 1;
      if (press) this.headFlip++;
      h.step(press);
    }
  }

  /**
   * Avanza lo que se dibuja. `mine` es mi paso si sigo corriendo (o -1): como todos
   * van a la misma velocidad, al rival que largo un poco antes se lo acomoda en la
   * fila, `lag` pasos detras mio; al que viene atras se lo ve donde esta.
   */
  update(now: number, dtSteps: number, mine: number, lag: number): void {
    if (!this.clock.known) {
      // Ya habia perdido cuando llego el primer mensaje: se lo muestra donde quedo.
      if (this.deadStep > 0) {
        this.shown = this.deadStep;
        this.runTo(this.deadStep);
      }
      return;
    }
    const real = this.clock.stepAt(now) - DELAY_STEPS;
    let target = real;
    if (mine >= 0 && real - (mine - lag) < ALIGN_MAX) target = Math.min(real, mine - lag);
    if (this.deadStep > 0) target = Math.min(target, this.deadStep);

    const err = target - this.shown;
    if (!this.started || Math.abs(err) > SNAP_STEPS) {
      this.shown = target;
      this.started = true;
    } else {
      const rate = Math.max(0.6, Math.min(1.6, 1 + err * 0.03));
      this.shown = Math.min(Math.max(target, this.shown), this.shown + dtSteps * rate);
    }
    this.runTo(Math.ceil(this.shown));

    // La base sigue a lo confirmado, sin pasarse de lo que ya se dibujo.
    const b = this.base;
    const safe = Math.min(this.confirmed, this.head.n);
    while (b.n < safe && b.dead === ALIVE) {
      const press = this.baseFlip < this.have && this.flips[this.baseFlip] === b.n + 1;
      if (press) this.baseFlip++;
      b.step(press);
    }
  }
}
