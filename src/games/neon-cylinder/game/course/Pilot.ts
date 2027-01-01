import { JUMP_TIME, TURN_SPEED } from "../constants";
import { angleDelta } from "../mathUtils";
import type { Run } from "./Run";

export interface PilotSkill {
  /** Demora en arrancar cada maniobra despues de pasar un disco (s), y su desparejo. */
  react: number;
  reactJitter: number;
  /** Error al apuntar (rad). */
  aim: number;
  /** Probabilidad de leer mal un disco y arrancar tarde. */
  lapse: number;
  /** Va a buscar los nucleos. */
  greedy: boolean;
}

/** El de la demo del inicio: no se equivoca casi nunca. */
export const DEMO_SKILL: PilotSkill = { react: 0.1, reactJitter: 0.02, aim: 0.05, lapse: 0, greedy: true };

/**
 * Piloto automatico con limites humanos: recien empieza a moverse `react` segundos despues
 * de pasar el disco anterior, apunta con error y a veces se distrae. Lo usan la demo de la
 * pantalla de inicio y las pruebas del generador.
 */
export class Pilot {
  steer = 0;
  jump = false;

  private readonly skill: PilotSkill;
  private readonly random: () => number;
  /** Hora de llegada de lo que esta persiguiendo: lo identifica. */
  private target = -1;
  private startAt = 0;
  private aimError = 0;
  private jumped = false;

  constructor(skill: PilotSkill, random: () => number = Math.random) {
    this.skill = skill;
    this.random = random;
  }

  /** Decide `steer` y `jump` para el proximo cuadro. */
  think(run: Run): void {
    this.steer = 0;
    this.jump = false;
    const gate = run.course.gates.find((g) => g.s > run.travel);
    if (!gate) return;
    const orb = this.skill.greedy ? run.course.orbs.find((o) => !o.taken && o.s > run.travel) : undefined;
    const orbFirst = orb !== undefined && orb.s <= gate.s;
    const time = orbFirst ? orb.time : gate.time;
    if (time !== this.target) {
      this.target = time;
      this.jumped = false;
      const late = this.random() < this.skill.lapse ? 0.22 : 0;
      this.startAt = run.time + Math.max(0.06, this.skill.react + this.gauss() * this.skill.reactJitter + late);
      this.aimError = this.gauss() * this.skill.aim;
    }
    if (run.time < this.startAt) return;

    let turn = Infinity;
    let viaJump = false;
    const consider = (center: number): void => {
      const direct = angleDelta(run.angle, center + this.aimError);
      if (Math.abs(direct) < Math.abs(turn)) [turn, viaJump] = [direct, false];
      const across = angleDelta(run.angle + Math.PI, center + this.aimError);
      const cost = Math.abs(across) + JUMP_TIME * TURN_SPEED;
      if (!this.jumped && cost < Math.abs(turn) - 0.3) [turn, viaJump] = [across, true];
    };
    if (orbFirst) consider(orb.angle);
    else for (const o of gate.openings) if (!o.prize) consider(o.center);
    if (viaJump) {
      this.jump = true;
      this.jumped = true;
    }
    this.steer = Math.abs(turn) < 0.05 ? 0 : Math.sign(turn);
  }

  private gauss(): number {
    return Math.sqrt(-2 * Math.log(1 - this.random())) * Math.cos(2 * Math.PI * this.random());
  }
}
