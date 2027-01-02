/**
 * Verificador de los niveles de Casi Imposible. Por cada nivel:
 *
 *  1. Revisa que las bolitas no se salgan del piso ni entren a una zona verde de paso.
 *  2. Busca una solucion recorriendo (posicion, tiempo): todas las casillas de 0.1 que
 *     el cuadrado puede ocupar en cada instante. Es exacto, no aleatorio: si dice que
 *     no hay salida en MAX_T segundos, no la hay.
 *  3. Repite con las bolitas agrandadas y un error de tiempo de +-50 ms para medir la
 *     HOLGURA: cuanto se puede errar y pasar igual. Es la medida de dificultad.
 *  4. Reproduce la solucion en `Sim`, la misma clase que usa la partida.
 *
 *   server/node_modules/.bin/tsx scripts/casi-imposible/check-levels.ts [n]
 *
 * Sale con codigo 1 si algun nivel no se puede pasar con la holgura minima.
 */
import { BALL_R, PLAYER_HALF, STEP } from "../../src/games/casi-imposible/game/constants";
import { Level, ballAt, spawnOf, transpose, type LevelDef } from "../../src/games/casi-imposible/game/Level";
import { LEVELS } from "../../src/games/casi-imposible/game/levels";
import { Sim } from "../../src/games/casi-imposible/game/Sim";

/** Pasos de simulacion por paso de busqueda: 3 x 1/30 = 0.1 casillas. */
const K = 3;
const DT = STEP * K;
const MAX_T = 50;
/** Error de tiempo que se perdona, en pasos de busqueda (2 = 50 ms). */
const JITTER = 2;
const MIN_SLACK = 0.06;
const SLACKS = [0.24, 0.18, 0.12, 0.09, 0.06, 0.03];

type Move = [number, number];

function solve(level: Level, extra: number, jitter: number): Move[] | null {
  const W = level.w * 10 + 1;
  const H = level.h * 10 + 1;
  const N = W * H;
  const ok = new Uint8Array(N);
  const safe = new Uint8Array(N);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = i / 10;
      const y = j / 10;
      const e = PLAYER_HALF - 1e-6;
      const fits = [[-e, -e], [e, -e], [-e, e], [e, e]].every(([a, b]) => level.isFloor(Math.floor(x + a), Math.floor(y + b)));
      if (!fits) continue;
      ok[j * W + i] = 1;
      // Adentro de verdad: justo en el borde, el redondeo decide si es zona o no.
      if (inZone(level, x, y)) safe[j * W + i] = 1;
    }
  }
  const steps = Math.ceil(MAX_T / DT);
  const R = BALL_R + extra;
  const danger: Uint8Array[] = [];
  const p = { x: 0, y: 0 };
  const dangerAt = (s: number): Uint8Array => {
    if (danger[s]) return danger[s];
    const m = new Uint8Array(N);
    for (const b of level.balls) {
      for (let q = -jitter * K; q <= jitter * K; q += jitter ? K : 1) {
        ballAt(b, Math.max(0, s * DT + q * STEP), p);
        const reach = R + PLAYER_HALF;
        const i0 = Math.max(0, Math.ceil((p.x - reach) * 10));
        const i1 = Math.min(W - 1, Math.floor((p.x + reach) * 10));
        const j0 = Math.max(0, Math.ceil((p.y - reach) * 10));
        const j1 = Math.min(H - 1, Math.floor((p.y + reach) * 10));
        for (let j = j0; j <= j1; j++) {
          for (let i = i0; i <= i1; i++) {
            const dx = Math.max(Math.abs(i / 10 - p.x) - PLAYER_HALF, 0);
            const dy = Math.max(Math.abs(j / 10 - p.y) - PLAYER_HALF, 0);
            if (dx * dx + dy * dy < R * R && !safe[j * W + i]) m[j * W + i] = 1;
          }
        }
      }
    }
    danger[s] = m;
    return m;
  };

  const idx = (x: number, y: number): number => Math.round(y * 10) * W + Math.round(x * 10);
  const start = spawnOf(level.start);
  const reachOf = (x: number, y: number): Set<number> => {
    const out = new Set<number>();
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const c = idx(x, y) + j * W + i;
      if (ok[c]) out.add(c);
    }
    return out;
  };
  const goal = new Set<number>();
  for (let c = 0; c < N; c++) if (ok[c] && inZone(level, (c % W) / 10, Math.floor(c / W) / 10) === "G") goal.add(c);

  /** Desde un estado, el camino mas corto hasta alguno de los blancos. */
  const leg = (from: number, s0: number, targets: Map<number, number>): { path: number[]; hit: number } | null => {
    const sets: Uint8Array[] = [];
    let cur = new Uint8Array(N);
    cur[from] = 1;
    sets.push(cur);
    for (let s = s0 + 1; s < steps; s++) {
      const bad = dangerAt(s);
      const next = new Uint8Array(N);
      let any = false;
      let hit = -1;
      for (let c = 0; c < N; c++) {
        if (!cur[c]) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const a = c + dx;
          if (!ok[a]) continue;
          for (let dy = -1; dy <= 1; dy++) {
            const b = a + dy * W;
            // En diagonal hacen falta los dos costados libres: la fisica no recorta esquinas.
            if (!ok[b] || !ok[c + dy * W] || bad[b] || next[b]) continue;
            next[b] = 1;
            any = true;
            if (hit < 0 && targets.has(b)) hit = b;
          }
        }
      }
      sets.push(next);
      cur = next;
      if (hit >= 0) {
        const path = [hit];
        let c = hit;
        for (let q = sets.length - 2; q >= 0; q--) {
          let found = -1;
          for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const prev = c - dy * W - dx;
            if (sets[q][prev] && ok[prev + dx] && ok[prev + dy * W]) { found = prev; break; }
          }
          c = found;
          path.push(c);
        }
        return { path: path.reverse(), hit: targets.get(hit)! };
      }
      if (!any) return null;
    }
    return null;
  };

  const coinCells = level.coins.map((c) => reachOf(c.x, c.y));
  const run = (order: number[] | null): number[] | null => {
    let at = idx(start.x, start.y);
    let s = 0;
    const all = [at];
    const left = new Set(level.coins.map((_, i) => i));
    const queue = order ? [...order] : null;
    for (;;) {
      // Lo que ya se piso de paso cuenta como agarrado.
      const targets = new Map<number, number>();
      if (left.size === 0) for (const g of goal) targets.set(g, -1);
      else for (const i of queue ? [queue[0]] : left) for (const c of coinCells[i]) targets.set(c, i);
      const got = leg(at, s, targets);
      if (!got) return null;
      for (const c of got.path) for (const i of [...left]) if (coinCells[i].has(c)) left.delete(i);
      if (queue) while (queue.length && !left.has(queue[0])) queue.shift();
      all.push(...got.path.slice(1));
      s += got.path.length - 1;
      at = got.path[got.path.length - 1];
      if (got.hit === -1) return all;
    }
  };
  const n = level.coins.length;
  let path = run(null);
  if (!path && n > 1) for (const o of permutations(n)) if ((path = run(o))) break;
  if (!path) return null;
  return path.slice(1).map((c, i): Move => {
    const prev = path![i];
    return [(c % W) - (prev % W), Math.floor(c / W) - Math.floor(prev / W)];
  });
}

/** Zona donde se esta con margen: el centro a mas de 0.05 de cualquier borde de la zona. */
function inZone(level: Level, x: number, y: number): string | null {
  const z = level.zoneAt(x, y);
  if (!z) return null;
  const e = 0.05;
  return [[-e, 0], [e, 0], [0, -e], [0, e]].every(([a, b]) => level.zoneAt(x + a, y + b) !== null || !level.isFloor(Math.floor(x + a), Math.floor(y + b))) ? z.kind : null;
}

function permutations(n: number): number[][] {
  if (n === 1) return [[0]];
  return permutations(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]));
}

function replay(level: Level, moves: Move[]): string {
  const sim = new Sim(level);
  for (const [dx, dy] of moves) {
    for (let k = 0; k < K; k++) {
      const ev = sim.step(dx, dy);
      if (ev.died) return `murio en t=${sim.t.toFixed(2)} (${sim.x.toFixed(2)}, ${sim.y.toFixed(2)})`;
      if (ev.cleared) return "ok";
    }
  }
  return `no llego: (${sim.x.toFixed(2)}, ${sim.y.toFixed(2)}), faltan ${sim.coinsLeft}`;
}

function lint(level: Level): string[] {
  const bad = new Set<string>();
  const p = { x: 0, y: 0 };
  level.balls.forEach((b, i) => {
    for (let t = 0; t < 40; t += 0.05) {
      ballAt(b, t, p);
      const e = BALL_R - 0.02;
      for (const [a, c] of [[0, -e], [0, e], [-e, 0], [e, 0]]) {
        if (!level.isFloor(Math.floor(p.x + a), Math.floor(p.y + c))) bad.add(`bolita ${i} (${b.k}) fuera del piso cerca de ${Math.floor(p.x)},${Math.floor(p.y)}`);
      }
      const z = level.zoneAt(p.x, p.y);
      if (z) bad.add(`bolita ${i} (${b.k}) entra a zona ${z.kind}`);
    }
  });
  return [...bad];
}

const only = process.argv[2] ? Number(process.argv[2]) : null;
let failed = 0;
LEVELS.forEach((def: LevelDef, i) => {
  if (only !== null && only !== i + 1) return;
  const level = new Level(def);
  const warn = lint(level);
  let slack = -1;
  let moves: Move[] | null = null;
  for (const s of SLACKS) {
    moves = solve(level, s, JITTER);
    if (moves) { slack = s; break; }
  }
  const perfect = slack < 0 ? solve(level, 0, 0) : null;
  const played = moves ? replay(level, moves) : "sin solucion humana";
  const flipped = moves ? replay(new Level(transpose(def)), moves.map(([a, b]) => [b, a])) : "-";
  const good = slack >= MIN_SLACK && played === "ok" && flipped === "ok" && warn.length === 0;
  if (!good) failed++;
  console.log(
    `${good ? "OK  " : "MAL "} ${String(i + 1).padStart(2)} ${def.name.padEnd(38)} ${level.w}x${level.h} bolitas ${String(level.balls.length).padStart(3)}  holgura ${slack < 0 ? " -- " : slack.toFixed(2)}  tiempo ${moves ? (moves.length * DT).toFixed(1) : "--"}s${slack < 0 ? (perfect ? "  (solo cuadro a cuadro)" : "  IMPOSIBLE") : ""}  ${played}/${flipped}`,
  );
  for (const w of warn.slice(0, 6)) console.log("       " + w);
});
console.log(failed ? `\n${failed} niveles con problemas` : "\nTodos los niveles se pueden pasar");
process.exit(failed ? 1 : 0);
