/**
 * Particulas en arreglos tipados de tamano fijo: nunca se crea un objeto durante la
 * partida. Si se llena, la mas vieja deja su lugar.
 */
const MAX = 180;

export const P_PUFF = 0;
export const P_SPARK = 1;
export const P_MOTE = 2;

export class Particles {
  readonly max = MAX;
  readonly x = new Float32Array(MAX);
  readonly y = new Float32Array(MAX);
  readonly vx = new Float32Array(MAX);
  readonly vy = new Float32Array(MAX);
  readonly size = new Float32Array(MAX);
  readonly life = new Float32Array(MAX);
  readonly span = new Float32Array(MAX);
  readonly kind = new Uint8Array(MAX);
  readonly color = new Uint8Array(MAX);
  private next = 0;

  add(kind: number, x: number, y: number, vx: number, vy: number, size: number, span: number, color = 0): void {
    const i = this.next;
    this.next = (i + 1) % MAX;
    this.kind[i] = kind;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.size[i] = size;
    this.span[i] = span;
    this.life[i] = span;
    this.color[i] = color;
  }

  update(dt: number): void {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      const drag = this.kind[i] === P_MOTE ? 0 : Math.min(1, dt * 3.2);
      this.vx[i] -= this.vx[i] * drag;
      this.vy[i] -= this.vy[i] * drag;
    }
  }

  clear(): void {
    this.life.fill(0);
  }
}
