/**
 * Prueba el juego de verdad en Chromium, Firefox y WebKit.
 *
 *   npm run dev -- --port 5173   (en otra terminal)
 *   node scripts/patas-arriba/qa.mjs [semillas=3] [navegador,navegador]
 *
 * En macOS, si Firefox no abre ("Could not find profile folder"), darle una carpeta de
 * usuario propia: CFFIXED_USER_HOME=<carpeta con Library/Application Support/Firefox>.
 *
 * 1. Arranca con teclado y con toque, a 1280x800 y 390x844; sin tocar nada se pierde
 *    solo; el reintento anda; y la consola queda sin errores.
 * 2. Las mismas entradas dan los mismos metros en los tres navegadores a 30, 60 y
 *    120 cuadros por segundo, e iguales a los de la simulacion corrida en Node.
 */
import { chromium, firefox, webkit } from "playwright";
import { initScript, planFor, read, URL_GAME } from "./harness.mjs";

const BROWSERS = { chromium, firefox, webkit };
const SIZES = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
];
const seeds = Array.from({ length: Number(process.argv[2] ?? 3) }, (_, i) => 1000003 * (i + 1));
let failed = 0;
const check = (ok, text) => {
  if (!ok) failed++;
  console.log(`${ok ? "ok " : "MAL"} ${text}`);
};

function watch(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

const only = process.argv[3]?.split(",");
for (const [name, type] of Object.entries(BROWSERS)) {
  if (only && !only.includes(name)) continue;
  const browser = await type.launch();

  for (const viewport of SIZES) {
    for (const how of ["teclado", "toque"]) {
      const context = await browser.newContext({ viewport, hasTouch: true });
      const page = await context.newPage();
      const errors = watch(page);
      await page.goto(URL_GAME);
      await page.waitForSelector(".overlay--start");
      const go = () =>
        how === "teclado" ? page.keyboard.press("Enter") : page.touchscreen.tap(viewport.width / 2, viewport.height * 0.5);
      await go();
      const counted = await page
        .waitForSelector(".countdown.is-shown", { timeout: 1500 })
        .then(() => true, () => false);
      const t0 = Date.now();
      await page.waitForSelector(".overlay--over", { timeout: 15000 });
      const idle = (Date.now() - t0) / 1000 - 3;
      await page.waitForTimeout(700);
      await go();
      const again = await page
        .waitForSelector(".countdown.is-shown", { timeout: 1500 })
        .then(() => true, () => false);
      // Con un toque en el paso justo se cruza el primer hueco.
      await page.waitForSelector(".hud.is-shown", { timeout: 5000 });
      await page.waitForTimeout(1300);
      if (how === "teclado") await page.keyboard.press("Space");
      else await page.touchscreen.tap(viewport.width / 2, viewport.height * 0.5);
      await page.waitForTimeout(1800);
      const alive = await page.evaluate(() => document.querySelector(".hud").classList.contains("is-shown"));
      check(
        counted && again && alive && idle < 6 && errors.length === 0,
        `${name} ${viewport.width}x${viewport.height} ${how}: cuenta ${counted ? "si" : "NO"} · quieto pierde a los ${idle.toFixed(1)} s · ` +
          `reintento ${again ? "si" : "NO"} · cruza el primer hueco ${alive ? "si" : "NO"} · errores ${errors.length}${errors.length ? ` ${errors[0]}` : ""}`,
      );
      await context.close();
    }
  }

  for (const seed of seeds) {
    const plan = planFor(seed, 60);
    const got = [];
    for (const hz of [30, 60, 120]) {
      const context = await browser.newContext({ viewport: SIZES[0] });
      const page = await context.newPage();
      const errors = watch(page);
      await page.addInitScript(initScript, { plan, fake: true });
      await page.goto(URL_GAME);
      await page.waitForSelector(".overlay--start");
      await page.evaluate(() => {
        window.__frame(16);
        window.__start();
      });
      await page.evaluate((rate) => window.__runTo(1e9, rate), hz);
      got.push((await read(page)).score);
      if (errors.length) check(false, `${name} semilla ${seed} a ${hz} Hz: ${errors[0]}`);
      await context.close();
    }
    check(got.every((m) => m === plan.meters), `${name} semilla ${seed}: ${got.join(" / ")} m a 30 / 60 / 120 Hz (la simulacion: ${plan.meters})`);
  }
  await browser.close();
}
console.log(failed ? `\n${failed} pruebas fallaron` : "\nTodo bien");
process.exit(failed ? 1 : 0);
