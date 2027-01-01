import type { Group } from "three";

const GRAVITY = 78;
const RAISE_SPEED = 26;
const BOUNCE = 0.2;
const TILT = 0.028;
const SHAKE = 0.46;

type Phase = "rest" | "lift" | "drag" | "raise" | "travel" | "fall" | "refuse";

/**
 * El cuerpo de un disco: sube por la varilla, viaja en arco y cae con gravedad. Es solo
 * imagen: el juego ya resolvió la jugada, así que cualquier orden nueva puede llegar en el
 * medio y se retoma desde donde esté, sin esperar a que termine la anterior.
 */
export class DiscMotion {
  phase: Phase = "rest";
  private x = 0;
  private y = 0;
  private tx = 0;
  private ty = 0;
  private clear = 0;
  private fromX = 0;
  private fromY = 0;
  private t = 0;
  private dur = 0.2;
  private vy = 0;
  private bounced = false;
  private tilt = 0;
  private shake = 0;
  private nudge = 0;

  readonly size: number;
  private readonly body: Group;
  private readonly onLand: (size: number, speed: number, x: number, y: number) => void;

  constructor(size: number, body: Group, onLand: (size: number, speed: number, x: number, y: number) => void) {
    this.size = size;
    this.body = body;
    this.onLand = onLand;
  }

  /** Coloca el disco sin animar. */
  place(x: number, y: number): void {
    this.x = this.tx = x;
    this.y = this.ty = y;
    this.phase = "rest";
    this.tilt = this.shake = this.nudge = 0;
    this.apply();
  }

  lift(x: number, y: number): void {
    this.tx = x;
    this.ty = y;
    this.clear = y;
    this.shake = 0;
    this.phase = "lift";
  }

  /** Corre el punto donde flota (se asoma hacia la varilla señalada). */
  lean(x: number): void {
    if (this.phase === "lift") this.tx = x;
  }

  dragTo(x: number, y: number): void {
    this.tx = x;
    this.ty = Math.max(y, this.clear);
    this.phase = "drag";
  }

  /** Suelta el disco en (x, y); `clear` es la altura que libra las varillas. */
  send(x: number, y: number, clear: number): void {
    this.tx = x;
    this.ty = y;
    this.clear = clear;
    this.vy = 0;
    this.shake = 0;
    this.bounced = false;
    const near = Math.abs(x - this.x) < 0.3;
    if (near) this.phase = "fall";
    else if (this.y < clear - 0.25) this.phase = "raise";
    else this.startTravel();
  }

  /**
   * La mano prueba y se arrepiente: se sacude arriba y vuelve a caer. Sube igual aunque el
   * toque haya sido tan rápido que no llegó a levantarse; si no, la negativa no se ve.
   */
  refuse(): void {
    this.shake = SHAKE;
    this.phase = "refuse";
  }

  /** El disco que no deja entrar al otro también acusa el golpe. */
  bump(): void {
    this.nudge = 0.24;
  }

  private startTravel(): void {
    this.fromX = this.x;
    this.fromY = this.y;
    this.t = 0;
    this.dur = 0.13 + Math.abs(this.tx - this.x) * 0.022;
    this.phase = "travel";
  }

  update(dt: number): void {
    const px = this.x;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (this.nudge > 0) this.nudge = Math.max(0, this.nudge - dt);

    switch (this.phase) {
      case "lift":
      case "drag": {
        const k = 1 - Math.exp(-(this.phase === "drag" ? 30 : 17) * dt);
        this.x += (this.tx - this.x) * k;
        this.y += (this.ty - this.y) * k;
        break;
      }
      case "refuse":
        this.y += (this.clear - this.y) * (1 - Math.exp(-22 * dt));
        this.x += (this.tx - this.x) * (1 - Math.exp(-22 * dt));
        if (this.shake <= 0) this.phase = "fall";
        break;
      case "raise":
        this.y = Math.min(this.clear, this.y + RAISE_SPEED * dt);
        if (this.y >= this.clear) this.startTravel();
        break;
      case "travel": {
        this.t = Math.min(1, this.t + dt / this.dur);
        const e = this.t * this.t * (3 - 2 * this.t);
        this.x = this.fromX + (this.tx - this.fromX) * e;
        this.y = this.fromY + (this.clear - this.fromY) * e + Math.sin(this.t * Math.PI) * (0.2 + this.dur * 1.5);
        if (this.t >= 1) this.phase = "fall";
        break;
      }
      case "fall":
        this.x += (this.tx - this.x) * (1 - Math.exp(-40 * dt));
        this.vy += GRAVITY * dt;
        this.y -= this.vy * dt;
        if (this.y <= this.ty) {
          this.y = this.ty;
          if (!this.bounced) this.onLand(this.size, this.vy, this.tx, this.ty);
          if (!this.bounced && this.vy > 5) {
            this.bounced = true;
            this.vy *= -BOUNCE;
          } else {
            this.x = this.tx;
            this.phase = "rest";
          }
        }
        break;
      case "rest":
        break;
    }

    const vx = dt > 0 ? (this.x - px) / dt : 0;
    const goal = this.phase === "rest" || this.phase === "fall" ? 0 : Math.max(-0.3, Math.min(0.3, -vx * TILT));
    this.tilt += (goal - this.tilt) * (1 - Math.exp(-16 * dt));
    this.apply();
  }

  private apply(): void {
    const s = this.shake > 0 ? Math.sin((SHAKE - this.shake) * 41) * 0.3 * Math.min(1, this.shake * 5) : 0;
    const n = this.nudge > 0 ? Math.sin(this.nudge * 70) * 0.045 * (this.nudge / 0.24) : 0;
    this.body.position.set(this.x + s + n, this.y, 0);
    this.body.rotation.z = this.tilt + s * 0.35;
  }
}
