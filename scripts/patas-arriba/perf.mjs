/**
 * Mide 60 segundos de partida real (reloj de verdad) y dice como fueron los cuadros.
 *
 *   node scripts/patas-arriba/perf.mjs [navegador=chromium] [freno de CPU=1] [ancho=1280] [alto=800] [dpr=1] [segundos=60]
 *
 * "trabajo" es lo que tarda el JavaScript de cada cuadro (simular + dibujar): es lo
 * que se compara con los 16.7 ms de una pantalla de 60 Hz. El freno solo existe en
 * Chromium y frena la CPU, no la placa de video.
 */
import { chromium, firefox, webkit } from "playwright";
import { initScript, planFor, read, URL_GAME } from "./harness.mjs";

const [name = "chromium", rate = "1", width = "1280", height = "800", dpr = "1", seconds = "60"] = process.argv.slice(2);
const browser = await { chromium, firefox, webkit }[name].launch(
  name === "chromium" ? { channel: "chromium", args: ["--enable-gpu", "--use-angle=metal", "--ignore-gpu-blocklist"] } : {},
);
const context = await browser.newContext({
  viewport: { width: Number(width), height: Number(height) },
  deviceScaleFactor: Number(dpr),
});
const page = await context.newPage();
const plan = planFor(777, Number(seconds) + 1);
await page.addInitScript(() => {
  const raf = window.requestAnimationFrame.bind(window);
  window.__work = [];
  window.__gaps = [];
  let last = 0;
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      const a = performance.now();
      cb(t);
      // Solo el bucle del juego: el de los toques termina en microsegundos.
      if (cb.name === "tick" || String(cb).includes("compose")) {
        window.__work.push(performance.now() - a);
        if (last) window.__gaps.push(t - last);
        last = t;
      }
    });
});
await page.addInitScript(initScript, { plan, fake: false });
await page.goto(URL_GAME);
await page.waitForSelector(".overlay--start");
await page.waitForTimeout(1200);
if (Number(rate) > 1) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(rate) });
}
const gpu = await page.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl");
  const ext = gl?.getExtension("WEBGL_debug_renderer_info");
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "?";
});
await page.evaluate(() => window.__start());
await page.waitForSelector(".hud.is-shown", { timeout: 15000 });
await page.evaluate(() => {
  window.__work.length = 0;
  window.__gaps.length = 0;
});
await page.waitForTimeout(Number(seconds) * 1000);
const r = await page.evaluate(() => ({ work: window.__work, gaps: window.__gaps }));
const s = await read(page);
await browser.close();

const q = (list, f) => [...list].sort((a, b) => a - b)[Math.floor(f * (list.length - 1))];
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
console.log(
  `${name} CPU/${rate} ${width}x${height}@${dpr}: ${(1000 / mean(r.gaps)).toFixed(1)} fps de media · cuadro p95 ${q(r.gaps, 0.95).toFixed(1)} ms, p99 ${q(r.gaps, 0.99).toFixed(1)} ms, peor ${q(r.gaps, 1).toFixed(0)} ms · ` +
    `cuadros de mas de 25 ms: ${((r.gaps.filter((g) => g > 25).length / r.gaps.length) * 100).toFixed(2)}% · ` +
    `trabajo p50 ${q(r.work, 0.5).toFixed(1)} ms, p95 ${q(r.work, 0.95).toFixed(1)} ms · ${s.over ? "TERMINO antes" : `${s.score} m`} · ${gpu}`,
);
