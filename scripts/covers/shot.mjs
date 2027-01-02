/**
 * Portada hecha por codigo: abre `scripts/covers/<id>/index.html` con el Vite del repo,
 * espera a que la escena avise (`window.__ready = true`) y la guarda en
 * `public/covers/<id>.jpg` a 800x800, por debajo de 300 KB.
 *
 *   node scripts/covers/shot.mjs buscaoro [salida.jpg]
 */
import { statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const id = process.argv[2];
if (!id) throw new Error("falta el id del juego");
const root = resolve(import.meta.dirname, "../..");
const out = resolve(process.argv[3] ?? `${root}/public/covers/${id}.jpg`);

const server = await createServer({ root, server: { port: 0, strictPort: false }, logLevel: "error" });
await server.listen();
const url = `http://localhost:${server.httpServer.address().port}/scripts/covers/${id}/index.html`;
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
// Se dibuja al doble y se achica: los bordes quedan suaves.
const page = await browser.newPage({ viewport: { width: 800, height: 800 }, deviceScaleFactor: 2 });
page.on("pageerror", (e) => console.error("error en la portada:", e.message));
await page.goto(url);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
const png = (await page.screenshot({ type: "png" })).toString("base64");
const shrink = await browser.newPage({ viewport: { width: 800, height: 800 } });
let quality = 0.92;
let buf;
do {
  const data = await shrink.evaluate(
    async ([src, q]) => {
      const img = new Image();
      img.src = `data:image/png;base64,${src}`;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = c.height = 800;
      const x = c.getContext("2d");
      x.imageSmoothingQuality = "high";
      x.drawImage(img, 0, 0, 800, 800);
      return c.toDataURL("image/jpeg", q).split(",")[1];
    },
    [png, quality],
  );
  buf = Buffer.from(data, "base64");
  quality -= 0.05;
} while (buf.length > 290_000 && quality > 0.5);
writeFileSync(out, buf);
console.log(`${out}: ${(statSync(out).size / 1024).toFixed(0)} KB`);
await browser.close();
await server.close();
