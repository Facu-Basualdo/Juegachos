/** Resultado de abrir casillas: cuantas se abrieron y que minas explotaron. */
export interface OpenResult {
  opened: number;
  /** Mina pisada, o null si no exploto nada. */
  boom: number | null;
}

/** Indices vecinos (hasta 8) de cada casilla de un tablero de cols x rows. */
export function buildNeighbors(cols: number, rows: number): number[][] {
  const out: number[][] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const list: number[] = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if ((dr || dc) && nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            list.push(nr * cols + nc);
          }
        }
      }
      out.push(list);
    }
  }
  return out;
}

/**
 * Reglas del tablero, sin DOM ni reloj. Nace sin minas: se plantan recien con el primer
 * clic (`plant`), que es lo que garantiza que el primero nunca explote.
 */
export class Board {
  readonly cols: number;
  readonly rows: number;
  readonly mineTotal: number;
  readonly size: number;
  readonly neighbors: number[][];
  readonly open: boolean[];
  readonly flag: boolean[];
  mine: boolean[] = [];
  /** Minas vecinas de cada casilla. */
  count: number[] = [];
  private openCount = 0;

  constructor(cols: number, rows: number, mineTotal: number) {
    this.cols = cols;
    this.rows = rows;
    this.mineTotal = mineTotal;
    this.size = cols * rows;
    this.neighbors = buildNeighbors(cols, rows);
    this.open = new Array<boolean>(this.size).fill(false);
    this.flag = new Array<boolean>(this.size).fill(false);
  }

  get planted(): boolean {
    return this.mine.length > 0;
  }

  plant(mines: readonly number[]): void {
    this.mine = new Array<boolean>(this.size).fill(false);
    for (const i of mines) this.mine[i] = true;
    this.count = this.neighbors.map((list) => list.filter((n) => this.mine[n]).length);
  }

  /** Lo que marca el contador rojo: puede quedar negativo si sobran banderas. */
  get minesLeft(): number {
    return this.mineTotal - this.flag.filter(Boolean).length;
  }

  /** Parte de las casillas sin mina que ya esta abierta, de 0 a 1. */
  get cleared(): number {
    return this.openCount / (this.size - this.mineTotal);
  }

  get solved(): boolean {
    return this.openCount === this.size - this.mineTotal;
  }

  toggleFlag(i: number): boolean {
    if (this.open[i]) return false;
    this.flag[i] = !this.flag[i];
    return true;
  }

  /** Abre una casilla; si no tiene minas alrededor se abre toda la zona. */
  openAt(i: number): OpenResult {
    return this.openMany([i]);
  }

  /**
   * Clic sobre un numero que ya tiene sus banderas: abre el resto de sus vecinas. Si
   * alguna bandera estaba mal puesta, explota (como en el original).
   */
  openAround(i: number): OpenResult {
    if (!this.canOpenAround(i)) return { opened: 0, boom: null };
    return this.openMany(this.neighbors[i]);
  }

  canOpenAround(i: number): boolean {
    if (!this.open[i] || this.count[i] === 0) return false;
    return this.neighbors[i].filter((n) => this.flag[n]).length === this.count[i];
  }

  /** Vuelve a un estado guardado (ver el F5 en sala, `Game.resumeSavedRun`). */
  restore(open: readonly number[], flags: readonly number[]): void {
    for (const i of open) this.open[i] = true;
    for (const i of flags) this.flag[i] = !this.open[i];
    this.openCount = this.open.filter(Boolean).length;
  }

  private openMany(targets: readonly number[]): OpenResult {
    let opened = 0;
    let boom: number | null = null;
    const stack = [...targets];
    while (stack.length > 0) {
      const i = stack.pop()!;
      if (this.open[i] || this.flag[i]) continue;
      if (this.mine[i]) {
        boom ??= i;
        continue;
      }
      this.open[i] = true;
      opened++;
      if (this.count[i] === 0) stack.push(...this.neighbors[i]);
    }
    this.openCount += opened;
    return { opened, boom };
  }
}
