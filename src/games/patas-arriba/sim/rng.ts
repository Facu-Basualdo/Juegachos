/** PRNG sembrable (mulberry32), solo con enteros de 32 bits. */
export class Rng {
  private a = 1;

  reset(seed: number): void {
    this.a = seed >>> 0;
  }

  private next(): number {
    this.a = (this.a + 0x6d2b79f5) | 0;
    let t = Math.imul(this.a ^ (this.a >>> 15), 1 | this.a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  }

  /** Entero en [0, n). */
  int(n: number): number {
    return this.next() % n;
  }
}

/** Hash de 32 bits (djb2) para la semilla de la sala. */
export function hashStr(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h >>> 0;
}
