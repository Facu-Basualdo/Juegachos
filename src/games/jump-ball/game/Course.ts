import { GEM_Y, LANE_X, LOAD_LANDING, STEER_SPEED, STEP_X, UNLOCK } from "./constants";
import { tileX, type Gem, type Row, type Tile, type TileKind } from "./course.types";
import { difficultyAt, distanceAt, hopTime, loadLimit } from "./pace";
import * as P from "./patterns";
import type { Pattern, RowSpec, TileSpec } from "./patterns";
import { Rng } from "./rng";

interface Option {
  name: string;
  make: Pattern;
  /** Peso al principio y a dificultad maxima. */
  w0: number;
  w1: number;
  needs?: TileKind;
}

const OPTIONS: Option[] = [
  { name: "sendero", make: P.sendero, w0: 3, w1: 1.4 },
  { name: "curva", make: P.curva, w0: 2, w1: 1.2 },
  { name: "zigzag", make: P.zigzag, w0: 1, w1: 1.5 },
  { name: "bifurcacion", make: P.bifurcacion, w0: 4, w1: 3.6 },
  { name: "galope", make: P.galope, w0: 1.5, w1: 1.5 },
  { name: "campo", make: P.campo, w0: 3.5, w1: 3.2 },
  { name: "hongos", make: P.hongoCadena, w0: 1.5, w1: 1.6, needs: "hongo" },
  { name: "desvio", make: P.hongoDesvio, w0: 2.4, w1: 2.4, needs: "hongo" },
  { name: "lajas", make: P.lajasLargo, w0: 1.8, w1: 2.1, needs: "laja" },
  { name: "balsas", make: P.balsas, w0: 2, w1: 2.6, needs: "balsa" },
  { name: "zarzal", make: P.zarzal, w0: 2, w1: 2.6, needs: "zarza" },
];

/** La presentacion facil de cada especial, en orden. */
const LESSONS: { kind: TileKind; at: number; make: Pattern }[] = [
  { kind: "hongo", at: UNLOCK.hongo, make: P.hongoFacil },
  { kind: "laja", at: UNLOCK.laja, make: P.lajasFacil },
  { kind: "balsa", at: UNLOCK.balsa, make: P.balsasFacil },
  { kind: "zarza", at: UNLOCK.zarza, make: P.zarzasFacil },
];

const ATTEMPTS = 14;
/** Filas que se guardan detras de la bola (para dibujarlas mientras pasan). */
const KEEP_BEHIND = 6;

/** Cuantas filas avanza el salto que sale de esta isla. */
export function rowsPerHop(tile: Tile): number {
  return tile.kind === "hongo" ? 2 : 1;
}

/**
 * Parte del salto (0..1) que consume cruzar de `a` a `b` a fondo, aterrizando comodo
 * y no en el borde. Infinito si ese salto no se puede hacer.
 */
export function hopLoad(a: Tile, ta: number, b: Tile, tb: number): number {
  if (b.kind === "zarza") return Infinity;
  if (a.column >= 0 && a.column === b.column) return Infinity;
  const dx = Math.abs(tileX(b, tb) - tileX(a, ta)) - b.half * LOAD_LANDING;
  return Math.max(0, dx) / (STEER_SPEED * (tb - ta));
}

/**
 * El recorrido, fila por fila y a partir de una semilla. Encadena patrones
 * (`patterns.ts`) y no acepta ninguno sin comprobarlo: desde CADA isla que se pueda
 * pisar tiene que salir al menos un salto que entre en `loadLimit` a la velocidad de ese
 * momento. No hay callejones sin salida, ni siquiera en la ruta dificil.
 */
export class Course {
  /** Filas vivas, en orden. `rows[0].index` no es 0 una vez que se podan. */
  readonly rows: Row[] = [];
  private readonly rng: Rng;
  private readonly known = new Set<TileKind>();
  private last = "";
  private sinceRest = 0;

  constructor(seed: number) {
    this.rng = new Rng(seed);
    // La largada ocupa los tres carriles: nadie pierde por donde tenia el mouse o el
    // dedo cuando termino la cuenta regresiva.
    const side: TileSpec[] = [-LANE_X, LANE_X].map((x) => ({ kind: "isla", x, half: 1.32 }));
    const starts: TileSpec[][] = [
      [{ kind: "isla", x: 0, half: 1.6 }],
      [{ kind: "isla", x: 0, half: 1.32 }, ...side],
      [{ kind: "isla", x: 0, half: 1.32, gem: true }, ...side],
      [{ kind: "isla", x: 0, half: 1.6, gem: true }],
    ];
    let t = 0;
    starts.forEach((tiles, i) => {
      if (i > 0) t += hopTime(t);
      this.rows.push(this.build({ beats: 1, tiles }, i, t, "largada"));
    });
    this.ensure(12);
  }

  row(index: number): Row | undefined {
    return this.rows[index - this.rows[0].index];
  }

  /** Genera hasta cubrir el segundo `t`. */
  ensure(t: number): void {
    while (this.tail().t < t) this.append();
  }

  /** Olvida las filas que ya quedaron atras de `index`. */
  prune(index: number): void {
    const drop = index - KEEP_BEHIND - this.rows[0].index;
    if (drop > 12) this.rows.splice(0, drop);
  }

  private tail(): Row {
    return this.rows[this.rows.length - 1];
  }

  private append(): void {
    const t = this.tail().t;
    const d = difficultyAt(t);

    const lesson = LESSONS.find((l) => t >= l.at && !this.known.has(l.kind));
    if (lesson && this.try(lesson.make, `presenta ${lesson.kind}`, t, d)) {
      this.known.add(lesson.kind);
      this.last = "";
      return;
    }
    // Un descanso cada tanto: mas seguido al principio.
    if (this.sinceRest >= 3 + Math.round(2 * d) && this.try(P.respiro, "respiro", t, d)) {
      this.sinceRest = 0;
      return;
    }
    const option = this.choose(d);
    if (this.try(option.make, option.name, t, d)) {
      this.last = option.name;
      this.sinceRest++;
      return;
    }
    this.try(P.puente, "puente", t, d, true);
  }

  private choose(d: number): Option {
    let total = 0;
    const weight = (o: Option): number =>
      o.name === this.last || (o.needs && !this.known.has(o.needs)) ? 0 : o.w0 + (o.w1 - o.w0) * d;
    for (const o of OPTIONS) total += weight(o);
    let r = this.rng.next() * total;
    for (const o of OPTIONS) {
      r -= weight(o);
      if (r < 0) return o;
    }
    return OPTIONS[0];
  }

  /** Agrega un patron si pasa la comprobacion; si no, prueba otra tirada. */
  private try(make: Pattern, name: string, t: number, d: number, force = false): boolean {
    const from = this.tail();
    const reach = Math.floor((loadLimit(t) * STEER_SPEED * hopTime(t) + 0.3) / STEP_X);
    for (let i = 0; i < ATTEMPTS; i++) {
      const specs = make({ rng: this.rng, d, reach, x0: from.tiles[0].x, known: this.known });
      const rows = this.schedule(specs, from, name);
      if (force || this.passable(from, rows)) {
        this.rows.push(...rows);
        return true;
      }
    }
    return false;
  }

  private schedule(specs: RowSpec[], from: Row, name: string): Row[] {
    const rows: Row[] = [];
    let t = from.t;
    for (let i = 0; i < specs.length; i++) {
      t += specs[i].beats * hopTime(t);
      const row = this.build(specs[i], from.index + 1 + i, t, name);
      const arc = specs[i].arc;
      if (arc) {
        const t0 = rows[i - 2].t;
        for (const p of [0.28, 0.5, 0.72]) {
          row.gems.push({
            t: t0 + (t - t0) * p,
            x: arc.from + (arc.to - arc.from) * p,
            y: P.arcHeight(p),
            tile: null,
            taken: false,
          });
        }
      }
      rows.push(row);
    }
    return rows;
  }

  private build(spec: RowSpec, index: number, t: number, pattern: string): Row {
    const gems: Gem[] = [];
    const tiles = spec.tiles.map((s): Tile => {
      const tile: Tile = {
        kind: s.kind,
        x: s.x,
        half: s.half,
        amp: s.amp ?? 0,
        omega: s.omega ?? 0,
        phase: s.phase ?? 0,
        column: s.column ?? -1,
        look: this.rng.next(),
        landedAt: -1,
        brokenAt: -1,
      };
      if (s.gem) gems.push({ t, x: 0, y: GEM_Y, tile, taken: false });
      return tile;
    });
    return { index, t, z: distanceAt(t), tiles, gems, pattern };
  }

  /** Desde cada isla pisable (menos la ultima) hay un salto comodo hacia adelante. */
  private passable(from: Row, rows: Row[]): boolean {
    const at = (i: number): Row | undefined => (i === 0 ? from : rows[i - 1]);
    for (let i = 0; i < rows.length; i++) {
      const here = at(i)!;
      for (const a of here.tiles) {
        if (a.kind === "zarza") continue;
        const next = at(i + rowsPerHop(a));
        if (!next) return false;
        const limit = loadLimit(here.t);
        if (!next.tiles.some((b) => hopLoad(a, here.t, b, next.t) <= limit)) return false;
      }
    }
    return true;
  }
}
