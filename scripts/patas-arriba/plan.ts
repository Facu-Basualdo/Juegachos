/** Imprime la solucion de una semilla: node plan.ts <semilla> <segundos>. La usa harness.mjs. */
import { Course } from "../../src/games/patas-arriba/sim/Course.ts";
import { ALIVE, Runner } from "../../src/games/patas-arriba/sim/Runner.ts";
import { metersAt } from "../../src/games/patas-arriba/sim/track.ts";
import { solve } from "./solver.ts";

const seed = Number(process.argv[2]);
const seconds = Number(process.argv[3]);
const course = new Course();
course.reset(seed);
const start = new Runner(course);
start.reset();
const { presses } = solve(course, [start], seconds * 120, 5);

// Despues del plan nadie toca nada: se pierde solo. Esos son los metros que tienen
// que dar todos los navegadores.
const r = new Runner(course);
r.reset();
let i = 0;
while (r.dead === ALIVE) {
  const press = presses[i] === r.n + 1;
  if (press) i++;
  r.step(press);
}
console.log(JSON.stringify({ seed, presses, deathStep: r.n, meters: metersAt(r.n) }));
