/**
 * Dos simulaciones locales con una red mala en el medio: el original juega y manda
 * sus mensajes por el mismo `Outbox` del juego; el rival se reconstruye con el
 * mismo `Ghost`. Compara paso a paso, y mide el trafico.
 *
 *   node scripts/patas-arriba/check-net.ts [partidas=200]
 */
import { Course } from "../../src/games/patas-arriba/sim/Course.ts";
import { ALIVE, Runner } from "../../src/games/patas-arriba/sim/Runner.ts";
import { metersAt } from "../../src/games/patas-arriba/sim/track.ts";
import { Ghost } from "../../src/games/patas-arriba/net/Ghost.ts";
import { Outbox, type FlipMessage } from "../../src/games/patas-arriba/net/wire.ts";
import { solve } from "./solver.ts";

const RUNS = Number(process.argv[2] ?? 200);
const NETS = [
  { name: "red buena        60 ms +-20,  0% perdidos", delay: 60, jitter: 20, loss: 0 },
  { name: "red mala        250 ms +-100, 5% perdidos", delay: 250, jitter: 100, loss: 0.05 },
  { name: "red muy mala    250 ms +-150, 20% perdidos", delay: 250, jitter: 150, loss: 0.2 },
  { name: "corte de 4 s    250 ms +-100, 5% perdidos", delay: 250, jitter: 100, loss: 0.05, cut: true },
];

let bad = 0;
for (const net of NETS) {
  let equal = 0;
  let framesTotal = 0;
  let framesOff = 0;
  let rollbacks = 0;
  let msgs = 0;
  let bytes = 0;
  let secs = 0;
  let peak = 0;
  for (let k = 0; k < RUNS; k++) {
    const seed = (k * 2654435761) >>> 0;
    const course = new Course();
    course.reset(seed);
    // Una partida de 20 a 90 s: la solucion del buscador, y despues deja de tocar.
    const start = new Runner(course);
    start.reset();
    const plan = solve(course, [start], (20 + (k % 8) * 10) * 120, 3).presses;
    const original = new Runner(course);
    original.reset();
    const path: number[] = [original.y];
    const outbox = new Outbox("rival", 1);
    const ghost = new Ghost("rival", course);
    const wire: { at: number; m: FlipMessage }[] = [];
    const sends: number[] = [];
    let p = 0;
    const deathWait = 9000;
    let deadAt = Infinity;
    const cutAt = 8000;
    for (let now = 0; now < deadAt + deathWait; now += 1000 / 60) {
      const upTo = Math.floor(now * 0.12);
      while (original.n < upTo && original.dead === ALIVE) {
        const press = plan[p] === original.n + 1;
        if (press) p++;
        if (original.step(press)) outbox.flip(original.n);
        path.push(original.y);
        if (original.dead !== ALIVE) {
          outbox.die(original.n);
          deadAt = now;
        }
      }
      const m = outbox.poll(now, original.n);
      if (m) {
        outbox.sent(now);
        sends.push(now);
        msgs++;
        bytes += JSON.stringify(m).length;
        const cut = net.cut && now > cutAt && now < cutAt + 4000;
        if (!cut && Math.random() >= net.loss)
          wire.push({ at: now + net.delay + (Math.random() * 2 - 1) * net.jitter, m: JSON.parse(JSON.stringify(m)) });
      }
      for (let i = wire.length - 1; i >= 0; i--) if (wire[i].at <= now) ghost.receive(wire.splice(i, 1)[0].m, now);
      ghost.update(now, 2, -1, 0);
      if (ghost.head.n > 0) {
        framesTotal++;
        if (ghost.head.y !== path[Math.min(ghost.head.n, path.length - 1)]) framesOff++;
      }
    }
    secs += deadAt / 1000;
    for (let i = 0; i < sends.length; i++) {
      let c = 0;
      for (let j = i; j < sends.length && sends[j] < sends[i] + 1000; j++) c++;
      peak = Math.max(peak, c);
    }
    rollbacks += ghost.rollbacks;
    const same =
      ghost.isDead &&
      ghost.head.n === original.n &&
      ghost.head.y === original.y &&
      ghost.head.dead === original.dead &&
      metersAt(ghost.head.n) === metersAt(original.n);
    if (same) equal++;
    else {
      bad++;
      if (bad < 4) console.log("DISTINTO", seed, ghost.head.n, original.n, ghost.head.y, original.y, ghost.isDead);
    }
  }
  console.log(
    `${net.name}: ${equal}/${RUNS} terminan identicas · cuadros con el rival fuera de su linea ${((framesOff / framesTotal) * 100).toFixed(2)}% · ` +
      `${(rollbacks / RUNS).toFixed(1)} correcciones por partida · ${(msgs / (secs + RUNS * 9)).toFixed(2)} msg/s por jugador (pico ${peak}/s) · ${Math.round(bytes / msgs)} bytes`,
  );
}
process.exit(bad ? 1 : 0);
