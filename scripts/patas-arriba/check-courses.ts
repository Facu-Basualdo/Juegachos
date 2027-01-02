/**
 * Prueba que TODOS los recorridos se puedan pasar, con la fisica del juego y una
 * busqueda exhaustiva (ver `solver.ts`), y despues repite la solucion encontrada
 * en un `Runner` limpio para confirmar que llega viva al final.
 *
 *   node scripts/patas-arriba/check-courses.ts [semillas=1000] [segundos=150] [tolerancia=5]
 *
 * La tolerancia va en pasos: 5 = cada inversion puede salir 42 ms antes o despues.
 */
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { CHUNKS } from "../../src/games/patas-arriba/sim/chunks.ts";
import { Course } from "../../src/games/patas-arriba/sim/Course.ts";
import { ALIVE, Runner } from "../../src/games/patas-arriba/sim/Runner.ts";
import { hashStr } from "../../src/games/patas-arriba/sim/rng.ts";
import { metersAt } from "../../src/games/patas-arriba/sim/track.ts";
import { solve } from "./solver.ts";

interface Out {
  seed: number;
  ok: boolean;
  where: string;
  states: number;
  presses: number;
}

function run(seed: number, seconds: number, tolerance: number): Out {
  const course = new Course();
  course.reset(seed);
  const end = seconds * 120;
  course.ensure(end + 200);
  const start = new Runner(course);
  start.reset();
  const r = solve(course, [start], end, tolerance);
  let ok = r.ok;
  let where = "";
  if (!ok) {
    let c = 0;
    while (c + 1 < course.chunkCount && course.chunkStep[c + 1] <= r.reached) c++;
    const name = (i: number): string => CHUNKS[course.chunkId[i]]?.id ?? "largada";
    where = `${name(Math.max(0, c - 1))} > ${name(c)}`;
  } else {
    // La misma partida, desde cero y solo con los numeros de paso.
    const again = new Runner(course);
    again.reset();
    let p = 0;
    while (again.n < end && again.dead === ALIVE) {
      const press = r.presses[p] === again.n + 1;
      if (press) p++;
      again.step(press);
    }
    if (again.dead !== ALIVE) {
      ok = false;
      where = `la solucion no se repite (paso ${again.n})`;
    }
  }
  return { seed, ok, where, states: r.states, presses: r.presses.length };
}

if (isMainThread) {
  const total = Number(process.argv[2] ?? 1000);
  const seconds = Number(process.argv[3] ?? 150);
  const tolerance = Number(process.argv[4] ?? 5);
  const workers = Math.max(1, availableParallelism() - 2);
  const t0 = Date.now();
  let next = 0;
  let done = 0;
  let bad = 0;
  let presses = 0;
  let states = 0;
  const failures = new Map<string, number>();
  await Promise.all(
    Array.from({ length: Math.min(workers, total) }, () => {
      const w = new Worker(new URL(import.meta.url), { workerData: { seconds, tolerance } });
      return new Promise<void>((resolve, reject) => {
        const feed = (): void => {
          // Semillas como las de una sala real: el hash de "CODIGO:ronda".
          if (next < total) w.postMessage(hashStr(`SALA${next++}:1`));
          else void w.terminate().then(() => resolve());
        };
        w.on("error", reject);
        w.on("message", (o: Out) => {
          done++;
          presses += o.presses;
          states += o.states;
          if (!o.ok) {
            bad++;
            failures.set(o.where, (failures.get(o.where) ?? 0) + 1);
          }
          if (done % 100 === 0) console.log(`${done}/${total}  fallan ${bad}`);
          feed();
        });
        feed();
      });
    }),
  );
  console.log(
    `\n${total} semillas de ${seconds} s (${metersAt(seconds * 120)} m), tolerancia +-${Math.round((tolerance * 1000) / 120)} ms: ` +
      `${total - bad} se pueden pasar, ${bad} no.`,
  );
  console.log(
    `${(states / 1e6).toFixed(0)} millones de estados revisados en ${((Date.now() - t0) / 1000).toFixed(0)} s; ` +
      `${(presses / Math.max(1, total - bad) / seconds).toFixed(2)} inversiones por segundo de media.`,
  );
  for (const [where, n] of [...failures].sort((a, b) => b[1] - a[1])) console.log(`  ${n}x ${where}`);
  process.exit(bad ? 1 : 0);
} else {
  const { seconds, tolerance } = workerData as { seconds: number; tolerance: number };
  parentPort!.on("message", (seed: number) => parentPort!.postMessage(run(seed, seconds, tolerance)));
}
