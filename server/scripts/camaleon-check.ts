/**
 * Verificacion de las reglas de Camaleon sin red:  npm run check:camaleon
 * Corre partidas enteras con una sala falsa y las fases acortadas (unos segundos en
 * total). Sale con codigo 1 si algo falla.
 */
import type { CmInit, CmShot, CmState } from "../src/protocol.js";
import type { GameRoom } from "../src/rooms.js";
import {
  CAMALEON_CONFIG,
  CamaleonSim,
  MAP_IDS,
  hiderScore,
  planTurns,
  seekerScore,
  whistlePoints,
  type CamaleonConfig,
} from "../src/games/camaleon.js";

let failures = 0;
let checks = 0;
function check(name: string, ok: boolean, detail = ""): void {
  checks++;
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? "  " + detail : ""}`);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Sala falsa: guarda todo lo que le llega a cada jugador. */
class FakeRoom {
  readonly code: string;
  readonly online = new Set<string>();
  readonly inbox = new Map<string, { event: string; payload: unknown }[]>();

  constructor(code: string) {
    this.code = code;
  }

  isConnected(nick: string): boolean {
    return this.online.has(nick);
  }

  broadcast(event: string, payload: unknown): void {
    for (const nick of this.online) this.emitTo(nick, event, payload);
  }

  emitTo(nick: string, event: string, payload: unknown): void {
    if (!this.online.has(nick)) return;
    const box = this.inbox.get(nick) ?? [];
    box.push({ event, payload: structuredClone(payload) });
    this.inbox.set(nick, box);
  }

  of<T>(nick: string, event: string): T[] {
    return (this.inbox.get(nick) ?? []).filter((m) => m.event === event).map((m) => m.payload as T);
  }

  last<T>(nick: string, event: string): T | undefined {
    return this.of<T>(nick, event).at(-1);
  }

  clear(): void {
    this.inbox.clear();
  }
}

const FAST: CamaleonConfig = {
  ...CAMALEON_CONFIG,
  startGraceMs: 150,
  introMs: 60,
  paintMs: 260,
  paintBonusMs: 0,
  readyCutMs: 40,
  lockMs: 60,
  huntBaseMs: 300,
  huntPerHiderMs: 0,
  huntMinMs: 300,
  huntMaxMs: 300,
  revealPerSurvivorMs: 20,
  revealMaxShowMs: 60,
  revealTableMs: 40,
  goneMs: 120,
  tickMs: 5,
  snapMs: 10,
  stateSyncMs: 50,
  shotCooldownMs: 15,
  whistleCooldownMs: 60,
  autoWhistleMs: [100],
  shuffle: false,
};

class Table {
  readonly room: FakeRoom;
  readonly sim: CamaleonSim;
  readonly roster: string[];
  private readonly round: number;

  constructor(code: string, roster: string[], cfg: Partial<CamaleonConfig> = {}, round = 1) {
    this.room = new FakeRoom(code);
    this.roster = roster;
    this.round = round;
    this.sim = new CamaleonSim(this.room as unknown as GameRoom, { ...FAST, ...cfg });
  }

  join(...nicks: string[]): void {
    for (const nick of nicks) {
      this.room.online.add(nick);
      this.enter(nick);
    }
  }

  /** Lo que manda una pestana al entrar: `match` es la partida que recuerda, 0 si ninguna. */
  enter(nick: string, match = 0, round = this.round): void {
    this.sim.join(nick, this.roster, { round, match });
  }

  /** El numero de partida que le dieron a ese jugador en su ultima entrada. */
  matchOf(nick: string): number {
    return this.room.last<{ match: number }>(nick, "cm:init")?.match ?? -1;
  }

  leave(nick: string): void {
    this.room.online.delete(nick);
    this.sim.leave();
  }

  send(nick: string, event: string, payload: unknown = {}): void {
    this.sim.message(nick, event, payload);
  }

  state(nick = [...this.room.online][0]): CmState {
    return this.room.last<CmState>(nick, "cm:state")!;
  }

  /** Planta a todos los conectados, cada uno en su lugar. */
  place(): void {
    this.roster.forEach((nick, i) => {
      if (this.room.online.has(nick)) this.send(nick, "cm:pos", at(i * 2 - 4, 0));
    });
  }

  async until(phase: string, turn = -1, ms = 3000): Promise<boolean> {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const s = this.state();
      if (s && s.phase === phase && (turn < 0 || s.turn === turn)) return true;
      await sleep(3);
    }
    return false;
  }
}

const at = (x: number, z: number, s = 0) => ({ x, y: 0, z, r: 0, p: 0, s, m: 0 });
const bytes = (n: number, v = 1) => new Uint8Array(n).fill(v);

// ------------------------------------------------------------------ reparto y puntos

console.log("--- reparto de las tandas");
for (let n = 2; n <= 8; n++) {
  const plan = planTurns(Array.from({ length: n }, (_, i) => i));
  const flat = plan.flat().sort((a, b) => a - b);
  check(`${n} jugadores: cada uno busca una vez`, flat.length === n && flat.every((v, i) => v === i), JSON.stringify(plan.map((t) => t.length)));
  check(`${n} jugadores: nunca mas buscando que escondidos`, plan.every((t) => t.length > 0 && t.length <= n - t.length));
  check(`${n} jugadores: ${n === 2 || n === 4 ? 2 : 3} tandas`, plan.length === (n === 2 || n === 4 ? 2 : 3));
}

console.log("--- puntos");
check("salvarse vale 100", hiderScore(1, true, 0) === 100);
check("salvarse chiflando", hiderScore(1, true, 24) === 124);
check("encontrado a la mitad vale 30", hiderScore(0.5, false, 0) === 30);
check("encontrar a todos al instante", seekerScore(3, 3, 1, 3) === 170);
check("encontrar a uno de dos no lleva extra por tiempo", seekerScore(1, 2, 0.5, 1) === 60);
check("no encontrar a nadie vale 0", seekerScore(0, 2, 0, 0) === 0);
check("chiflar cerca vale mas", whistlePoints(2) > whistlePoints(5) && whistlePoints(5) > whistlePoints(9));

// ------------------------------------------------------------------ partida de a dos

console.log("--- partida entera de a dos");
{
  const t = new Table("DOS", ["Ana", "Beto"]);
  t.join("Ana");
  check("con uno solo espera", t.state().phase === "waiting");
  t.join("Beto");
  const first = t.matchOf("Ana");
  check("a los dos les toca el mismo numero de partida", first > 0 && first === t.matchOf("Beto"));
  const s0 = t.state();
  check("con los dos larga en el acto", s0.phase === "intro" && s0.turns === 2, `${s0.phase} ${s0.turns}`);
  check("roles", s0.role.join() === "seek,hide", s0.role.join());
  check("mapa conocido y el que viene es otro", MAP_IDS.includes(s0.map) && MAP_IDS.includes(s0.next) && s0.map !== s0.next);
  const firstMap = s0.map;

  await t.until("paint");
  t.send("Ana", "cm:pos", at(1, 1));
  t.send("Beto", "cm:pos", at(3, 2, 4));
  t.send("Beto", "cm:paint", bytes(100, 7));
  await sleep(40);
  check("mientras pinta, el que busca no recibe donde esta", t.room.of("Ana", "cm:snap").length === 0);
  check("ni su pintura", t.room.of("Ana", "cm:paint").length === 0);
  check("el que se esconde tampoco ve al que busca", t.room.of("Beto", "cm:snap").length === 0);
  t.send("Ana", "cm:shot", { o: [1, 1.5, 1], h: [3, 1, 2], n: [0, 0, 1], t: 1 });
  check("en la fase de pintura no se dispara", t.room.of("Ana", "cm:shot").length === 0);

  // F5 en plena pintura: vuelve a su lugar y con lo pintado.
  t.leave("Beto");
  t.room.clear();
  t.join("Beto");
  const init = t.room.last<CmInit>("Beto", "cm:init")!;
  check("F5: le devuelve su lugar y su pose", init.me?.x === 3 && init.me?.z === 2 && init.me?.s === 4, JSON.stringify(init.me));
  check("F5: le devuelve su pintura", t.room.last<{ seat: number; d: Uint8Array }>("Beto", "cm:paint")?.d.length === 100);

  // Listo: corta la fase.
  const before = t.state().msLeft;
  t.send("Beto", "cm:ready", { on: true });
  const after = t.state().msLeft;
  check("todos listos: la fase se acorta", before > 60 && after <= 40, `${before} -> ${after}`);

  await t.until("lock");
  t.send("Beto", "cm:pos", at(3.2, 2, 4));
  t.send("Beto", "cm:paint", bytes(120, 9));
  await t.until("hunt");
  t.send("Beto", "cm:pos", at(-5, -5, 4));
  await sleep(25);
  const snap = t.room.last<{ p: number[] }>("Ana", "cm:snap");
  check("al salir a buscar recibe el lugar final", snap?.p[1] === 3.2 && snap?.p[6] === 4, JSON.stringify(snap?.p));
  check("y la ultima pintura", t.room.last<{ d: Uint8Array }>("Ana", "cm:paint")?.d.length === 120);
  check("plantado: ya no se puede mover", snap?.p[1] === 3.2);

  // Tiros.
  t.send("Ana", "cm:pos", at(3, 4.8));
  const ammo0 = t.state().ammo[0];
  check("bolitas: base + 2 por escondido", ammo0 === 7, String(ammo0));
  t.send("Beto", "cm:shot", { o: [3, 1.5, 2], h: [3, 1, 2], n: [0, 0, 1], t: 0 });
  check("el que se esconde no dispara", t.room.of("Ana", "cm:shot").length === 0);
  t.send("Ana", "cm:shot", { o: [9, 1.5, 9], h: [3, 1, 2], n: [0, 0, 1], t: 1 });
  check("un tiro que no sale de donde esta no vale", t.room.of("Ana", "cm:shot").length === 0);
  t.send("Ana", "cm:shot", { o: [3, 1.5, 5], h: [8, 1, 2], n: [0, 0, 1], t: 1 });
  let sh = t.room.last<CmShot>("Beto", "cm:shot")!;
  check("pegar lejos del cuerpo cuenta como errado", sh.t === -1 && sh.ammo === 6, JSON.stringify(sh));
  t.send("Ana", "cm:shot", { o: [3, 1.5, 5], h: [3.2, 1, 2], n: [0, 0, 1], t: 1 });
  check("enfriamiento entre tiros", t.room.of("Beto", "cm:shot").length === 1);

  // Chiflido.
  t.send("Beto", "cm:whistle");
  const w = t.room.last<{ seat: number; pts: number; auto: boolean }>("Ana", "cm:whistle");
  check("chiflar a 3 m o menos: 12 puntos", w?.seat === 1 && w.pts === 12 && !w.auto, JSON.stringify(w));
  t.send("Beto", "cm:whistle");
  check("chiflar tiene enfriamiento", t.room.of("Ana", "cm:whistle").length === 1);

  await sleep(20);
  t.send("Ana", "cm:shot", { o: [3, 1.5, 5], h: [3.2, 1, 2.1], n: [0, 0, 1], t: 1 });
  sh = t.room.last<CmShot>("Beto", "cm:shot")!;
  check("piedra libre", sh.t === 1 && sh.ammo === 7, JSON.stringify(sh));
  const r = t.state();
  check("encontrados todos: pasa a mostrar", r.phase === "reveal" && r.reason === "all", `${r.phase} ${r.reason}`);
  check("quien lo encontro", r.found[1] === 0 && r.by[1] === 0);
  check("puntos de la tanda", r.gain[0] > 110 && r.gain[0] <= 150 && r.gain[1] >= 12 && r.gain[1] < 60, r.gain.join());
  const [g0, g1] = r.gain;

  check("segunda tanda", await t.until("intro", 1));
  const s1 = t.state();
  check("se dan vuelta los roles", s1.role.join() === "hide,seek", s1.role.join());
  check("cambia el mapa", s1.map !== firstMap && s1.next === "");
  check("los puntos pasan al total", s1.total[0] === g0 && s1.total[1] === g1 && s1.gain.join() === "0,0");

  await t.until("paint", 1);
  t.send("Ana", "cm:pos", at(0, 0));
  t.send("Beto", "cm:pos", at(9, 9));
  t.room.clear();
  await t.until("reveal", 1);
  const r1 = t.state();
  check("vencido el tiempo se salva", r1.reason === "time" && r1.gain[0] === 100 && r1.gain[1] === 0, `${r1.reason} ${r1.gain}`);
  const auto = t.room.of<{ auto: boolean; pts: number }>("Beto", "cm:whistle");
  check("al final chifla solo, sin puntos", auto.length === 1 && auto[0].auto && auto[0].pts === 0, JSON.stringify(auto));
  check("termina la partida", await t.until("over"));
  const end = t.state();
  check("totales", end.total[0] === g0 + 100 && end.total[1] === g1 && end.reason === "", end.total.join());

  // F5 en la tabla final: la pestana recuerda la partida y vuelve a la misma tabla.
  t.enter("Ana", first);
  check("un F5 en el final devuelve el final", t.state().phase === "over" && t.state().total[0] === end.total[0] && t.matchOf("Ana") === first);

  // Revancha: misma sala y otra vez la ronda 1, pero la sala ya hizo olvidar la partida.
  t.enter("Ana");
  check("la revancha arranca limpia", t.state().phase === "waiting" && t.state().total.join() === "0,0");
  check("con otro numero", t.matchOf("Ana") > first);
  check("y no cuenta al que sigue mirando la partida anterior", t.state().on.join() === "true,false", t.state().on.join());
  t.enter("Beto");
  check("con los dos adentro, larga", t.state().phase === "intro" && t.matchOf("Beto") === t.matchOf("Ana"));
  t.sim.dispose();
}

// ------------------------------------------------------------------ que partida es

console.log("--- partidas y rondas de la misma sala");
{
  const t = new Table("RONDA", ["Ana", "Beto"], {}, 3);
  t.join("Ana", "Beto");
  const third = t.matchOf("Ana");
  await t.until("paint");
  t.enter("Beto", third - 5000, 2);
  check("una pagina de la ronda anterior no toca la partida en curso", t.state().phase === "paint" && t.matchOf("Beto") === third);
  t.enter("Beto", third);
  check("un F5 sigue en la misma", t.state().phase === "paint" && t.matchOf("Beto") === third);
  t.enter("Beto", third - 5000);
  check("el que vuelve con un numero viejo entra a la que hay", t.state().phase === "paint" && t.matchOf("Beto") === third);
  t.enter("Ana", 0, 4);
  check("la ronda siguiente es otra partida", t.state().phase === "waiting" && t.matchOf("Ana") > third);
  t.enter("Beto", 0, 4);
  await t.until("paint");
  // La sala volvio al lobby y arranco de nuevo desde la 1, con la partida anterior a medias.
  t.enter("Ana", 0, 1);
  check("y la revancha vuelve a contar desde la 1", t.state().phase === "waiting" && t.state().on.join() === "true,false");
  t.sim.dispose();
}

// ------------------------------------------------------------------ bolitas

console.log("--- sin bolitas");
{
  const t = new Table("TIRO", ["Ana", "Beto", "Caro"], { huntBaseMs: 2000, huntMinMs: 2000, huntMaxMs: 2000, ammoBase: 1, ammoPerHider: 1 });
  t.join("Ana", "Beto", "Caro");
  await t.until("paint");
  t.send("Ana", "cm:pos", at(0, 0));
  t.send("Beto", "cm:pos", at(2, 0));
  t.send("Caro", "cm:pos", at(-2, 0));
  await t.until("hunt");
  const n = t.state().ammo[0];
  for (let i = 0; i < n; i++) {
    t.send("Ana", "cm:shot", { o: [0, 1.5, 0], h: [0, 0, 5], n: [0, 0, 1], t: -1 });
    await sleep(20);
  }
  const s = t.state();
  check("sin bolitas se termina la tanda", s.phase === "reveal" && s.reason === "ammo", `${n} tiros -> ${s.phase} ${s.reason}`);
  check("los dos se salvan", s.gain[1] === 100 && s.gain[2] === 100 && s.gain[0] === 0, s.gain.join());
  t.sim.dispose();
}

// ------------------------------------------------------------------ pintura

console.log("--- pintura");
{
  const t = new Table("PINT", ["Ana", "Beto", "Caro"], { paintMs: 1200 });
  t.join("Ana", "Beto", "Caro");
  await t.until("paint");
  for (const [n, x] of [["Ana", 0], ["Beto", 2], ["Caro", -2]] as const) t.send(n, "cm:pos", at(x, 0));
  t.send("Beto", "cm:paint", bytes(50));
  check("los escondidos se ven pintar entre ellos", t.room.of("Caro", "cm:paint").length === 1);
  check("el que busca no", t.room.of("Ana", "cm:paint").length === 0);
  t.send("Beto", "cm:paint", bytes(50));
  check("envios seguidos se frenan", t.room.of("Caro", "cm:paint").length === 1);
  await sleep(380);
  t.send("Beto", "cm:paint", bytes(500_000));
  check("una pintura gigante se descarta", t.room.of("Caro", "cm:paint").length === 1);
  t.send("Beto", "cm:paint", "hola");
  check("algo que no es binario se descarta", t.room.of("Caro", "cm:paint").length === 1);
  t.send("Beto", "cm:paint", bytes(60));
  check("pasado el freno entra", t.room.of("Caro", "cm:paint").length === 2);
  await sleep(20);
  const snap = t.room.last<{ p: number[] }>("Caro", "cm:snap");
  check("los escondidos se ven entre ellos", snap?.p.length === 8 && snap.p[0] === 1, JSON.stringify(snap?.p));
  await t.until("hunt");
  t.send("Beto", "cm:paint", bytes(61));
  check("la ultima pintura entra tarde", (t.room.last<{ d: Uint8Array }>("Ana", "cm:paint")?.d.length ?? 0) === 61);
  t.sim.dispose();
}

// ------------------------------------------------------------------ gente que falta o se va

console.log("--- ausentes y desconectados");
{
  const t = new Table("FALTA", ["Ana", "Beto", "Caro"]);
  t.join("Ana", "Beto");
  check("faltando uno, espera", t.state().phase === "waiting");
  check("vencida la espera larga con los que hay", await t.until("intro"));
  const s = t.state();
  check("dos tandas (son dos)", s.turns === 2 && s.role.join() === "seek,hide,out", s.role.join());
  t.join("Caro");
  check("el que llega tarde mira", t.state().role[2] === "out");
  await t.until("intro", 1);
  check("y entra en la proxima", t.state().role.join() === "hide,seek,hide", t.state().role.join());
  t.sim.dispose();
}
{
  const t = new Table("SOLO", ["Ana", "Beto"]);
  t.join("Ana");
  check("uno solo: termina sin jugar", await t.until("over", -1, 1500));
  check("con el motivo", t.state().reason === "alone" && t.state().turns === 0);
  t.sim.dispose();
}
{
  const t = new Table("SEVA", ["Ana", "Beto"], { paintMs: 2000 });
  t.join("Ana", "Beto");
  await t.until("paint");
  t.leave("Ana");
  await sleep(60);
  check("un corte corto no termina nada", t.state("Beto").phase === "paint");
  t.join("Ana");
  await sleep(140);
  check("si vuelve sigue", t.state("Beto").phase === "paint");
  t.leave("Ana");
  check("si no vuelve y queda uno solo, termina", await t.until("over"));
  check("motivo", t.state("Beto").reason === "alone");
  t.sim.dispose();
}
{
  const t = new Table("BUSCA", ["Ana", "Beto", "Caro"], { paintMs: 2000 });
  t.join("Ana", "Beto", "Caro");
  await t.until("paint");
  t.send("Beto", "cm:pos", at(2, 0));
  t.send("Caro", "cm:pos", at(-2, 0));
  t.leave("Ana");
  check("se va el que busca: se corta la tanda", await t.until("reveal"));
  const s = t.state();
  check("los escondidos no pierden nada", s.reason === "gone" && s.gain.join() === "0,100,100", `${s.reason} ${s.gain}`);
  await t.until("intro", 1);
  check("la tanda que viene sigue con los que quedan", t.state().role.join() === "out,seek,hide", t.state().role.join());
  await t.until("intro", 2);
  check("ultima tanda", t.state().role.join() === "out,hide,seek", t.state().role.join());
  t.sim.dispose();
}
{
  // El buscador de la tanda siguiente se fue: busca otro, y siempre queda alguien escondido.
  const t = new Table("REEMP", ["Ana", "Beto", "Caro"]);
  t.join("Ana", "Beto", "Caro");
  await t.until("paint");
  t.place();
  await t.until("hunt");
  t.leave("Beto");
  await t.until("intro", 1);
  const s = t.state();
  check("reemplazo del que tenia que buscar", s.role[1] === "out" && s.role.filter((r) => r === "seek").length === 1 && s.role.filter((r) => r === "hide").length === 1, s.role.join());
  t.sim.dispose();
}

{
  // Uno que nunca llego a pararse en el mapa (no le cargo, o se cayo): no se salva gratis.
  const t = new Table("NUNCA", ["Ana", "Beto", "Caro"]);
  t.join("Ana", "Beto", "Caro");
  await t.until("paint");
  t.send("Beto", "cm:pos", at(2, 0));
  await t.until("hunt");
  const s = t.state();
  check("el que no se planto queda afuera de la tanda", s.role.join() === "seek,hide,out" && s.ammo[0] > 0, s.role.join());
  await t.until("reveal");
  check("y no suma nada", t.state().gain.join() === "0,100,0", t.state().gain.join());
  await t.until("intro", 1);
  check("en la tanda que viene vuelve a jugar", t.state().role.join() === "hide,seek,hide", t.state().role.join());
  t.sim.dispose();
}
{
  const t = new Table("NADIE", ["Ana", "Beto"]);
  t.join("Ana", "Beto");
  await t.until("lock");
  check("sin nadie escondido no hay busqueda", await t.until("reveal"));
  check("y no suma nadie", t.state().reason === "gone" && t.state().gain.join() === "0,0", `${t.state().reason} ${t.state().gain}`);
  t.sim.dispose();
}
{
  const time = async (roster: string[]) => {
    const t = new Table(`TIEMPO${roster.length}`, roster, { paintBonusMs: 500 });
    t.join(...roster);
    await t.until("paint");
    const ms = t.state().phaseMs;
    t.sim.dispose();
    return ms;
  };
  check("con dos tandas hay mas tiempo para pintar", (await time(["A", "B"])) === 760 && (await time(["A", "B", "C"])) === 260);
}

console.log(`\n${checks - failures}/${checks} chequeos`);
process.exit(failures > 0 ? 1 : 0);
