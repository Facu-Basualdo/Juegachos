/**
 * Dificultad de los niveles de Casi Imposible, medida con un jugador simulado que se
 * equivoca como una persona: decide cada REACT segundos, mira solo LOOK segundos para
 * adelante, calcula mal el tiempo de las bolitas y mantiene lo decidido hasta la
 * proxima decision. Juega cada nivel RUNS veces y cuenta las muertes hasta pasarlo.
 *
 * No dice cuantas veces va a morir una persona, pero ordena los niveles: sirve para que
 * la curva suba y para encontrar un pico absurdo. (Monte Carlo fuera del juego, ver
 * SIMULATION_ARCHITECTURE.md 6.4.)
 *
 *   server/node_modules/.bin/tsx scripts/casi-imposible/human-bot.ts [n]
 */
import { BALL_R, PLAYER_HALF, STEP } from "../../src/games/casi-imposible/game/constants";
import { Level, ballAt } from "../../src/games/casi-imposible/game/Level";
import { LEVELS } from "../../src/games/casi-imposible/game/levels";
import { Sim } from "../../src/games/casi-imposible/game/Sim";

const RUNS = 16;
const REACT = 0.27;
const LOOK = 0.75;
/** Error al anticipar (s; lo inmediato se ve bien, lo lejano no tanto) y margen que intenta dejar (casillas). */
const TIME_ERR = 0.11;
const CARE = 0.08;
const GIVE_UP = 60;
/** Paso de la busqueda: 6 pasos de simulacion = 0.2 casillas, en una grilla de 0.1. */
const K = 6;

let seed = 7;
const rnd = (): number => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const gauss = (): number => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

/** Distancia caminando (en casillas de 0.1) a un conjunto de casillas. */
function field(level: Level, ok: Uint8Array, W: number, targets: number[]): Float32Array {
  const d = new Float32Array(ok.length).fill(1e9);
  let front = targets.filter((c) => ok[c]);
  for (const c of front) d[c] = 0;
  while (front.length) {
    const next: number[] = [];
    for (const c of front) for (const m of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) {
      const b = c + m;
      if (ok[b] && d[b] > d[c] + 1) { d[b] = d[c] + 1; next.push(b); }
    }
    front = next;
  }
  return d;
}

function play(level: Level): { deaths: number; time: number } {
  const W = level.w * 10 + 1;
  const H = level.h * 10 + 1;
  const ok = new Uint8Array(W * H);
  const px = (i: number): number => i / 10;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const e = PLAYER_HALF - 1e-6;
    if ([[-e, -e], [e, -e], [-e, e], [e, e]].every(([a, b]) => level.isFloor(Math.floor(px(i) + a), Math.floor(px(j) + b)))) ok[j * W + i] = 1;
  }
  const cellsNear = (x: number, y: number, rad: number): number[] => {
    const out: number[] = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (Math.abs(px(i) - x) <= rad && Math.abs(px(j) - y) <= rad) out.push(j * W + i);
    return out;
  };
  const coinF = level.coins.map((c) => field(level, ok, W, cellsNear(c.x, c.y, 0.31)));
  const goal = level.zones.find((z) => z.kind === "G")!;
  const goalF = field(level, ok, W, goal.cells.flatMap(([a, b]) => cellsNear(a + 0.5, b + 0.5, 0.31)));

  const sim = new Sim(level);
  for (let n = Math.floor(rnd() * 400); n > 0; n--) sim.idle();
  let deaths = 0;
  const p = { x: 0, y: 0 };
  while (sim.t < 400) {
    const c0 = Math.round(sim.y * 10) * W + Math.round(sim.x * 10);
    let f = goalF;
    if (sim.coinsLeft > 0) {
      let best = 1e9;
      coinF.forEach((g, i) => { if (!sim.taken[i] && g[c0] < best) { best = g[c0]; f = g; } });
    }
    const err = gauss() * TIME_ERR;
    const steps = Math.round(LOOK / (K * STEP));
    // Todo lo alcanzable hacia adelante, con el camino para volver a leerlo.
    interface Node { c: number; m: number; up: Node | null }
    let end: Node | null = null;
    // Primero con margen; si asi no hay salida, pasando finito.
    for (const care of [CARE, 0]) {
    let cur = new Map<number, Node>([[c0, { c: c0, m: 4, up: null }]]);
    let alive = 0;
    for (let s = 1; s <= steps; s++) {
      const balls = level.balls.map((b) => ({ ...ballAt(b, Math.max(0, sim.t + s * K * STEP + err * Math.min(1, (s * K * STEP) / 0.4)), p) }));
      const next = new Map<number, Node>();
      for (const [c, node] of cur) for (let m = 0; m < 9; m++) {
        const dx = (m % 3) - 1;
        const dy = Math.floor(m / 3) - 1;
        // Dos pasitos por eje, frenando en la pared como la fisica.
        let b = c;
        for (let q = 0; q < 2; q++) {
          if (ok[b + dx]) b += dx;
          if (ok[b + dy * W]) b += dy * W;
        }
        if (next.has(b)) continue;
        const x = px(b % W);
        const y = px(Math.floor(b / W));
        if (!level.zoneAt(x, y)) {
          const R = BALL_R + care;
          if (balls.some((q) => {
            const ax = Math.max(Math.abs(q.x - x) - PLAYER_HALF, 0);
            const ay = Math.max(Math.abs(q.y - y) - PLAYER_HALF, 0);
            return ax * ax + ay * ay < R * R;
          })) continue;
        }
        next.set(b, { c: b, m, up: node });
      }
      alive = s;
      if (next.size === 0) { alive = s - 1; break; }
      cur = next;
      // Si ya se llega, se va por el que llega antes.
      if ([...cur.keys()].some((c) => f[c] === 0)) { alive = steps; break; }
    }
    let bestD = 1e9;
    for (const [c, node] of cur) if (f[c] < bestD) { bestD = f[c]; end = node; }
    if (alive === steps) break;
    }
    const plan: number[] = [];
    for (let q = end; q?.up; q = q.up) plan.unshift(q.m);
    const hold = Math.round((REACT * (0.75 + rnd() * 0.5)) / STEP / K) * K;
    for (let k = 0; k < hold; k++) {
      const m = plan[Math.floor(k / K)] ?? 4;
      const dx = (m % 3) - 1;
      const dy = Math.floor(m / 3) - 1;
      const ev = sim.step(dx, dy);
      if (ev.cleared) return { deaths, time: sim.t };
      if (ev.died) {
        if (++deaths >= GIVE_UP) return { deaths, time: sim.t };
        for (let q = 0; q < 54; q++) sim.idle();
        sim.respawn();
        break;
      }
    }
  }
  return { deaths: GIVE_UP, time: sim.t };
}

const only = process.argv[2] ? Number(process.argv[2]) : null;
LEVELS.forEach((def, i) => {
  if (only !== null && only !== i + 1) return;
  const level = new Level(def);
  const runs = Array.from({ length: RUNS }, () => play(level));
  const avg = runs.reduce((a, b) => a + b.deaths, 0) / RUNS;
  const time = runs.reduce((a, b) => a + b.time, 0) / RUNS;
  console.log(`${String(i + 1).padStart(2)} ${def.name.padEnd(40)} muertes ${avg.toFixed(1).padStart(5)}  ${"#".repeat(Math.min(60, Math.round(avg)))}  ${time.toFixed(0)}s`);
});
