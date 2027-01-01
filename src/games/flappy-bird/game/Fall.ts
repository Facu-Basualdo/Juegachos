import { BIRD_RADIUS, FLOOR_Y, GRAVITY } from "./constants";

/** La caida despues del choque: rebota para atras, gira, pica en el suelo y queda. */
export class Fall {
  x = 0;
  y = 0;
  spin = 0;
  private vx = 0;
  private vy = 0;
  private turn = 0;
  landed = false;

  start(y: number, onFloor: boolean): void {
    this.x = 0;
    this.y = y;
    this.spin = 0;
    this.landed = false;
    this.vx = onFloor ? 40 : -95;
    this.vy = onFloor ? -330 : -300;
    this.turn = onFloor ? 7 : -8.5;
  }

  /** Devuelve true en el momento en que pica contra el suelo. */
  update(dt: number): boolean {
    if (this.landed) {
      // Termina de acomodarse, apenas de costado.
      const rest = Math.round(this.spin / 6.2832) * 6.2832 + 0.18;
      this.spin += (rest - this.spin) * (1 - Math.exp(-12 * dt));
      return false;
    }
    this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.spin += this.turn * dt;
    const floor = FLOOR_Y - BIRD_RADIUS + 5;
    if (this.y < floor || this.vy < 0) return false;
    this.y = floor;
    if (this.vy < 260) this.landed = true;
    else {
      this.vy *= -0.3;
      this.vx *= 0.5;
      this.turn *= 0.4;
    }
    return true;
  }
}
