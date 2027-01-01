import { Board } from "./Board";

/**
 * Resuelve un tablero como lo haria una persona que nunca adivina: solo abre lo que se
 * puede deducir. Lo usa el generador para descartar los tableros que terminan en una
 * moneda al aire. Devuelve true si se despeja entero desde `start`.
 *
 * Una sola regla cubre todas las deducciones entre dos numeros A y B: si a B le faltan
 * (faltan_B - faltan_A) minas y esa es justo la cantidad de casillas que son de B y no
 * de A, entonces esas son todas minas y las que son de A y no de B estan todas libres.
 * Con A vacio es la regla basica; con A adentro de B es la de subconjuntos; en el resto
 * de los casos son los patrones clasicos (1-2, 1-2-1...). Al final se cuentan las minas
 * que quedan en todo el tablero.
 */
export function solvable(board: Board, start: number): boolean {
  const { neighbors, count, open, size } = board;
  /** Minas ya deducidas. */
  const known = new Uint8Array(size);
  let knownTotal = 0;

  const mark = (i: number): void => {
    if (known[i]) return;
    known[i] = 1;
    knownTotal++;
  };
  const unknownsOf = (i: number): number[] =>
    neighbors[i].filter((n) => !open[n] && !known[n]);
  const missingOf = (i: number): number => {
    let found = 0;
    for (const n of neighbors[i]) found += known[n];
    return count[i] - found;
  };

  board.openAt(start);

  for (;;) {
    if (board.solved) return true;
    let progress = false;

    // 1. Cada numero por su cuenta.
    for (let i = 0; i < size; i++) {
      if (!open[i] || count[i] === 0) continue;
      const cells = unknownsOf(i);
      if (cells.length === 0) continue;
      const missing = missingOf(i);
      if (missing === 0) {
        for (const c of cells) board.openAt(c);
        progress = true;
      } else if (missing === cells.length) {
        for (const c of cells) mark(c);
        progress = true;
      }
    }
    if (progress) continue;

    // 2. De a pares de numeros que comparten casillas.
    for (let a = 0; a < size && !progress; a++) {
      if (!open[a] || count[a] === 0) continue;
      const cellsA = unknownsOf(a);
      if (cellsA.length === 0) continue;
      const missingA = missingOf(a);
      const others = new Set<number>();
      for (const c of cellsA) {
        for (const b of neighbors[c]) if (b !== a && open[b] && count[b] > 0) others.add(b);
      }
      for (const b of others) {
        const cellsB = unknownsOf(b);
        const onlyB = cellsB.filter((c) => !cellsA.includes(c));
        if (missingOf(b) - missingA !== onlyB.length) continue;
        const onlyA = cellsA.filter((c) => !cellsB.includes(c));
        if (onlyA.length === 0 && onlyB.length === 0) continue;
        for (const c of onlyB) mark(c);
        for (const c of onlyA) board.openAt(c);
        progress = true;
        break;
      }
    }
    if (progress) continue;

    // 3. Contando las minas que quedan en todo el tablero.
    const rest: number[] = [];
    for (let i = 0; i < size; i++) if (!open[i] && !known[i]) rest.push(i);
    if (rest.length > 0 && knownTotal === board.mineTotal) {
      for (const c of rest) board.openAt(c);
      continue;
    }
    return false;
  }
}
