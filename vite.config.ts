import { defineConfig, type Connect, type Plugin } from "vite";
import { resolve } from "node:path";
import { existsSync, readdirSync } from "node:fs";
import { seoPlugin } from "./scripts/seo/plugin";

const root = __dirname;
const gamesDir = resolve(root, "games");

// Vercel Web Analytics (sin cookies) en todas las paginas: el snippet que Vercel
// documenta para sitios sin framework. Solo en el build: `/_vercel/insights/` lo sirve
// Vercel en el deploy, y en `npm run dev` daria 404 en cada pagina.
const VERCEL_ANALYTICS = `<script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>
    <script defer src="/_vercel/insights/script.js"></script>`;

function vercelAnalytics(): Plugin {
  return {
    name: "vercel-analytics",
    apply: "build",
    transformIndexHtml: (html) => html.replace("</head>", `    ${VERCEL_ANALYTICS}
  </head>`),
  };
}

// `/reportes` -> `/reportes/`. Sin la barra, Vite sirve la landing en vez de la pagina;
// Vercel lo resuelve solo, asi que esto es para `npm run dev` y `npm run preview`.
function trailingSlash(): Plugin {
  const redirect: Connect.NextHandleFunction = (req, res, next) => {
    const [path, query] = (req.url ?? "").split("?");
    if (!/^(\/[\w-]+)+$/.test(path) || !existsSync(resolve(root, `.${path}`, "index.html"))) return next();
    res.writeHead(302, { Location: `${path}/${query ? `?${query}` : ""}` });
    res.end();
  };
  return {
    name: "trailing-slash",
    configureServer: (server) => void server.middlewares.use(redirect),
    configurePreviewServer: (server) => void server.middlewares.use(redirect),
  };
}

function collectHtmlEntries(): Record<string, string> {
  const entries: Record<string, string> = {
    main: resolve(root, "index.html"),
  };

  // Pagina de salas multijugador (no es un juego, no vive bajo games/).
  const roomsHtml = resolve(root, "rooms/index.html");
  if (existsSync(roomsHtml)) entries.rooms = roomsHtml;

  // La Isla: la sala 3D (src/lobby3d/). Tampoco es un juego.
  const lobbyHtml = resolve(root, "rooms/lobby/index.html");
  if (existsSync(lobbyHtml)) entries.lobby3d = lobbyHtml;

  // Pagina del salon de la fama (ranking de lideres de salas). Tampoco es juego.
  const fameHtml = resolve(root, "fame/index.html");
  if (existsSync(fameHtml)) entries.fame = fameHtml;

  // Pagina de feedback de los jugadores (src/feedback/). Tampoco es juego.
  const feedbackHtml = resolve(root, "feedback/index.html");
  if (existsSync(feedbackHtml)) entries.feedback = feedbackHtml;

  // Lectura privada del feedback, con clave (src/reportes/). Tampoco es juego.
  const reportesHtml = resolve(root, "reportes/index.html");
  if (existsSync(reportesHtml)) entries.reportes = reportesHtml;

  for (const dirent of readdirSync(gamesDir, { withFileTypes: true })) {
    if (!dirent.isDirectory()) continue;
    const htmlPath = resolve(gamesDir, dirent.name, "index.html");
    if (existsSync(htmlPath)) entries[dirent.name] = htmlPath;
  }

  return entries;
}

export default defineConfig({
  // SEO / GEO: head de cada juego, texto para bots, sitemap, robots y llms.txt
  // (scripts/seo/plugin.ts, todo generado desde los meta.ts).
  plugins: [seoPlugin(root), vercelAnalytics(), trailingSlash()],
  build: {
    rollupOptions: {
      input: collectHtmlEntries(),
    },
  },
});
