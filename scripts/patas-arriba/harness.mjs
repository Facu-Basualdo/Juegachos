/**
 * Lo comun de las pruebas con navegador: abrir el juego con una semilla fija y un
 * plan de toques, con el reloj de verdad o con uno controlado.
 *
 * El reloj controlado reemplaza `performance.now` y `requestAnimationFrame` antes de
 * que cargue la pagina. El juego no tiene ningun gancho de prueba: se juega el mismo
 * codigo, con eventos de teclado comunes.
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const URL_GAME = `${process.env.BASE_URL ?? "http://localhost:5173"}/games/patas-arriba/`;
/** La cuenta 3 / 2 / 1 / YA dura 4 x 750 ms: el paso 0 cae justo ahi. */
export const COUNTDOWN_MS = 3000;

/** Pide la solucion de una semilla (y los metros que tiene que dar) a la simulacion. */
export function planFor(seed, seconds) {
  const file = fileURLToPath(new URL("./plan.ts", import.meta.url));
  const out = spawnSync(process.execPath, [file, String(seed), String(seconds)], { encoding: "utf8" });
  if (out.status !== 0) throw new Error(out.stderr);
  return JSON.parse(out.stdout);
}

export function initScript({ plan, fake }) {
  const realRandom = Math.random;
  let fixed = true;
  // La semilla de una partida sola es floor(random * 2^32).
  Math.random = () => (fixed ? plan.seed / 2 ** 32 : realRandom());

  const press = (code, at) => {
    const e = new KeyboardEvent("keydown", { code, bubbles: true });
    Object.defineProperty(e, "timeStamp", { value: at });
    window.dispatchEvent(e);
  };
  /** Momento del toque: en el medio del paso, lejos de cualquier redondeo. */
  const when = (step) => (step - 0.5) / 0.12;
  let base = 0;
  let i = 0;
  const due = (now) => {
    // Antes de largar no hay toques: en la pantalla de inicio arrancarian la partida.
    if (base === 0) return;
    while (i < plan.presses.length && base + when(plan.presses[i]) <= now) {
      press("Space", base + when(plan.presses[i]));
      i++;
    }
  };

  if (fake) {
    let now = 1000;
    let queue = [];
    performance.now = () => now;
    window.requestAnimationFrame = (cb) => queue.push(cb);
    window.__frame = (ms) => {
      now += ms;
      due(now);
      const run = queue;
      queue = [];
      for (const cb of run) cb(now);
    };
    window.__start = () => {
      base = now + 3000;
      press("Enter", now);
      fixed = false;
    };
    /** En una sala larga solo: `at` es cuando empezo la cuenta. Devuelve la hora actual. */
    window.__sync = (at) => {
      if (at !== undefined) {
        base = at + 3000;
        fixed = false;
      }
      return now;
    };
    /** Corre hasta `ms` de partida (o hasta perder) a `hz` cuadros por segundo. */
    window.__runTo = (ms, hz) => {
      const dt = 1000 / hz;
      while (now < base + ms && !document.querySelector(".overlay--over")) window.__frame(dt);
      return now - base;
    };
  } else {
    window.__start = () => {
      base = performance.now() + 3000;
      press("Enter", performance.now());
      fixed = false;
      // Misma regla que el juego: un cuadro larguisimo no se le cobra al jugador solo.
      let last = performance.now();
      const loop = (t) => {
        if (t - last > 120) base += t - last - 16;
        last = Math.max(t, last);
        due(t);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    };
  }
}

export const read = (page) =>
  page.evaluate(() => ({
    over: !!document.querySelector(".overlay--over"),
    score: Number.parseInt(document.querySelector(".hud__score").textContent, 10),
    line: document.querySelector(".overlay__score").textContent,
  }));
