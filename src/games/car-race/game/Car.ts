import {
  BOOST_ACCEL,
  BOOST_DURATION,
  BOOST_MAX_BONUS,
  BRAKE_DECEL,
  DRAFT_ACCEL,
  DRAFT_TOP_BONUS,
  DRIFT_BITE,
  DRIFT_ENGINE,
  DRIFT_EXIT_KEEP,
  DRIFT_EXIT_TIME,
  DRIFT_KEEP_SPEED,
  DRIFT_LEVELS,
  DRIFT_MIN_SPEED,
  DRIFT_SCRUB,
  DRIFT_SLIP_EASE,
  DRIFT_SLIP_LOOSE,
  DRIFT_SLIP_NEUTRAL,
  DRIFT_SLIP_TIGHT,
  DRIFT_TOP,
  ENGINE_ACCEL,
  GRIP_ON,
  GRIP_SPEED_FALLOFF,
  MAX_REVERSE,
  MAX_SPEED,
  OVERSPEED_DECAY,
  ROLL_DRAG,
  STEER_EASE,
  TURBO_ACCEL,
  TURBO_BONUS,
  TURBO_TIME,
  TURN_FULL_SPEED,
  TURN_RATE,
  wrapAngle,
} from "./constants";

export interface CarInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
}

/**
 * Auto propio, con dos maneras de doblar:
 *
 * - **Agarre** (siempre): la velocidad es un vector que se descompone en avance y
 *   lateral, y las gomas se comen el lateral. Limpio, pero doblar a fondo cuesta
 *   velocidad.
 * - **Derrape** (boton + volante): la cola se suelta y se pasa a controlar el ANGULO
 *   DE DERIVA; la trayectoria gira en proporcion a ese angulo y casi no se pierde
 *   velocidad. Lo que doblo la trayectoria carga el mini turbo, que sale al soltar.
 *
 * No conoce la pista ni a los rivales: las paredes y el rebufo entran por
 * `RaceSim`. `step` recibe siempre el paso fijo.
 */
export class Car {
  x = 0;
  y = 0;
  angle = 0;
  vx = 0;
  vy = 0;
  /** Velocidad de avance con signo. */
  speed = 0;
  /** Magnitud del componente lateral (marcas, humo, chirrido). */
  slip = 0;
  /** Volante suavizado, de -1 (izquierda) a 1 (derecha). */
  steer = 0;
  braking = false;

  /** Sentido del derrape en curso: -1, 1, o 0 si no derrapa. */
  driftDir = 0;
  /** Radianes doblados en este derrape. */
  charge = 0;
  /** Nivel de turbo cargado: 0 (nada) a 3. */
  level = 0;
  private driftSlip = 0;
  private exitTimer = 0;
  /** El boton tiene que soltarse antes de arrancar otro derrape. */
  private needRelease = false;

  boostTimer = 0;
  private boostBonus = 0;
  private boostAccel = 0;

  reset(x: number, y: number, angle: number): void {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.vx = this.vy = this.speed = this.slip = this.steer = 0;
    this.braking = false;
    this.driftDir = this.charge = this.level = this.driftSlip = this.exitTimer = 0;
    this.needRelease = false;
    this.boostTimer = this.boostBonus = this.boostAccel = 0;
  }

  get boosting(): boolean {
    return this.boostTimer > 0;
  }

  get drifting(): boolean {
    return this.driftDir !== 0;
  }

  /** Carga del nivel en curso, de 0 a 3 con decimales (para la barra del HUD). */
  get chargeLevel(): number {
    let prev = 0;
    for (let i = 0; i < DRIFT_LEVELS.length; i++) {
      if (this.charge < DRIFT_LEVELS[i]) return i + (this.charge - prev) / (DRIFT_LEVELS[i] - prev);
      prev = DRIFT_LEVELS[i];
    }
    return DRIFT_LEVELS.length;
  }

  /** Flecha de turbo del piso: empuje sostenido, no un salto de velocidad. */
  applyBoost(): void {
    this.push(BOOST_MAX_BONUS, BOOST_DURATION, BOOST_ACCEL);
  }

  /** Un turbo nunca empeora el que ya esta corriendo. */
  private push(bonus: number, time: number, accel: number): void {
    if (this.boostTimer <= 0 || bonus >= this.boostBonus) {
      this.boostBonus = bonus;
      this.boostAccel = accel;
    }
    this.boostTimer = Math.max(this.boostTimer, time);
  }

  /** Rebote contra una superficie de normal (nx, ny) unitaria que apunta AL AUTO. */
  bounce(nx: number, ny: number, restitution: number): void {
    const vn = this.vx * nx + this.vy * ny;
    if (vn >= 0) return; // ya se aleja
    const j = (1 + restitution) * vn;
    this.vx -= j * nx;
    this.vy -= j * ny;
  }

  /** Golpe: se pierde el derrape con toda su carga. */
  breakDrift(): void {
    if (this.driftDir === 0) return;
    this.driftDir = this.charge = this.level = 0;
    this.needRelease = true;
  }

  /**
   * Avanza un paso fijo. `draft` es el rebufo de 0 a 1.
   * Devuelve el nivel de turbo soltado en este paso (0 = ninguno).
   */
  step(dt: number, input: CarInput, draft: number): number {
    if (this.boostTimer > 0) this.boostTimer -= dt;
    if (this.exitTimer > 0) this.exitTimer -= dt;
    const raw = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    this.steer += (raw - this.steer) * (1 - Math.exp(-STEER_EASE * dt));
    this.braking = input.down;
    if (!input.drift) this.needRelease = false;

    let fired = 0;
    if (this.driftDir === 0) {
      if (input.drift && !this.needRelease && raw !== 0 && this.speed > DRIFT_MIN_SPEED) this.startDrift(raw);
    } else if (!input.drift) {
      fired = this.releaseDrift();
    } else if (this.speed < DRIFT_KEEP_SPEED) {
      this.breakDrift();
    }

    if (this.driftDir !== 0) this.stepDrift(dt, input, draft);
    else this.stepGrip(dt, input, draft);

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    return fired;
  }

  private startDrift(dir: number): void {
    this.driftDir = dir;
    this.charge = 0;
    this.level = 0;
    // Arranca del angulo que el auto ya traia: el morro no pega ningun salto.
    this.driftSlip = wrapAngle(this.angle - Math.atan2(this.vy, this.vx)) * dir;
  }

  private releaseDrift(): number {
    const level = this.level;
    this.driftDir = this.charge = this.level = 0;
    this.exitTimer = DRIFT_EXIT_TIME;
    if (level > 0) this.push(TURBO_BONUS[level - 1], TURBO_TIME[level - 1], TURBO_ACCEL);
    return level;
  }

  /** Motor, turbo, rebufo, rozamiento y tope, comunes a las dos maneras de doblar. */
  private drive(v: number, dt: number, input: CarInput, draft: number, engine: number, top: number): number {
    const draftTop = DRAFT_TOP_BONUS * draft;
    let max = MAX_SPEED * top + draftTop;
    let accel = input.up ? ENGINE_ACCEL * engine + DRAFT_ACCEL * draft : 0;
    if (this.boostTimer > 0) {
      max += this.boostBonus;
      if (v >= 0) accel += this.boostAccel;
    }
    // El motor empuja hasta el tope y ni un px/s mas. Pasado de tope (se corto el
    // turbo) la velocidad vuelve sola de a poco, sin un escalon.
    if (v < max) v = Math.min(max, v + accel * dt - v * ROLL_DRAG * dt);
    else v = max + (v - max) * Math.exp(-OVERSPEED_DECAY * dt);
    if (input.down && !input.up) v -= (v > 0 ? BRAKE_DECEL : ENGINE_ACCEL * 0.6) * dt;
    return Math.max(-MAX_REVERSE, v);
  }

  private stepGrip(dt: number, input: CarInput, draft: number): void {
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    let vf = this.vx * cos + this.vy * sin;
    let vl = -this.vx * sin + this.vy * cos;

    vf = this.drive(vf, dt, input, draft, 1, 1);
    if (!input.up && !input.down && Math.abs(vf) < 4 && Math.abs(vl) < 4) vf = vl = 0;

    const speedFrac = Math.min(1, Math.abs(vf) / MAX_SPEED);
    const grip = GRIP_ON * (1 - GRIP_SPEED_FALLOFF * speedFrac);
    const before = vl;
    vl *= Math.exp(-grip * dt);
    // Saliendo de un derrape, lo lateral se convierte en avance en vez de perderse.
    if (this.exitTimer > 0 && vf > 0) {
      vf = Math.sqrt(vf * vf + DRIFT_EXIT_KEEP * (before * before - vl * vl));
    }

    this.vx = cos * vf - sin * vl;
    this.vy = sin * vf + cos * vl;
    this.speed = vf;
    this.slip = Math.abs(vl);

    if (Math.abs(vf) > 1) {
      const effect = Math.min(1, Math.abs(vf) / TURN_FULL_SPEED);
      this.angle += this.steer * Math.sign(vf) * TURN_RATE * effect * dt;
    }
  }

  private stepDrift(dt: number, input: CarInput, draft: number): void {
    let travel = Math.atan2(this.vy, this.vx);
    let v = Math.hypot(this.vx, this.vy);

    const into = this.steer * this.driftDir;
    const target =
      into >= 0
        ? DRIFT_SLIP_NEUTRAL + (DRIFT_SLIP_TIGHT - DRIFT_SLIP_NEUTRAL) * into
        : DRIFT_SLIP_NEUTRAL + (DRIFT_SLIP_NEUTRAL - DRIFT_SLIP_LOOSE) * into;
    this.driftSlip += (target - this.driftSlip) * (1 - Math.exp(-DRIFT_SLIP_EASE * dt));

    const s = Math.sin(this.driftSlip);
    v = this.drive(v, dt, input, draft, DRIFT_ENGINE, DRIFT_TOP);
    v -= v * DRIFT_SCRUB * Math.abs(s) * dt;
    const turned = DRIFT_BITE * s * dt;
    travel += this.driftDir * turned;

    if (turned > 0) {
      this.charge = Math.min(DRIFT_LEVELS[2], this.charge + turned);
      this.level = 0;
      for (const need of DRIFT_LEVELS) if (this.charge >= need) this.level++;
    }

    this.angle = travel + this.driftDir * this.driftSlip;
    this.vx = Math.cos(travel) * v;
    this.vy = Math.sin(travel) * v;
    this.speed = v * Math.cos(this.driftSlip);
    this.slip = v * Math.abs(s);
  }
}
