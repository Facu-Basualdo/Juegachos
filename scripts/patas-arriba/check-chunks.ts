/**
 * Revisa cada tramo por separado: entrando por el piso y por el techo, derecho y
 * espejado, en todos los niveles que le tocan. Dice cuanta tolerancia aguanta
 * (en ms para cada lado) y si se puede pasar sin tocar nada.
 *
 *   node scripts/patas-arriba/check-chunks.ts
 */
import { CHUNKS, OPENING, type ChunkDef } from "../../src/games/patas-arriba/sim/chunks.ts";
import { Course, TIER_STEPS } from "../../src/games/patas-arriba/sim/Course.ts";
import { ALIVE } from "../../src/games/patas-arriba/sim/Runner.ts";
import { solve, standing } from "./solver.ts";

const WANT = 6;
/** El tramo que sigue: terraza lisa, para terminar de aterrizar. */
let bad = 0;

function check(def: ChunkDef): void {
  let worst = 99;
  let where = "";
  const idle = new Set<string>();
  for (let tier = def.from; tier <= def.to; tier++) {
    for (const n0 of [tier * TIER_STEPS + 10, (tier + 1) * TIER_STEPS - 1]) {
      for (const mirror of [false, true]) {
        for (const side of ["piso", "techo"] as const) {
          const scale = Course.scaleAt(n0);
          const course = new Course();
          course.placeSingle(def, n0, scale, mirror);
          const end = n0 + Math.floor((def.len * scale) / 100) - 6;
          let tol = -1;
          for (const t of [0, 2, 4, 6, 8, 10, 12, 15]) {
            const r = solve(course, [standing(course, n0, side)], end, t);
            if (!r.ok) break;
            tol = t;
          }
          if (tol < worst) {
            worst = tol;
            where = `nivel ${tier} (${scale}%) ${side}${mirror ? " espejado" : ""}`;
          }
          const still = standing(course, n0, side);
          while (still.n < end && still.dead === ALIVE) still.step(false);
          if (still.dead === ALIVE) idle.add(mirror ? (side === "piso" ? "techo" : "piso") : side);
        }
      }
    }
  }
  const ok = worst >= WANT;
  if (!ok) bad++;
  console.log(
    `${ok ? "ok " : "MAL"} ${def.id.padEnd(20)} tolera ${worst < 0 ? "IMPOSIBLE" : `+-${Math.round((worst * 1000) / 120)} ms`}` +
      `  peor: ${where}${idle.size ? `  pasa quieto por: ${[...idle].join(", ")}` : ""}`,
  );
}

for (const def of [OPENING, ...CHUNKS]) check(def);
console.log(bad ? `\n${bad} tramos para corregir` : "\nTodos los tramos pasan");
process.exit(bad ? 1 : 0);
