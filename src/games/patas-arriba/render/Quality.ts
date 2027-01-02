/**
 * Calidad automatica. Mide cuanto tarda cada cuadro y, si el equipo no llega a 60,
 * baja de a un escalon: primero particulas y brillo, despues hileras del fondo, y al
 * final la resolucion. La simulacion no se entera: corre aparte y siempre igual.
 */
const LEVELS = [
  { ambient: true, layers: 3, trail: 56, resolution: 1 },
  { ambient: false, layers: 3, trail: 32, resolution: 1 },
  { ambient: false, layers: 2, trail: 24, resolution: 1 },
  { ambient: false, layers: 1, trail: 24, resolution: 0.75 },
  { ambient: false, layers: 1, trail: 16, resolution: 0.5 },
];

/** Cuadros por medicion y promedio (ms) a partir del cual se considera que no llega. */
const WINDOW = 45;
const SLOW_MS = 19.5;

export class Quality {
  level = 0;
  /** Se llama cuando cambia la resolucion interna. */
  onResolution: () => void = () => {};
  private sum = 0;
  private count = 0;
  private slow = 0;
  private lastAvg = 0;
  private useless = 0;
  private locked = false;

  get ambient(): boolean {
    return LEVELS[this.level].ambient;
  }
  get layers(): number {
    return LEVELS[this.level].layers;
  }
  get trail(): number {
    return LEVELS[this.level].trail;
  }
  get resolution(): number {
    return LEVELS[this.level].resolution;
  }

  /** `ms` = tiempo desde el cuadro anterior. Solo se mide mientras se juega. */
  frame(ms: number): void {
    if (this.locked || ms > 250) return;
    this.sum += ms;
    if (++this.count < WINDOW) return;
    const avg = this.sum / this.count;
    this.sum = 0;
    this.count = 0;
    if (avg <= SLOW_MS) {
      this.slow = 0;
      return;
    }
    // Dos mediciones lentas seguidas: una sola puede ser cualquier cosa.
    if (++this.slow < 2) return;
    this.slow = 0;
    if (this.lastAvg > 0 && avg > this.lastAvg * 0.93) this.useless++;
    this.lastAvg = avg;
    // Bajar no sirvio de nada dos veces: la pantalla esta limitada (ahorro de
    // bateria a 30 Hz, por ejemplo). Se vuelve a lo lindo y no se toca mas.
    if (this.useless >= 2) {
      this.locked = true;
      this.set(0);
      return;
    }
    if (this.level < LEVELS.length - 1) this.set(this.level + 1);
    else this.locked = true;
  }

  private set(level: number): void {
    const before = this.resolution;
    this.level = level;
    if (this.resolution !== before) this.onResolution();
  }
}
