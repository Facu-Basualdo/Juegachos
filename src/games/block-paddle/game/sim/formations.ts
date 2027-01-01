import { COLS, ROWS } from "../constants";
import type { Rng } from "./rng";

/**
 * Formaciones de cada vitral. Un patron es una funcion pura que dice que tono de
 * vidrio va en cada celda (o -1 si es hueco); arriba de eso se reparten los tipos de
 * pieza segun la oleada. Todo es simetrico respecto de la columna central, como un
 * vitral de verdad.
 */

export const PANE = 0;
export const THICK = 1;
export const ROUNDEL = 2;
export const IRON = 3;
export type BlockKind = 0 | 1 | 2 | 3;

export interface Block {
  kind: BlockKind;
  hp: number;
  maxHp: number;
  /** Indice en la paleta del vitral (0..4). */
  tone: number;
  /** Corte de plomo y vetas propias, 0..1. */
  seed: number;
}

/** `a` = distancia a la columna central (0..4), `r` = fila, `R` = filas, `k` = variante al azar. */
type Pattern = (a: number, r: number, R: number, k: number) => number;

const PATTERNS: Pattern[] = [
  // Ojiva: arco apuntado en anillos.
  (a, r, R) => {
    const w = 4.7 * Math.sqrt(1 - ((R - 1 - r) / (R + 0.4)) ** 2);
    return a <= w ? Math.floor(Math.max(0, w - a) * 0.9) % 4 : -1;
  },
  // Roseton: anillos concentricos con un anillo de huecos.
  (a, r, R, k) => {
    const d = Math.hypot(a, (r - (R - 1) / 2) * (8 / R));
    if (d > 4.75) return -1;
    return Math.floor(d) === 2 - (k % 2) ? -1 : Math.floor(d + 0.35) % 5;
  },
  // Rombos.
  (a, r, _R, k) => {
    const m = (a + r + k) % 4;
    return m === 3 ? -1 : (a + Math.abs(r - 3)) % 3;
  },
  // Columnas, unidas arriba.
  (a, r, _R, k) => (r === 0 ? 4 : a % 2 === k % 2 ? (r + a) % 3 : -1),
  // Olas.
  (a, r, _R, k) => {
    const m = (r + Math.round(1.4 * Math.sin(a * 0.9 + k)) + 6) % 3;
    return m === 2 ? -1 : m + (r % 2) * 2;
  },
  // Cruz con halo.
  (a, r, R) => {
    const mid = Math.floor(R * 0.4);
    if (a === 0 || r === mid) return 0;
    const d = Math.hypot(a, (r - mid) * 0.8);
    if (d < 2) return 1;
    return d >= 2.4 && d < 3.7 ? 2 : -1;
  },
  // Espigas.
  (a, r, _R, k) => {
    const m = (r + (k % 2 ? a : 4 - a)) % 4;
    return m >= 3 ? -1 : m + 1;
  },
  // Almendra.
  (a, r, R) => {
    const w = 4.9 * Math.sin((Math.PI * (r + 0.7)) / (R + 0.4));
    return a <= w ? Math.floor(Math.max(0, w - a)) % 5 : -1;
  },
  // Marco con una pieza central adentro; abierto abajo.
  (a, r, R) => {
    if (r === R - 1 && a <= 1) return -1;
    if (a === 4 || r === 0 || r === R - 1) return 3;
    return a <= 1 && r >= 2 && r <= R - 3 ? a : a === 2 && r === Math.floor(R / 2) ? 2 : -1;
  },
  // Agujas que cuelgan.
  (a, r, R, k) => {
    const h = R - ((a * 3 + k) % 4) - (a % 2);
    return r < h ? (r + a) % 4 : -1;
  },
  // Sol: rayos desde arriba.
  (a, r) => {
    const d = Math.hypot(a, r * 0.75);
    if (d < 1.7) return 0;
    if (d < 2.3) return -1;
    return Math.floor((Math.atan2(a, r * 0.75 + 0.01) / (Math.PI / 2)) * 5) % 2 === 0 ? 1 : 3;
  },
  // Damero.
  (a, r, _R, k) => ((a + Math.floor(r / 2) + k) % 2 === 0 ? (r % 2) + 1 : r % 4 === 3 ? 4 : -1),
];

const idx = (c: number, r: number): number => r * COLS + c;
const MID = (COLS - 1) / 2;

export class FormationDeck {
  private bag: number[] = [];
  private readonly rng: Rng;

  constructor(rng: Rng) {
    this.rng = rng;
  }

  /** Arma el vitral de la oleada (desde 1) sobre `out` (COLS * ROWS). */
  deal(wave: number, out: (Block | null)[]): void {
    const { rng } = this;
    if (this.bag.length === 0) {
      this.bag = rng.shuffle(PATTERNS.map((_, i) => i));
      // La primera partida siempre abre con la ojiva: llena, legible y sin trampas.
      if (wave === 1) {
        this.bag = this.bag.filter((i) => i !== 0);
        this.bag.push(0);
      }
    }
    const pattern = PATTERNS[this.bag.pop()!];
    const rows = wave === 1 ? 5 : Math.min(ROWS - 1, 6 + Math.floor((wave - 1) / 3) + rng.int(2));
    const k = rng.int(4);
    const thickChance = Math.min(0.5, (wave - 1) * 0.09);
    const thickTone = rng.int(4);

    out.fill(null);
    for (let r = 0; r < rows; r++) {
      for (let a = 0; a <= MID; a++) {
        const tone = pattern(a, r, rows, k);
        if (tone < 0) continue;
        const thick = wave > 1 && (rng.next() < thickChance * (tone === thickTone ? 1.8 : 0.5));
        const hp = thick ? (wave >= 6 && rng.next() < 0.35 ? 3 : 2) : 1;
        const seed = rng.next();
        for (const c of a === 0 ? [MID] : [MID - a, MID + a]) {
          out[idx(c, r)] = { kind: thick ? THICK : PANE, hp, maxHp: hp, tone: tone % 5, seed };
        }
      }
    }
    if (wave >= 2) this.place(out, rows, ROUNDEL, Math.min(3, 1 + Math.floor(wave / 3)));
    if (wave >= 3) this.place(out, rows, IRON, Math.min(3, Math.floor(wave / 3)));
  }

  /** Reemplaza piezas por pares simetricos del tipo pedido, sueltos entre si. */
  private place(out: (Block | null)[], rows: number, kind: BlockKind, pairs: number): void {
    const { rng } = this;
    const spots: number[] = [];
    for (let r = 1; r < rows; r++) for (let a = 0; a < MID; a++) if (out[idx(MID - a, r)]) spots.push(r * 10 + a);
    rng.shuffle(spots);
    for (const spot of spots) {
      if (pairs <= 0) return;
      const r = Math.floor(spot / 10);
      const a = spot % 10;
      const cells = a === 0 ? [MID] : [MID - a, MID + a];
      if (cells.some((c) => this.crowded(out, c, r, kind))) continue;
      // Dos rejas a los lados de la columna central se taparian entre si.
      if (a === 1 && kind === IRON) continue;
      const seed = rng.next();
      for (const c of cells) {
        out[idx(c, r)] = { kind, hp: 1, maxHp: 1, tone: out[idx(c, r)]!.tone, seed };
      }
      pairs--;
    }
  }

  private crowded(out: (Block | null)[], c: number, r: number, kind: BlockKind): boolean {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) continue;
        const b = out[idx(cc, rr)];
        if (b && (b.kind === kind || (dr === 0 && dc === 0 && b.kind !== PANE && b.kind !== THICK))) return true;
      }
    }
    return false;
  }
}
