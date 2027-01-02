import { Course } from "../../src/games/patas-arriba/sim/Course.ts";
import { ALIVE, Runner } from "../../src/games/patas-arriba/sim/Runner.ts";

/**
 * Buscador EXHAUSTIVO sobre la misma fisica del juego (la clase `Runner`).
 *
 * Como la x depende solo del paso, el estado de un gato en el paso `n` es chico
 * (altura, velocidad, sentido, margen): se puede enumerar TODO lo alcanzable paso
 * a paso, sin azar ni heuristicas. Despues se recorre al reves para saber desde
 * cuales estados se llega al final.
 *
 * `tolerance` pide algo mas que "existe una solucion": una inversion solo vale si
 * tambien sale bien hecha hasta esa cantidad de pasos antes o despues. Es la
 * diferencia entre "un robot lo pasa" y "una persona lo pasa".
 */
interface Layer {
  /** Destino sin tocar nada / invirtiendo (-1 = muere o no se puede). */
  stay: Int32Array;
  flip: Int32Array;
  /** 0 en el aire, 1 apoyado en el piso, 2 apoyado en el techo. */
  side: Uint8Array;
}

export interface SolveResult {
  ok: boolean;
  /** Paso mas lejano alcanzado (si falla, ahi esta el problema). */
  reached: number;
  states: number;
  /** Pasos en que invertir, para la solucion encontrada. */
  presses: number[];
}

const key = (r: Runner): number =>
  // y entra en +-340*256; vy hasta 2560; coyote hasta 13.
  ((r.y + 100000) * 2600 + r.vy) * 64 + r.coyote * 4 + (r.dir > 0 ? 2 : 0) + (r.on >= 0 ? 1 : 0);

export function solve(course: Course, starts: Runner[], endStep: number, tolerance: number): SolveResult {
  const layers: Layer[] = [];
  let current: Runner[] = starts;
  let states = 0;
  const probe = new Runner(course);
  const from = starts[0].n;

  while (current.length > 0 && from + layers.length < endStep) {
    const stay = new Int32Array(current.length).fill(-1);
    const flip = new Int32Array(current.length).fill(-1);
    const side = new Uint8Array(current.length);
    const next: Runner[] = [];
    const seen = new Map<number, number>();
    const add = (): number => {
      const k = key(probe);
      const old = seen.get(k);
      if (old !== undefined) return old;
      const r = new Runner(course);
      r.copyFrom(probe);
      next.push(r);
      seen.set(k, next.length - 1);
      return next.length - 1;
    };
    for (let i = 0; i < current.length; i++) {
      const r = current[i];
      side[i] = r.on < 0 ? 0 : r.dir > 0 ? 1 : 2;
      probe.copyFrom(r);
      probe.step(false);
      if (probe.dead === ALIVE) stay[i] = add();
      if (r.canFlip) {
        probe.copyFrom(r);
        probe.step(true);
        if (probe.dead === ALIVE) flip[i] = add();
      }
    }
    states += current.length;
    layers.push({ stay, flip, side });
    current = next;
  }
  const reached = from + layers.length;
  if (current.length === 0) return { ok: false, reached, states, presses: [] };

  // --- Hacia atras: win[i] = desde ese estado se llega al final con tolerancia. ---
  const win: Uint8Array[] = new Array(layers.length + 1);
  win[layers.length] = new Uint8Array(current.length).fill(1);
  const window = tolerance * 2;
  for (let l = layers.length - 1; l >= 0; l--) {
    const { stay, flip } = layers[l];
    const w = new Uint8Array(stay.length);
    for (let i = 0; i < w.length; i++) {
      if (stay[i] >= 0 && win[l + 1][stay[i]]) w[i] = 1;
      else if (windowOk(layers, win, l, i, window)) w[i] = 1;
    }
    win[l] = w;
  }
  const ok = win[0].every((v) => v === 1);
  if (!ok) {
    let deep = 0;
    for (let l = 0; l < layers.length; l++) if (win[l].some((v) => v === 1)) { deep = l; break; }
    return { ok: false, reached: from + deep, states, presses: [] };
  }
  const presses: number[] = [];
  let i = 0;
  for (let l = 0; l < layers.length; ) {
    const s = layers[l].stay[i];
    if (s >= 0 && win[l + 1][s]) {
      i = s;
      l++;
      continue;
    }
    // Se invierte en el medio de la ventana.
    for (let d = 0; d < tolerance && l + 1 < layers.length; d++) {
      i = layers[l].stay[i];
      l++;
    }
    presses.push(from + l + 1);
    i = layers[l].flip[i];
    l++;
  }
  return { ok, reached, states, presses };
}

/** Se puede invertir en este paso y en cada uno de los `window` siguientes. */
function windowOk(layers: Layer[], win: Uint8Array[], l: number, i: number, window: number): boolean {
  let at = i;
  for (let d = 0; d <= window; d++) {
    if (l + d >= layers.length) return d > 0;
    const f = layers[l + d].flip[at];
    if (f < 0 || !win[l + d + 1][f]) return false;
    if (d < window) {
      at = layers[l + d].stay[at];
      if (at < 0) return false;
    }
  }
  return true;
}

/** Un gato apoyado en el piso o en el techo al paso `n`, para probar tramos sueltos. */
export function standing(course: Course, n: number, side: "piso" | "techo"): Runner {
  const r = new Runner(course);
  r.reset();
  r.n = n;
  if (side === "techo") {
    r.dir = -1;
    r.y = -150 * 256;
  }
  for (let i = 0; i < course.solidCount; i++) {
    const face = r.dir > 0 ? course.y0[i] : course.y1[i];
    if (face * 256 === r.y) {
      r.on = i;
      break;
    }
  }
  return r;
}
