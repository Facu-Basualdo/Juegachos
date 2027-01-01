import {
  EYE_RADIUS,
  JUMP_BUFFER,
  JUMP_GRACE,
  JUMP_TIME,
  KEEP_BEHIND,
  MAX_STEP,
  ORB_CATCH_ANGLE,
  ORBIT_RADIUS,
  POINTS_EYE,
  POINTS_GATE,
  POINTS_ORB,
  TURN_SPEED,
  VIEW_AHEAD,
} from "../constants";
import { angleDelta } from "../mathUtils";
import { Course } from "./Course";
import { distanceAt, speedAt } from "./difficulty";
import { fits } from "./reach";
import type { Gate, Orb } from "./types";

export interface RunListener {
  onJump(): void;
  onGate(gate: Gate, throughEye: boolean): void;
  onOrb(orb: Orb): void;
  onCrash(gate: Gate): void;
  onZone(zone: number): void;
}

/** Una partida, sin nada de dibujo ni de DOM: se puede correr entera en una prueba. */
export class Run {
  readonly course: Course;
  time = 0;
  travel = 0;
  score = 0;
  zone = 0;
  alive = true;
  /** Angulo de la esfera; durante un salto ya es el de llegada. */
  angle = 0;
  /** Avance del salto, 0..1; -1 apoyada. */
  jump = -1;

  private nextGate = 0;
  private jumpQueued = -1;
  private readonly listener: RunListener | null;

  constructor(seed: number, listener: RunListener | null = null) {
    this.course = new Course(seed);
    this.listener = listener;
    this.course.ensure(VIEW_AHEAD);
  }

  get speed(): number {
    return speedAt(this.time);
  }

  /** Posicion sobre la linea que cruza el tunel: +orbita = apoyada, -orbita = recien despegada del lado opuesto. */
  get radial(): number {
    return this.jump < 0 ? ORBIT_RADIUS : ORBIT_RADIUS * (2 * this.jump - 1);
  }

  /** Avanza `dt` segundos. `steer` va de -1 a 1. */
  advance(dt: number, steer: number, jump: boolean): void {
    if (jump) this.jumpQueued = JUMP_BUFFER;
    const steps = Math.max(1, Math.ceil(dt / MAX_STEP));
    for (let i = 0; i < steps && this.alive; i++) this.step(dt / steps, steer);
    this.course.prune(this.travel - KEEP_BEHIND);
    this.course.ensure(this.travel + VIEW_AHEAD);
  }

  private step(dt: number, steer: number): void {
    this.time += dt;
    this.travel = distanceAt(this.time);
    this.angle += steer * TURN_SPEED * dt;

    if (this.jump >= 0) {
      this.jump += dt / JUMP_TIME;
      if (this.jump >= 1) this.jump = -1;
    }
    if (this.jumpQueued > 0) {
      if (this.jump < 0) {
        this.jumpQueued = -1;
        this.jump = 0;
        this.angle += Math.PI;
        this.listener?.onJump();
      } else this.jumpQueued -= dt;
    }

    for (const mark of this.course.zones) {
      if (mark.zone > this.zone && this.travel >= mark.s) {
        this.zone = mark.zone;
        this.listener?.onZone(mark.zone);
      }
    }
    this.collectOrbs();
    this.crossGates();
  }

  private collectOrbs(): void {
    for (const orb of this.course.orbs) {
      if (orb.s > this.travel + 0.6) break;
      if (orb.taken || orb.s < this.travel - 0.6) continue;
      if (this.jump >= 0 && this.jump < JUMP_GRACE) continue;
      if (Math.abs(angleDelta(this.angle, orb.angle)) > ORB_CATCH_ANGLE) continue;
      orb.taken = true;
      this.score += POINTS_ORB;
      this.listener?.onOrb(orb);
    }
  }

  private crossGates(): void {
    for (const gate of this.course.gates) {
      if (gate.index < this.nextGate) continue;
      if (gate.s > this.travel) break;
      this.nextGate = gate.index + 1;
      const eye = this.jump >= 0 && Math.abs(this.radial) < EYE_RADIUS;
      if (!eye && !this.clears(gate)) {
        this.alive = false;
        this.listener?.onCrash(gate);
        return;
      }
      this.score += POINTS_GATE + (eye ? POINTS_EYE : 0);
      this.listener?.onGate(gate, eye);
    }
  }

  private clears(gate: Gate): boolean {
    if (this.jump < 0) return fits(gate, this.angle, this.time) !== null;
    if (this.jump <= JUMP_GRACE && fits(gate, this.angle + Math.PI, this.time)) return true;
    return this.jump >= 1 - JUMP_GRACE && fits(gate, this.angle, this.time) !== null;
  }
}
