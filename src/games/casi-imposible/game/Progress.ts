import { PROGRESS_KEY } from "./constants";
import { encodeRun } from "./score";

interface Saved {
  /** Menos muertes con las que se paso cada nivel, en orden (el largo = niveles pasados). */
  best: number[];
  /** Muertes de toda la vida, para el cartel de inicio. */
  deaths: number;
  /** Ultimo puntaje que se mostro en el ranking. */
  ranked: number;
}

/**
 * El avance de la campaña, en `localStorage`. Los niveles se pasan en orden y cada uno
 * se puede volver a jugar para bajarle las muertes.
 */
export class Progress {
  private data: Saved = { best: [], deaths: 0, ranked: 0 };
  private readonly total: number;

  constructor(total: number) {
    this.total = total;
    try {
      const raw = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "null") as Partial<Saved> | null;
      if (raw && Array.isArray(raw.best)) {
        this.data = {
          best: raw.best.filter((n) => Number.isFinite(n) && n >= 0).slice(0, total),
          deaths: Number(raw.deaths) || 0,
          ranked: Number(raw.ranked) || 0,
        };
      }
    } catch {
      // Guardado roto: se empieza de cero.
    }
  }

  get done(): number {
    return this.data.best.length;
  }

  /** Nivel (0-based) por el que sigue la campaña. */
  get current(): number {
    return Math.min(this.done, this.total - 1);
  }

  get lifetimeDeaths(): number {
    return this.data.deaths;
  }

  get score(): number {
    return encodeRun(this.done, this.data.best.reduce((a, b) => a + b, 0));
  }

  /** Hay una marca mejor que la ultima que se mando al ranking. */
  get unranked(): boolean {
    return this.score > this.data.ranked;
  }

  bestOf(i: number): number | null {
    return this.data.best[i] ?? null;
  }

  markRanked(): void {
    this.data.ranked = this.score;
    this.save();
  }

  addDeath(): void {
    this.data.deaths++;
    this.save();
  }

  clear(i: number, deaths: number): void {
    if (i === this.data.best.length) this.data.best.push(deaths);
    else if (i < this.data.best.length) this.data.best[i] = Math.min(this.data.best[i], deaths);
    this.save();
  }

  private save(): void {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.data));
    } catch {
      // Sin localStorage se juega igual, solo no se guarda.
    }
  }
}
