/**
 * Genera la portada (public/covers/patas-arriba.jpg, 800x800) con las mismas piezas
 * que dibuja el juego.
 *
 *   npm run dev   (en otra terminal)
 *   node scripts/patas-arriba/cover.mjs [archivo de salida]
 */
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { URL_GAME } from "./harness.mjs";

const out = process.argv[2] ?? "public/covers/patas-arriba.jpg";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 800 } });
page.on("pageerror", (e) => console.error(e.message));
await page.goto(URL_GAME);
const data = await page.evaluate(async () => {
  const dir = "/src/games/patas-arriba/render/";
  const [{ buildCityArt, WALL_BAYS, BAY }, { buildBackdrop, drawBackdrop }, cat, { C, FONT }] = await Promise.all(
    ["CityArt.ts", "Backdrop.ts", "CatArt.ts", "palette.ts"].map((f) => import(dir + f)),
  );
  // Se dibuja al doble y se achica al final: bordes limpios.
  const S = 1600;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d");
  const FLOOR = 1376;
  const CEIL = 224;

  // Fondo: el del juego, con el sol en el medio, detras del gato.
  const k = 2.5;
  const back = buildBackdrop(S, S, k);
  drawBackdrop(x, back, S, S, k, 1240, 2);
  const sun = x.createRadialGradient(800, 830, 40, 800, 830, 620);
  sun.addColorStop(0, "rgba(255,246,216,1)");
  sun.addColorStop(0.32, "rgba(255,238,196,0.85)");
  sun.addColorStop(1, "rgba(255,214,150,0)");
  x.fillStyle = sun;
  x.fillRect(0, 0, S, S);
  x.fillStyle = "#fff6da";
  x.beginPath();
  x.arc(800, 830, 330, 0, Math.PI * 2);
  x.fill();

  // Las dos ciudades.
  const art = buildCityArt(3.4, 260);
  const bay = BAY * 3.4;
  const strip = (theme, variant, from, bays, y) => {
    const wall = art.walls[theme][variant];
    const lip = art.lips[theme];
    const w = bays * bay;
    const src = (wall.width / WALL_BAYS) * bays;
    x.drawImage(wall, 0, 0, src, wall.height, from, theme ? y - wall.height : y, w, wall.height);
    x.drawImage(lip, 0, 0, src, lip.height, from, theme ? y - lip.height : y, w, lip.height);
  };
  strip(0, 0, -40, 7, FLOOR);
  strip(0, 2, -40 + 7 * bay, 6, FLOOR);
  strip(1, 2, -90, 5, CEIL);
  strip(1, 0, -90 + 5 * bay, 8, CEIL);

  // El nombre: una palabra colgada de cada ciudad.
  const word = (text, y, size, color, side, flip) => {
    x.save();
    x.translate(S / 2, y);
    x.scale(1, flip ? -1 : 1);
    x.font = `800 ${size}px ${FONT}`;
    x.textAlign = "center";
    x.textBaseline = "alphabetic";
    x.lineJoin = "round";
    const w = x.measureText(text).width;
    x.scale(Math.min(1.2, 1420 / w), 1);
    const m = x.measureText(text);
    const base = m.actualBoundingBoxAscent;
    // Volumen: la misma letra corrida hacia abajo (en pantalla), y el contorno.
    const dy = flip ? -1 : 1;
    x.strokeStyle = C.ink;
    x.lineWidth = 34;
    for (let i = 0; i <= 22; i += 2) x.strokeText(text, 0, base + i * dy);
    x.fillStyle = side;
    for (let i = 22; i > 0; i--) x.fillText(text, 0, base + i * dy);
    x.fillStyle = color;
    x.fillText(text, 0, base);
    x.restore();
  };
  word("PATAS", CEIL + 34, 380, C.cream, "#c98f8a", false);
  word("ARRIBA", FLOOR - 12, 330, "#ffcf3f", "#d9694a", true);

  // La estela: sale de la terraza de abajo y llega al gato.
  const p0 = [-60, 1090];
  const p1 = [260, 1120];
  const p2 = [430, 960];
  const p3 = [760, 830];
  const at = (t) => {
    const u = 1 - t;
    return [0, 1].map((i) => u ** 3 * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t ** 3 * p3[i]);
  };
  for (const [color, extra] of [[C.cream, 16], [C.me, 0]]) {
    x.fillStyle = color;
    for (let t = 0; t <= 1; t += 0.002) {
      const [px, py] = at(t);
      x.beginPath();
      x.arc(px, py, 5 + t * 40 + (extra * Math.min(1, t * 3)) / 1.4, 0, Math.PI * 2);
      x.fill();
    }
  }
  // El gato, enorme.
  const ck = 10;
  const sheet = cat.buildCatSheet(ck, null, C.cream);
  const cw = Math.ceil(cat.CELL_W * ck);
  const ch = Math.ceil(cat.CELL_H * ck);
  const f = cat.F_LEAP;
  const big = document.createElement("canvas");
  big.width = cw;
  big.height = ch;
  const g = big.getContext("2d");
  g.drawImage(sheet, (f % cat.SHEET_COLS) * cw, Math.floor(f / cat.SHEET_COLS) * ch, cw, ch, 0, 0, cw, ch);
  g.setTransform(ck, 0, 0, ck, cat.CAT_OX * ck, cat.CAT_OY * ck);
  // A este tamano el negro liso queda plano: la luna le marca el lomo y la cabeza.
  // `source-atop`: solo pinta donde ya hay gato.
  const glow = (cx, cy, rx, ry, rot) => {
    g.save();
    g.translate(cx, cy);
    g.rotate(rot);
    g.scale(rx, ry);
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    r.addColorStop(0, "rgba(112,88,184,0.62)");
    r.addColorStop(1, "rgba(112,88,184,0)");
    g.fillStyle = r;
    g.globalCompositeOperation = "source-atop";
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  };
  glow(-3, -25.6, 17, 3.8, 0.02);
  glow(23, -37, 6, 3.4, -0.2);
  g.strokeStyle = C.cream;
  g.lineCap = "round";
  g.lineWidth = 0.55;
  for (const [ex, ey] of [[19.5, -30.4], [19, -26.6], [20.4, -23]]) {
    g.beginPath();
    g.moveTo(31, -28.4);
    g.quadraticCurveTo(25, (ey - 29.6) / 2, ex, ey);
    g.stroke();
  }
  x.save();
  x.translate(840, 830);
  x.rotate(-0.27);
  x.drawImage(big, -cat.CAT_OX * ck, (22 - cat.CAT_OY) * ck);
  x.restore();

  const small = document.createElement("canvas");
  small.width = small.height = 800;
  const sx = small.getContext("2d");
  sx.imageSmoothingQuality = "high";
  sx.drawImage(c, 0, 0, 800, 800);
  return small.toDataURL("image/jpeg", 0.88);
});
writeFileSync(out, Buffer.from(data.split(",")[1], "base64"));
await browser.close();
console.log(out);
