/**
 * Estima cuanto dura una partida con jugadores de distinta punteria. Es una
 * APROXIMACION para afinar la dificultad, no una medicion: el modelo mira 1.1 s
 * hacia adelante, elige el mejor momento para invertir y le erra con una normal.
 *
 *   node scripts/patas-arriba/estimate-runs.ts [partidas=150]
 */
import { CHUNKS } from "../../src/games/patas-arriba/sim/chunks.ts";
import { Course } from "../../src/games/patas-arriba/sim/Course.ts";
import { ALIVE, Runner } from "../../src/games/patas-arriba/sim/Runner.ts";

const RUNS = Number(process.argv[2] ?? 150);
const LOOK = 132;
const PLAYERS = [
  { name: "primera vez", sigma: 75, slip: 0.06 },
  { name: "casual", sigma: 55, slip: 0.03 },
  { name: "bueno", sigma: 40, slip: 0.012 },
  { name: "experto", sigma: 28, slip: 0.004 },
];

const gauss = (): number => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const probe = (c: Course): Runner => new Runner(c);

/** Cuantos pasos sobrevive desde `r`, con hasta `depth` inversiones mas (busqueda gruesa). */
function best(r: Runner, course: Course, until: number, depth: number): number {
  const a = probe(course);
  a.copyFrom(r);
  let top = 0;
  while (a.n < until && a.dead === ALIVE) {
    if (depth > 0 && a.canFlip && a.n % 5 === 0) {
      const b = probe(course);
      b.copyFrom(a);
      b.step(true);
      const v = best(b, course, until, depth - 1);
      if (v >= until) return v;
      top = Math.max(top, v);
    }
    a.step(false);
  }
  return Math.max(top, a.dead === ALIVE ? until : a.n);
}

const causes = new Map<string, number>();
for (const p of PLAYERS) {
  const times: number[] = [];
  for (let k = 0; k < RUNS; k++) {
    const course = new Course();
    course.reset((Math.random() * 2 ** 32) >>> 0);
    const r = probe(course);
    r.reset();
    let pressAt = -1;
    while (r.dead === ALIVE && r.n < 200 * 120) {
      if (pressAt < 0 && r.on >= 0 && r.n % 3 === 0) {
        const until = r.n + LOOK;
        const stay = probe(course);
        stay.copyFrom(r);
        while (stay.n < until && stay.dead === ALIVE) stay.step(false);
        if (stay.dead !== ALIVE) {
          // Hay que invertir antes de `stay.n`: se queda con el medio de la ventana mas ancha.
          let runStart = -1;
          let bestLen = 0;
          let bestMid = -1;
          const w = probe(course);
          w.copyFrom(r);
          while (w.dead === ALIVE && w.n < stay.n) {
            let good = false;
            if (w.canFlip) {
              const f = probe(course);
              f.copyFrom(w);
              f.step(true);
              good = best(f, course, Math.min(until, w.n + 110), 1) >= Math.min(until, w.n + 110);
            }
            if (good && runStart < 0) runStart = w.n;
            if (good && w.n - runStart >= bestLen) {
              bestLen = w.n - runStart;
              bestMid = (w.n + runStart) >> 1;
            }
            if (!good) runStart = -1;
            w.step(false);
            w.step(false);
          }
          if (bestMid >= 0) {
            const slip = Math.random() < p.slip ? 4 : 1;
            pressAt = Math.max(r.n + 1, bestMid + 1 + Math.round((gauss() * p.sigma * slip * 120) / 1000));
          }
        }
      }
      const press = pressAt === r.n + 1;
      r.step(press);
      if (pressAt >= 0 && r.n >= pressAt) pressAt = -1;
    }
    times.push(r.n / 120);
    if (r.dead !== ALIVE) {
      let c = 0;
      while (c + 1 < course.chunkCount && course.chunkStep[c + 1] <= r.n) c++;
      const id = CHUNKS[course.chunkId[c]]?.id ?? "largada";
      causes.set(id, (causes.get(id) ?? 0) + 1);
    }
  }
  times.sort((a, b) => a - b);
  const q = (f: number): string => times[Math.floor(f * (times.length - 1))].toFixed(0);
  console.log(`${p.name.padEnd(12)} error ${p.sigma} ms: 25% ${q(0.25)} s · mediana ${q(0.5)} s · 75% ${q(0.75)} s · mejor ${q(1)} s`);
}
console.log("\nDonde se pierde:", [...causes].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id} ${n}`).join(", "));
