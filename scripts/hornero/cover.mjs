/**
 * Dibuja la portada de Hornero (public/covers/hornero.jpg) por codigo: un SVG armado aca
 * y exportado a JPEG de 800x800 con el Chromium de Playwright.
 *
 * Uso: node scripts/hornero/cover.mjs [salida.jpg]
 */
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";

const OUT = process.argv[2] ?? fileURLToPath(new URL("../../public/covers/hornero.jpg", import.meta.url));
const INK = "#321a10";

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const ell = (cx, cy, rx, ry, fill, extra = "") => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const path = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, color, w, extra = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const ink = (w = 7) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"`;

/** Bloque de barro cocido: cara de arriba, frente, brillo y pasto seco. */
function block(x, y, s, rot = 0) {
  const h = s * 0.42;
  const straw = range(9, () => {
    const px = s * (0.12 + rnd() * 0.72);
    const py = s * (0.12 + rnd() * 1.05);
    return line(`M${px} ${py} l${s * (rnd() * 0.16 - 0.05)} ${s * 0.05}`, "#ffd98f", s * 0.022, 'opacity=".75"');
  });
  return `<g transform="translate(${x} ${y}) rotate(${rot} ${s / 2} ${s / 2})">
    <rect x="0" y="${h * 0.5}" width="${s}" height="${s + h * 0.5}" rx="${s * 0.2}" fill="url(#front)" ${ink(s * 0.055)}/>
    <rect x="0" y="0" width="${s}" height="${s * 0.88}" rx="${s * 0.2}" fill="url(#top)" ${ink(s * 0.055)}/>
    ${straw}
    <ellipse cx="${s * 0.33}" cy="${s * 0.17}" rx="${s * 0.2}" ry="${s * 0.055}" fill="#ffe9c4" opacity=".75" transform="rotate(-8 ${s * 0.33} ${s * 0.17})"/>
  </g>`;
}

function shard(x, y, r, rot) {
  const pts = range(5, (i) => {
    const a = (i / 5) * Math.PI * 2;
    const k = r * (0.7 + rnd() * 0.5);
    return `${(Math.cos(a) * k).toFixed(1)},${(Math.sin(a) * k).toFixed(1)} `;
  });
  return `<g transform="translate(${x} ${y}) rotate(${rot})"><polygon points="${pts}" fill="url(#top)" ${ink(5)}/><path d="M${-r * 0.4} ${-r * 0.3} L${r * 0.2} ${-r * 0.45}" stroke="#ffe0b0" stroke-width="4" stroke-linecap="round"/></g>`;
}

function seedFood(x, y, s, rot) {
  return `<g transform="translate(${x} ${y})">${ell(0, s * 1.05, s * 0.8, s * 0.24, "#6b3414", 'opacity=".35"')}
    <g transform="rotate(${rot})">${ell(0, 0, s * 0.62, s, "url(#gold)", ink(5))}${line(`M0 ${-s * 0.55} L0 ${s * 0.55}`, INK, 4.5)}${ell(-s * 0.24, -s * 0.4, s * 0.12, s * 0.22, "#fff6d0", 'opacity=".9"')}</g></g>`;
}

const sky = `
  <rect width="800" height="800" fill="url(#sky)"/>
  <g opacity=".34">${range(18, (i) => {
    const a = (i / 18) * Math.PI * 2;
    const b = a + 0.17;
    return `<polygon points="400,372 ${400 + Math.cos(a) * 900},${372 + Math.sin(a) * 900} ${400 + Math.cos(b) * 900},${372 + Math.sin(b) * 900}" fill="#fff0b8"/>`;
  })}</g>
  <circle cx="400" cy="372" r="150" fill="url(#sun)"/>
  ${path("M0 392 Q90 340 190 376 T400 366 T620 372 T800 350 V480 H0Z", "#a9602f")}
  ${path("M0 420 Q130 380 270 408 T560 402 T800 392 V500 H0Z", "#7d7a35")}
  ${path("M0 436 H800 V800 H0Z", "url(#ground)")}
  <g opacity=".5">${range(9, (i) => `<polygon points="${400 + (i - 4.5) * 96},436 ${400 + (i - 4) * 96},436 ${400 + (i - 4) * 300},800 ${400 + (i - 4.5) * 300},800" fill="#d79a55"/>`)}</g>
  <g opacity=".22" fill="#8a4a1f">${[470, 524, 604, 716].map((y, i) => `<rect x="0" y="${y}" width="800" height="${[20, 34, 48, 60][i]}"/>`).join("")}</g>
  ${range(40, () => {
    const x = rnd() * 800;
    const y = 436 + rnd() * 10;
    return line(`M${x} ${y} l-6 -16 M${x} ${y} l1 -21 M${x} ${y} l8 -15`, "#5f6a2a", 5);
  })}`;

/** El nido de horno, arriba de un poste, a contraluz. */
const nest = `<g transform="translate(6 46)">
  ${path("M92 300 L112 300 L117 452 L88 452Z", "#6a4124", ink(6))}
  ${path("M38 306 C26 226 62 186 106 186 C154 186 182 230 168 306Z", "url(#top)", ink(7))}
  ${path("M112 306 C104 262 116 232 138 234 C158 238 162 274 156 306Z", "#3b1d10", ink(5))}
  ${line("M58 238 q14 -26 36 -30", "#ffe3b4", 8, 'opacity=".8"')}
</g>`;

/** Don Overo: lagarto de sombrero que atraviesa la pared. Mira a la izquierda. */
const overo = `<g transform="translate(604 440)">
  ${ell(70, 168, 210, 34, "#5a2a12", 'opacity=".35"')}
  ${path("M120 60 C210 44 262 20 262 -48 C262 -74 288 -78 292 -50 C304 50 236 128 120 134Z", "url(#overo)", ink(8))}
  ${path("M96 116 q-10 48 -38 52 q30 14 62 -2 q14 -24 16 -52Z", "#6b1f2b", ink(7))}
  ${path("M-10 128 q-26 34 -58 36 q24 18 60 6 q22 -18 30 -42Z", "#6b1f2b", ink(7))}
  ${ell(58, 78, 122, 72, "url(#overo)", ink(8))}
  ${range(4, (i) => ell(10 + i * 40, 40 + Math.abs(i - 1.5) * 5, 11, 29, "#ffc93f", `transform="rotate(8 ${10 + i * 40} 40)"`))}
  ${path("M-20 118 q70 36 150 6 q-60 42 -150 -6Z", "#e8a08a", 'opacity=".55"')}
  <g transform="translate(-74 4) rotate(-6)">
    ${path("M-128 34 C-140 -6 -84 -66 0 -68 C70 -68 98 -20 88 26 C76 74 -10 92 -62 82 C-104 76 -122 60 -128 34Z", "url(#overo)", ink(8))}
    ${path("M-118 40 C-70 48 -20 44 30 22 C22 66 -30 80 -64 74 C-98 68 -112 58 -118 40Z", "#4a0f18", ink(6))}
    ${path("M-104 44 l10 15 12 -13 10 15 12 -14 11 14 12 -15 10 12 11 -15", "none", `stroke="#fff6e2" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"`)}
    ${path("M-60 70 C-92 84 -128 74 -152 92 l-12 -8 m12 8 l-6 14", "none", `stroke="#ff6b6b" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"`)}
    ${ell(-108, 4, 6, 4.5, INK)}
    ${ell(-34, -14, 28, 27, "#fffaf0", ink(6))}
    ${ell(-43, -8, 12, 14, INK)}${ell(-47, -14, 4.5, 5, "#fff")}
    ${line("M-76 -40 L-12 -20", INK, 15)}
    ${ell(-6, -62, 118, 27, "url(#straw)", `${ink(8)} transform="rotate(4 -6 -62)"`)}
    ${path("M-62 -66 C-66 -132 -40 -152 0 -150 C42 -148 60 -124 54 -60 C20 -46 -30 -50 -62 -66Z", "url(#straw)", ink(8))}
    ${path("M-64 -84 C-24 -68 22 -66 56 -78 L54 -58 C20 -46 -30 -50 -62 -64Z", "#a02234", ink(5))}
    ${line("M-40 -128 q16 -12 36 -11 M-84 -66 q-12 6 -10 10", "#fff3c0", 7, 'opacity=".85"')}
  </g>
</g>`;

/** El hornero: corre hacia la izquierda, mirando de reojo para atras. */
const bird = `<g transform="translate(204 596) scale(.88)">
  ${ell(10, 176, 142, 26, "#5a2a12", 'opacity=".4"')}
  ${line("M-16 104 L-62 148 L-98 140 M-62 148 L-84 168 M-62 148 L-58 172", "#5b3b22", 13)}
  ${line("M46 104 L92 142 L118 116 M92 142 L124 146 M92 142 L104 168", "#5b3b22", 13)}
  ${path("M98 10 C150 -8 196 -34 226 -22 C232 4 214 30 186 38 C214 40 220 62 200 74 C160 82 120 74 90 62Z", "#8a3f17", ink(8))}
  ${line("M130 18 L204 -4 M132 42 L190 54", "#5e2810", 6)}
  ${ell(10, 36, 124, 98, "url(#bird)", `${ink(8)} transform="rotate(-8 10 36)"`)}
  ${path("M-98 50 C-84 118 -6 142 54 116 C36 60 -40 18 -98 50Z", "url(#belly)")}
  ${path("M20 -14 C80 -38 138 -8 152 46 C112 78 50 72 22 40Z", "#9a4a1c", ink(7))}
  ${line("M70 36 q32 6 62 -2 M62 14 q36 4 70 -2", "#6e3111", 6)}
  ${ell(-58, -72, 90, 84, "url(#bird)", ink(8))}
  ${path("M-124 -46 C-110 2 -34 10 0 -30 C-10 -58 -110 -78 -124 -46Z", "url(#belly)")}
  ${path("M-132 -14 C-100 26 -6 24 26 -30 L38 -2 C10 48 -96 56 -138 10Z", "url(#scarf)", ink(7))}
  ${path("M26 -20 C62 -44 96 -40 126 -66 C124 -34 108 -14 82 -8 C102 -4 108 12 104 24 C74 24 44 14 24 4Z", "url(#scarf)", ink(7))}
  ${path("M-134 -96 L-222 -70 L-132 -58Z", "url(#beak)", ink(7))}
  ${line("M-206 -72 L-138 -77", INK, 5)}
  ${ell(-96, -92, 25, 28, "#fffaf0", ink(6))}${ell(-40, -94, 31, 34, "#fffaf0", ink(6))}
  ${ell(-86, -90, 12, 15, INK)}${ell(-25, -92, 15, 18, INK)}
  ${ell(-82, -97, 4.5, 5.5, "#fff")}${ell(-20, -100, 5.5, 6.5, "#fff")}
  ${line("M-120 -132 q18 -14 34 -6 M-58 -142 q26 -12 44 6", INK, 9)}
  ${path("M-64 -152 q-8 -36 18 -46 q-4 20 8 28 q8 -20 28 -20 q-14 16 -8 40Z", "#8a3f17", ink(6))}
  ${line("M62 -34 q24 2 40 14 M-104 -128 q10 -16 32 -22", "#ffcf96", 8, 'opacity=".65"')}
</g>`;

/** Titulo en arco, letra por letra, con volumen de barro. */
function title(text) {
  const n = text.length;
  const letters = [...text].map((ch, i) => {
    const k = i - (n - 1) / 2;
    return { ch, x: 400 + k * 98, y: 150 + k * k * 5.2, r: k * 3.6 };
  });
  const row = (dy, attrs) =>
    letters.map((l) => `<text x="${l.x}" y="${l.y + dy}" transform="rotate(${l.r} ${l.x} ${l.y})" ${attrs}>${l.ch}</text>`).join("");
  return `<g font-family="'Baloo 2'" font-weight="800" font-size="164" text-anchor="middle" stroke-linejoin="round">
    ${row(14, `fill="${INK}" stroke="${INK}" stroke-width="42"`)}
    ${row(0, `fill="${INK}" stroke="${INK}" stroke-width="42"`)}
    ${row(8, 'fill="#8f3413" stroke="#8f3413" stroke-width="15"')}
    ${row(0, 'fill="url(#letters)" stroke="#fff3d6" stroke-width="7" paint-order="stroke"')}
  </g>`;
}

const grad = (id, stops, dir = 'x1="0" y1="0" x2="0" y2="1"') =>
  `<linearGradient id="${id}" ${dir}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <defs>
    ${grad("sky", [[0, "#c8372d"], [0.28, "#f0752f"], [0.55, "#ffc45e"]])}
    ${grad("ground", [[0, "#f0b566"], [0.45, "#e3a35a"], [1, "#b8662f"]])}
    ${grad("top", [[0, "#f39a58"], [1, "#d2662f"]])}
    ${grad("front", [[0, "#b9552c"], [1, "#7d2f16"]])}
    ${grad("overo", [[0, "#c23c4e"], [0.55, "#8e2437"], [1, "#5b1424"]])}
    ${grad("straw", [[0, "#ffdf7e"], [1, "#d9952c"]])}
    ${grad("bird", [[0, "#e58a42"], [0.6, "#b95e26"], [1, "#8a3f17"]])}
    ${grad("belly", [[0, "#fff4da"], [1, "#efc98f"]])}
    ${grad("scarf", [[0, "#3fd0cf"], [1, "#10747c"]])}
    ${grad("beak", [[0, "#7a6050"], [1, "#3b2a22"]])}
    ${grad("gold", [[0, "#ffe07a"], [1, "#e59a1e"]])}
    ${grad("letters", [[0, "#ffe9b0"], [0.5, "#ffb04d"], [1, "#ee6f2b"]])}
    <radialGradient id="sun"><stop offset="0" stop-color="#fffbe0"/><stop offset=".6" stop-color="#ffe9a0"/><stop offset="1" stop-color="#ffd06a" stop-opacity="0"/></radialGradient>
    <radialGradient id="edge" cx=".5" cy=".52" r=".75"><stop offset=".62" stop-color="#3a1206" stop-opacity="0"/><stop offset="1" stop-color="#3a1206" stop-opacity=".62"/></radialGradient>
    <radialGradient id="dust"><stop offset="0" stop-color="#ffe6bb" stop-opacity=".95"/><stop offset="1" stop-color="#ffd79a" stop-opacity="0"/></radialGradient>
  </defs>
  ${sky}
  ${nest}
  ${block(688, 372, 92)}${block(604, 366, 88)}
  ${ell(520, 470, 200, 130, "url(#dust)")}
  ${overo}
  ${block(420, 590, 108, -7)}${block(532, 626, 120, 5)}${block(658, 648, 130, -2)}
  ${shard(392, 384, 28, 20)}${shard(338, 456, 20, 70)}${shard(428, 540, 24, 140)}${shard(372, 512, 15, 10)}${shard(318, 384, 14, 40)}${shard(420, 330, 17, 90)}${shard(672, 340, 16, 15)}
  ${seedFood(66, 520, 20, 28)}${seedFood(388, 756, 25, -24)}${seedFood(52, 742, 27, 34)}
  ${bird}
  <rect width="800" height="800" fill="url(#edge)"/>
  ${title("HORNERO")}
</svg>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 800 } });
await page.setContent(
  `<link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@800&display=block" rel="stylesheet"><style>body{margin:0}svg{display:block}</style>${svg}`,
  { waitUntil: "networkidle" },
);
await page.evaluate(() => document.fonts.load("800 164px 'Baloo 2'"));
await page.screenshot({ path: OUT, type: "jpeg", quality: 86 });
await browser.close();
console.log(`portada: ${OUT}`);
