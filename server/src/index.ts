import { createServer } from "node:http";
import { Server } from "socket.io";
import { fragmentCount, initialCount, wordCount } from "./dictionary.js";
import { registerWordBomb } from "./games/wordbomb.js";
import { registerWordChain } from "./games/wordchain.js";
import { registerPong } from "./games/pong.js";
import { registerBasta } from "./games/basta.js";
import { registerCarRace } from "./games/carrace.js";
import { registerCannonDodge } from "./games/cannondodge.js";
import { registerImpostor } from "./games/impostor.js";
import { registerTelefonoCortado } from "./games/telefonocortado.js";
import { registerImitame } from "./games/imitame.js";
import { registerPaintTurf } from "./games/paintturf.js";
import { registerHotPotato } from "./games/hotpotato.js";
import { registerDerrumbe } from "./games/derrumbe.js";
import { registerHornero } from "./games/hornero.js";
import { registerChoriPan } from "./games/choripan.js";
import { registerLuzRoja } from "./games/luzroja.js";
import { registerPistaLoca } from "./games/pistaloca.js";
import { registerMareaLava } from "./games/marealava.js";
import { registerLaCuerda } from "./games/lacuerda.js";
import { registerLaserShow } from "./games/lasershow.js";
import { registerPool } from "./games/pool.js";
import { registerLobby } from "./games/lobby.js";
import { registerViborita } from "./games/viborita.js";
import { registerCamaleon } from "./games/camaleon.js";
import { VIBORITA_CONFIG } from "./games/viborita-config.js";
import { impostorWordCount } from "./words-impostor.js";

/**
 * Game server autoritativo de tiempo real. v1: Bomba Palabra. Complementa la
 * infra de salas de Supabase (lobby / marcador / rejoin siguen en la DB); el
 * server solo maneja el estado en-ronda en memoria y no toca Supabase.
 *
 * Deploy en Railway: root del servicio = `server/`, build `npm ci && npm run
 * build`, start `node dist/index.js`. Railway inyecta PORT por env.
 */

const PORT = Number(process.env.PORT ?? 8787);
// Origenes permitidos (el deploy de Vercel). "*" en dev; en prod se setea
// ALLOWED_ORIGINS con la lista separada por comas.
const ORIGINS = process.env.ALLOWED_ORIGINS?.split(",").map((s) => s.trim()).filter(Boolean);

// El health check lo consulta el navegador (la landing muestra si el server esta
// vivo), asi que necesita CORS propio: el `cors` del Server de socket.io solo
// cubre el handshake, no este handler HTTP.
function corsOrigin(req: { headers: { origin?: string } }): string | null {
  if (!ORIGINS || ORIGINS.length === 0) return "*";
  const origin = req.headers.origin;
  return origin && ORIGINS.includes(origin) ? origin : null;
}

const httpServer = createServer((req, res) => {
  if (req.url === "/health" || req.url === "/") {
    const allow = corsOrigin(req);
    res.writeHead(200, {
      "content-type": "application/json",
      ...(allow ? { "access-control-allow-origin": allow, vary: "Origin" } : {}),
      "cache-control": "no-store",
    });
    res.end(
      JSON.stringify({
        ok: true,
        words: wordCount(),
        fragments: fragmentCount(),
        initials: initialCount(),
        impostorWords: impostorWordCount(),
        // Sockets conectados ahora mismo. Lo consume el auto-update de la netbook
        // (`update-server.sh --auto`): el restart borra el estado en-ronda, que vive
        // en memoria, asi que espera a que no haya nadie jugando. Ver docs/self-host.md.
        // No cuenta a los de la arena publica de Viborita: es un mapa abierto que casi
        // nunca queda vacio y el deploy no saldria nunca. Ellos reconectan solos
        // despues del reinicio (pierden la vida en curso, no la partida de una sala).
        clients: Math.max(0, io.engine.clientsCount - viboritaStats().publicSockets),
        viborita: viboritaStats(),
      }),
    );
    return;
  }
  res.writeHead(404);
  res.end();
});

const io = new Server(httpServer, {
  cors: { origin: ORIGINS && ORIGINS.length > 0 ? ORIGINS : "*", methods: ["GET", "POST"] },
  // Heartbeat de TODO el server (socket.io no lo configura por namespace). Son los
  // defaults de socket.io, explicitos porque Cloudflare Tunnel corta un WebSocket
  // inactivo a los 100 s: no subirlos por encima de eso. Viven en la config de Viborita.
  pingInterval: VIBORITA_CONFIG.net.pingIntervalMs,
  pingTimeout: VIBORITA_CONFIG.net.pingTimeoutMs,
});

registerWordBomb(io);
registerWordChain(io);
registerPong(io);
registerBasta(io);
registerImpostor(io);
registerTelefonoCortado(io);
registerCarRace(io);
registerCannonDodge(io);
registerImitame(io);
registerPaintTurf(io);
registerHotPotato(io);
registerDerrumbe(io);
registerHornero(io);
registerChoriPan(io);
registerLuzRoja(io);
registerPistaLoca(io);
registerMareaLava(io);
registerLaCuerda(io);
registerLaserShow(io);
registerPool(io);
registerLobby(io);
registerCamaleon(io);
const viboritaStats = registerViborita(io);

httpServer.listen(PORT, () => {
  console.log(
    `[game-server] escuchando en :${PORT} | diccionario ${wordCount()} palabras, ` +
      `${fragmentCount()} fragmentos, ${initialCount()} letras iniciales`,
  );
});
