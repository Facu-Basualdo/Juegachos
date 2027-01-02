/**
 * Graba un video de 30 s del juego (1920x1080 a 60 cuadros, con su sonido): el inicio,
 * una partida sola, una sala con siete rivales y el final. Se graba cuadro por cuadro
 * con el reloj controlado, asi sale fluido en cualquier maquina.
 *
 *   VITE_SUPABASE_URL=http://supabase.test VITE_SUPABASE_ANON_KEY=x npx vite --port 5198
 *   node scripts/patas-arriba/video.ts <salida.mp4>
 *
 * Usa ffmpeg. La sala es simulada: no toca ningun servidor de verdad.
 */
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Page, type WebSocketRoute } from "playwright";
import { Outbox } from "../../src/games/patas-arriba/net/wire.ts";
import { Course } from "../../src/games/patas-arriba/sim/Course.ts";
import { ALIVE, Runner } from "../../src/games/patas-arriba/sim/Runner.ts";
import { hashStr } from "../../src/games/patas-arriba/sim/rng.ts";
import { metersAt } from "../../src/games/patas-arriba/sim/track.ts";
import { initScript, planFor } from "./harness.mjs";
import { solve } from "./solver.ts";

const OUT = process.argv[2] ?? "patas-arriba.mp4";
const BASE = process.env.BASE_URL ?? "http://localhost:5198";
const FPS = 60;
const DT = 1000 / FPS;
const tmp = mkdtempSync(join(tmpdir(), "patas-video-"));
const browser = await chromium.launch();

/** Lo que se agrega solo para el video: subtitulo, tecla que se prende, y el audio. */
function extras(): void {
  // El juego pide un AudioContext: se le da uno que se puede exportar entero, con la
  // hora del reloj controlado.
  let ctx: OfflineAudioContext | null = null;
  class Recorder extends OfflineAudioContext {
    constructor() {
      super(2, 44100 * 100, 44100);
      ctx = this;
    }
    get currentTime(): number {
      return performance.now() / 1000;
    }
    get state(): AudioContextState {
      return "running";
    }
    resume(): Promise<void> {
      return Promise.resolve();
    }
  }
  Object.assign(window, { AudioContext: Recorder });

  const seen = new Map<Animation, number>();
  let key: HTMLElement;
  let pressedAt = -1e9;
  Object.assign(window, {
    __mount: () => {
      const style = document.createElement("style");
      style.textContent = `
        .vid { position: fixed; left: 0; right: 0; bottom: 30px; z-index: 30; display: flex; gap: 16px; justify-content: center; align-items: center; pointer-events: none;
          font: 700 25px "Avenir Next", Futura, sans-serif; color: #fff4dc; }
        .vid__text { padding: 11px 24px; border-radius: 999px; background: rgba(26,16,38,.9); }
        .vid__text:empty { display: none; }
        .vid__key { padding: 9px 26px; border-radius: 12px; background: #fff4dc; color: #1a1026; font-size: 19px; letter-spacing: 1px; box-shadow: 0 6px 0 #1a1026; }
        .vid__key.on { background: #13d3c0; transform: translateY(5px); box-shadow: 0 1px 0 #1a1026; }
        .vid__key[hidden] { display: none; }`;
      document.head.append(style);
      const box = document.createElement("div");
      box.className = "vid";
      box.innerHTML = `<div class="vid__key" hidden>ESPACIO</div><div class="vid__text"></div>`;
      document.body.append(box);
      key = box.querySelector(".vid__key")!;
      window.addEventListener("keydown", (e) => e.code === "Space" && (pressedAt = performance.now()), true);
    },
    __caption: (text: string, showKey: boolean) => {
      document.querySelector(".vid__text")!.textContent = text;
      key.hidden = !showKey;
    },
    /** Las animaciones de CSS corren con el reloj de verdad: se las lleva al controlado. */
    __paint: () => {
      const now = performance.now();
      key.classList.toggle("on", now - pressedAt < 130);
      for (const a of document.getAnimations()) {
        if (!seen.has(a)) seen.set(a, now);
        a.pause();
        a.currentTime = now - seen.get(a)!;
      }
    },
    __audio: async () => {
      if (!ctx) return "";
      const buf = await ctx.startRendering();
      const l = buf.getChannelData(0);
      const out = new Int16Array(l.length);
      for (let i = 0; i < l.length; i++) out[i] = Math.max(-1, Math.min(1, l[i])) * 32767;
      const bytes = new Uint8Array(out.buffer);
      let s = "";
      for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(s);
    },
  });
}

type Win = any;
interface Clip {
  source: string;
  from: number;
  frames: number;
}
const clips: Clip[] = [];
const ff = spawn(
  "ffmpeg",
  ["-loglevel", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-pix_fmt", "yuv420p", join(tmp, "v.mp4")],
  { stdio: ["pipe", "inherit", "inherit"] },
);

async function open(plan: unknown, path: string, setup?: (p: Page) => Promise<void>): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error("ERROR", e.message));
  await page.route("http://supabase.test/**", (r) => r.fulfill({ json: [], headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }));
  await setup?.(page);
  await page.addInitScript(initScript, { plan, fake: true });
  await page.addInitScript(extras);
  await page.goto(BASE + path);
  await page.waitForSelector(".game-canvas");
  await page.waitForTimeout(500);
  await page.evaluate(() => (window as Win).__mount());
  return page;
}
const caption = (page: Page, text: string, key = false): Promise<void> =>
  page.evaluate(([t, k]) => (window as Win).__caption(t, k), [text, key] as const);

async function record(page: Page, source: string, seconds: number, before?: () => void): Promise<void> {
  const frames = Math.round(seconds * FPS);
  clips.push({ source, from: (await page.evaluate(() => performance.now())) / 1000, frames });
  for (let i = 0; i < frames; i++) {
    before?.();
    await page.evaluate((dt) => {
      (window as Win).__frame(dt);
      (window as Win).__paint();
    }, DT);
    const jpg = await page.screenshot({ type: "jpeg", quality: 95 });
    if (!ff.stdin.write(jpg)) await once(ff.stdin, "drain");
  }
}
async function saveAudio(page: Page, source: string): Promise<void> {
  const b64 = await page.evaluate(() => (window as Win).__audio());
  writeFileSync(join(tmp, `${source}.pcm`), Buffer.from(b64, "base64"));
}

// ------------------------------------------------------------- 1. solo (11 s)
const plan = planFor(777, 64);
const solo = await open(plan, "/games/patas-arriba/");
await record(solo, "solo", 1.6);
await solo.evaluate(() => (window as Win).__start());
await record(solo, "solo", 3);
await caption(solo, "El gato corre solo");
await record(solo, "solo", 1.5);
await caption(solo, "Con un botón das vuelta la gravedad", true);
await record(solo, "solo", 4.9);

// ------------------------------------------------------------- 2. sala (9.5 s)
const CODE = "GATOS7";
const seed = hashStr(`${CODE}:1`);
const names = ["Gata", "Lola", "Tomi", "Vale", "Nico", "Sofi", "Juan", "Emi"];
/** Hasta que segundo aguanta cada uno; a dos se los ve perder. */
const lasts = [40, 40, 16, 40, 40, 19, 40, 40];
function planRoom(seconds: number): number[] {
  const course = new Course();
  course.reset(seed);
  const r = new Runner(course);
  r.reset();
  return solve(course, [r], seconds * 120, 4).presses;
}
const scores: unknown[] = [];
const sockets = new Map<string, { ws: WebSocketRoute; join: string }>();
const rivals = names.slice(1).map((name, i) => {
  const course = new Course();
  course.reset(seed);
  const runner = new Runner(course);
  runner.reset();
  const presses = planRoom(lasts[i + 1]).map((p, k) => p - ((i * 3 + k) % 5));
  return { name, runner, presses, next: 0, late: 20 + i * 22, out: new Outbox(name, i + 1), told: false };
});
const wire: { at: number; m: unknown }[] = [];

function stepRivals(t: number): void {
  for (const r of rivals) {
    const to = Math.floor((t - r.late) * 0.12);
    while (r.runner.n < to && r.runner.dead === ALIVE) {
      const press = r.presses[r.next] === r.runner.n + 1;
      if (press) r.next++;
      if (r.runner.step(press)) r.out.flip(r.runner.n);
    }
    if (r.runner.dead !== ALIVE && !r.told) {
      r.told = true;
      r.out.die(r.runner.n);
      scores.push({ round_no: 1, player: r.name, score: metersAt(r.runner.n), finished: true });
    }
    const m = to < 0 ? null : r.out.poll(t, r.runner.n);
    if (m) {
      r.out.sent(t);
      wire.push({ at: t + 70, m });
    }
  }
  const topic = `realtime:patas-arriba:${CODE}:1`;
  const s = sockets.get(topic);
  while (s && wire.length && wire[0].at <= t) {
    s.ws.send(JSON.stringify([s.join, null, topic, "broadcast", { type: "broadcast", event: "flip", payload: wire.shift()!.m }]));
  }
}

const presses = planRoom(lasts[0]);
const room = await open({ seed: 0, presses }, `/games/patas-arriba/?room=${CODE}`, async (page) => {
  await page.addInitScript((n) => localStorage.setItem("mg:nickname", n), names[0]);
  const state = (): unknown => ({
    room: {
      code: CODE, host: names[0], status: "playing", settings: { totalRounds: 3, playlist: null },
      current_round: 1, current_game: "patas-arriba", vote_options: null, deadline: null,
      created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
    },
    players: names, rounds: [{ round_no: 1, game_id: "patas-arriba" }], scores, votes: [],
  });
  await page.route("http://supabase.test/**/rpc/room_state", (r) =>
    r.fulfill({ json: state(), headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } }),
  );
  await page.routeWebSocket(/supabase\.test/, (ws) => {
    ws.onMessage((raw) => {
      if (typeof raw !== "string") return;
      const [join, ref, topic, event] = JSON.parse(raw);
      ws.send(JSON.stringify([join, ref, topic, "phx_reply", { status: "ok", response: { postgres_changes: [] } }]));
      if (event !== "phx_join") return;
      sockets.set(topic, { ws, join });
      const all = Object.fromEntries(names.map((n, i) => [n, { metas: [{ phx_ref: `r${i}` }] }]));
      ws.send(JSON.stringify([join, null, topic, "presence_state", all]));
    });
  });
});
// La cuenta larga cuando la pagina leyo la sala: se la busca cuadro a cuadro.
let start = -1;
for (let i = 0; i < 400 && start < 0; i++) {
  start = await room.evaluate((dt) => {
    const w = window as Win;
    const at = w.__sync();
    w.__frame(dt);
    return document.querySelector(".countdown.is-shown") ? at : -1;
  }, DT);
  await room.waitForTimeout(10);
}
if (start < 0) throw new Error("la sala no arranco");
await room.evaluate((at) => (window as Win).__sync(at), start);
let clock = (await room.evaluate(() => (window as Win).__sync())) - start - 3000;
const tick = (): void => stepRivals((clock += DT));
// Los primeros segundos no se graban.
while (clock < 12300) {
  tick();
  await room.evaluate((dt) => {
    (window as Win).__frame(dt);
    (window as Win).__paint();
  }, DT);
}
await caption(room, "En salas ves a los demás en vivo", true);
await record(room, "sala", 9.5, tick);

// ------------------------------------------------- 3. mas rapido y final (9.5 s)
await caption(solo, "Cada vez va más rápido", true);
const death = ((plan.deathStep as number) / 120) * 1000;
await solo.evaluate((ms) => (window as Win).__runTo(ms, 60), death - 6300);
await solo.evaluate(() => (window as Win).__paint());
await record(solo, "solo", 6.3);
await caption(solo, "");
await record(solo, "solo", 3.2);

ff.stdin.end();
await once(ff, "close");
await saveAudio(solo, "solo");
await saveAudio(room, "sala");
await browser.close();

// --------------------------------------------------------------- audio y union
const parts = clips.map(
  (c, i) => `[${c.source === "solo" ? 1 : 2}:a]atrim=${c.from}:${c.from + c.frames / FPS},asetpts=PTS-STARTPTS[a${i}]`,
);
const pcm = (n: string): string[] => ["-f", "s16le", "-ar", "44100", "-ac", "1", "-i", join(tmp, `${n}.pcm`)];
const done = spawnSync(
  "ffmpeg",
  ["-loglevel", "error", "-y", "-i", join(tmp, "v.mp4"), ...pcm("solo"), ...pcm("sala"),
    "-filter_complex", `${parts.join(";")};${clips.map((_, i) => `[a${i}]`).join("")}concat=n=${clips.length}:v=0:a=1,volume=2.2,alimiter=limit=0.9[a]`,
    "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", OUT],
  { stdio: "inherit" },
);
console.log(done.status === 0 ? OUT : "ffmpeg fallo");
process.exit(done.status ?? 1);
