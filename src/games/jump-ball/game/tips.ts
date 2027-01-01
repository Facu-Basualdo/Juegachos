import type { Course } from "./Course";
import type { TileKind } from "./course.types";

const KEY = "jump-ball:tips";
/** Cada explicacion se muestra en las primeras partidas y despues no molesta mas. */
const TIMES = 3;
const TEXT: Partial<Record<TileKind, string>> = {
  hongo: "Hongo: salto largo",
  laja: "Lajas: caen de a dos, andá cruzando",
  balsa: "Balsa: va y viene por la soga",
  zarza: "Zarza: no la pises",
};

function readSeen(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

/** Avisa que hace cada baldosa especial un rato antes de pisar la primera. */
export class Tips {
  private readonly seen = readSeen();
  private readonly shown = new Set<TileKind>();

  /** El aviso que corresponde al pisar la fila `index`, o null. */
  next(course: Course, index: number): string | null {
    for (const tile of course.row(index + 4)?.tiles ?? []) {
      const text = TEXT[tile.kind];
      if (!text || this.shown.has(tile.kind)) continue;
      this.shown.add(tile.kind);
      const times = this.seen[tile.kind] ?? 0;
      if (times >= TIMES) continue;
      this.seen[tile.kind] = times + 1;
      localStorage.setItem(KEY, JSON.stringify(this.seen));
      return text;
    }
    return null;
  }

  restart(): void {
    this.shown.clear();
  }
}
