/**
 * Una sala entera sin Supabase: un servidor local que imita lo justo (la fila de la
 * sala, los puntajes y el canal de Realtime) con demora, variacion y perdidas en los
 * mensajes del juego. Entran dos navegadores de verdad y seis jugadores simulados.
 *
 *   VITE_SUPABASE_URL=http://localhost:5298 VITE_SUPABASE_ANON_KEY=x npx vite --port 5198
 *   node scripts/patas-arriba/fake-room.ts [carpeta para las capturas]
 *
 * NO reemplaza la prueba en una sala real: aca no hay Postgres, ni politicas RLS, ni
 * los limites de mensajes de Supabase.
 */
import { createServer } from "node:http";
import { chromium } from "playwright";
import { WebSocketServer, type WebSocket } from "ws";
import { Outbox } from "../../src/games/patas-arriba/net/wire.ts";
import { Course } from "../../src/games/patas-arriba/sim/Course.ts";
import { ALIVE, Runner } from "../../src/games/patas-arriba/sim/Runner.ts";
import { hashStr } from "../../src/games/patas-arriba/sim/rng.ts";
import { metersAt } from "../../src/games/patas-arriba/sim/track.ts";
import { solve } from "./solver.ts";

const OUT = process.argv[2] ?? ".";
const BASE = process.env.BASE_URL ?? "http://localhost:5198";
const CODE = "PATAS2";
const TOPIC = `realtime:patas-arriba:${CODE}:1`;
const DELAY = 250;
const JITTER = 100;
const LOSS = 0.05;

// ---------------------------------------------------------------- la "base"
const names = ["Mati", "Facu", "Emi", "Lucia", "Tomi", "Vale", "Nico", "Sofi"];
const room: Record<string, unknown> = {
  code: CODE,
  host: "Mati",
  status: "briefing",
  settings: { totalRounds: 1, playlist: ["patas-arriba"] },
  current_round: 1,
  current_game: "patas-arriba",
  vote_options: null,
  deadline: new Date(Date.now() + 9000).toISOString(),
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};
const scores: { round_no: number; player: string; score: number; finished: boolean }[] = [];
let playingAt = 0;

function patch(p: Record<string, unknown>): void {
  Object.assign(room, p, { updated_at: new Date().toISOString() });
  if (room.status === "playing" && !playingAt) playingAt = Date.now();
}
function report(player: string, score: number, finished: boolean): void {
  const old = scores.find((s) => s.player === player);
  if (old) Object.assign(old, { score, finished });
  else scores.push({ round_no: 1, player, score, finished });
  if (room.status === "playing" && scores.length === names.length) patch({ status: "results", deadline: null });
}

const http = createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d));
  req.on("end", () => {
    res.setHeader("access-control-allow-origin", "*");
    res.setHeader("access-control-allow-headers", "*");
    res.setHeader("access-control-allow-methods", "*");
    res.setHeader("content-type", "application/json");
    if (req.method === "OPTIONS") return res.end();
    const url = req.url ?? "";
    if (url.includes("/rpc/room_state")) {
      return res.end(JSON.stringify({ room, players: names, rounds: [{ round_no: 1, game_id: "patas-arriba" }], scores, votes: [] }));
    }
    if (url.includes("/room_round_scores") && req.method === "POST") {
      const s = JSON.parse(body);
      report(s.player, s.score, s.finished);
      return res.end("[]");
    }
    if (url.includes("/rooms") && req.method === "PATCH") {
      const p = JSON.parse(body);
      // El heartbeat no cambia de version la fila.
      if (p.last_active && Object.keys(p).length === 1) return res.end("[]");
      patch(p);
      const one = (req.headers.accept ?? "").includes("vnd.pgrst.object");
      return res.end(JSON.stringify(one ? room : [room]));
    }
    res.end("[]");
  });
});

// ------------------------------------------------------------ el "Realtime"
const wss = new WebSocketServer({ server: http });
const members = new Map<string, Map<WebSocket, { join: string; key?: string }>>();
const flipTimes: number[] = [];

function relay(topic: string, from: WebSocket | null, payload: { event: string; payload: unknown }): void {
  const game = topic === TOPIC;
  if (game) flipTimes.push(Date.now());
  for (const [ws, m] of members.get(topic) ?? []) {
    if (ws === from) continue;
    if (game && Math.random() < LOSS) continue;
    const wait = game ? DELAY + (Math.random() * 2 - 1) * JITTER : 30;
    setTimeout(() => ws.send(JSON.stringify([m.join, null, topic, "broadcast", { type: "broadcast", ...payload }])), wait);
  }
}
function presence(topic: string): void {
  const all = members.get(topic);
  if (!all) return;
  const state: Record<string, unknown> = {};
  let i = 0;
  for (const m of all.values()) if (m.key) state[m.key] = { metas: [{ phx_ref: `r${i++}`, at: 1 }] };
  for (const [ws, m] of all) ws.send(JSON.stringify([m.join, null, topic, "presence_state", state]));
}

wss.on("connection", (ws) => {
  ws.on("message", (raw: Buffer, binary: boolean) => {
    let join = "";
    let ref = "";
    let topic = "";
    let event = "";
    let payload: any;
    if (binary) {
      // Broadcast de usuario: ver el serializer de realtime-js.
      const n = [1, 2, 3, 4, 5].map((i) => raw[i]);
      let o = 7;
      const take = (len: number): string => raw.subarray(o, (o += len)).toString();
      join = take(n[0]);
      ref = take(n[1]);
      topic = take(n[2]);
      event = "broadcast";
      payload = { event: take(n[3]) };
      take(n[4]);
      payload.payload = JSON.parse(raw.subarray(o).toString());
    } else [join, ref, topic, event, payload] = JSON.parse(raw.toString());

    const ok = (): void => ws.send(JSON.stringify([join, ref, topic, "phx_reply", { status: "ok", response: { postgres_changes: [] } }]));
    if (event === "phx_join") {
      if (!members.has(topic)) members.set(topic, new Map());
      members.get(topic)!.set(ws, { join, key: payload?.config?.presence?.key || undefined });
      ok();
      presence(topic);
    } else if (event === "broadcast") relay(topic, ws, { event: payload.event, payload: payload.payload });
    else {
      ok();
      if (event === "presence") presence(topic);
    }
  });
  ws.on("close", () => {
    for (const m of members.values()) m.delete(ws);
  });
});
http.listen(5298);

// --------------------------------------------------- jugadores y navegadores
const seed = hashStr(`${CODE}:1`);
function planFor(seconds: number): { presses: number[]; meters: number } {
  const course = new Course();
  course.reset(seed);
  const start = new Runner(course);
  start.reset();
  const { presses } = solve(course, [start], seconds * 120, 4);
  const r = new Runner(course);
  r.reset();
  let i = 0;
  while (r.dead === ALIVE) {
    const press = presses[i] === r.n + 1;
    if (press) i++;
    r.step(press);
  }
  return { presses, meters: metersAt(r.n) };
}
/** Cada simulado corre su plan con toques apenas distintos, y larga un poco corrido. */
function bot(name: string, seconds: number, late: number): void {
  const { presses } = planFor(seconds);
  const course = new Course();
  course.reset(seed);
  const r = new Runner(course);
  r.reset();
  const out = new Outbox(name, 1 + Math.floor(Math.random() * 1e6));
  const shifted = presses.map((p) => p + Math.round((Math.random() * 2 - 1) * 3));
  let i = 0;
  let done = false;
  setInterval(() => {
    if (!playingAt) return;
    const now = Date.now();
    const to = Math.floor((now - playingAt - 3300 - late) * 0.12);
    if (to < 0) return;
    while (r.n < to && r.dead === ALIVE) {
      const press = shifted[i] === r.n + 1;
      if (press) i++;
      if (r.step(press)) out.flip(r.n);
    }
    if (r.dead !== ALIVE && !done) {
      done = true;
      out.die(r.n);
      report(name, metersAt(r.n), true);
    }
    const m = out.poll(now, r.n);
    if (m) {
      out.sent(now);
      relay(TOPIC, null, { event: "flip", payload: m });
    }
  }, 40);
}
names.slice(2).forEach((n, i) => bot(n, 12 + i * 5, i * 60));

const browser = await chromium.launch();
async function open(name: string, seconds: number, size: { width: number; height: number }) {
  const plan = planFor(seconds);
  const context = await browser.newContext({ viewport: size, hasTouch: true });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(
    ({ name, presses }) => {
      localStorage.setItem("mg:nickname", name);
      // Larga con la ronda: el paso 0 es cuando aparece el puntaje.
      const wait = setInterval(() => {
        if (!document.querySelector(".hud.is-shown")) return;
        clearInterval(wait);
        const base = performance.now();
        let i = 0;
        const loop = (t: number): void => {
          while (i < presses.length && base + (presses[i] - 1) / 0.12 <= t) {
            dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
            i++;
          }
          requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      }, 1);
    },
    { name, presses: plan.presses },
  );
  await page.goto(`${BASE}/games/patas-arriba/?room=${CODE}`);
  return { page, errors, plan };
}
const a = await open("Mati", 22, { width: 1280, height: 800 });
const b = await open("Facu", 31, { width: 390, height: 844 });
const shot = async (n: string): Promise<void> => {
  await a.page.screenshot({ path: `${OUT}/sala-${n}-compu.png` });
  await b.page.screenshot({ path: `${OUT}/sala-${n}-celu.png` });
};
const at = async (s: number): Promise<void> => {
  while (!playingAt || Date.now() < playingAt + s * 1000) await new Promise((r) => setTimeout(r, 20));
};
await new Promise((r) => setTimeout(r, 3500));
await shot("briefing");
await at(2);
await shot("cuenta");
await at(9);
await shot("carrera");
await at(16);
await shot("carrera2");
await at(30.5);
await shot("mirando");
const t0 = Date.now();
while (room.status !== "results" && room.status !== "finished" && Date.now() - t0 < 60000) await new Promise((r) => setTimeout(r, 100));
await new Promise((r) => setTimeout(r, 1500));
await shot("resultados");

const secs = (flipTimes.at(-1)! - flipTimes[0]) / 1000;
let peak = 0;
for (let i = 0, j = 0; i < flipTimes.length; i++) {
  while (flipTimes[i] - flipTimes[j] > 1000) j++;
  peak = Math.max(peak, i - j + 1);
}
console.log(`estado final: ${room.status}`);
console.log("puntajes:", scores.map((s) => `${s.player} ${s.score}${s.finished ? "" : " (parcial)"}`).join(", "));
console.log(`plan: Mati ${a.plan.meters}, Facu ${b.plan.meters}`);
console.log(`canal del juego con 8 jugadores: ${(flipTimes.length / secs).toFixed(1)} mensajes/s de media, pico ${peak} en un segundo`);
console.log(`errores: compu ${a.errors.length} ${a.errors[0] ?? ""} · celu ${b.errors.length} ${b.errors[0] ?? ""}`);
await browser.close();
process.exit(a.errors.length + b.errors.length ? 1 : 0);
