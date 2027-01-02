import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";
import { elapsedSince, loadRoomRun, saveRoomRun } from "../../../shared/room/roomRun";
import {
  BEST_KEY,
  COUNTDOWN_LABELS,
  COUNTDOWN_STEP,
  GAME_ID,
  LAYER_TIME,
  PIVOT_X,
  RELEASE_GUARD,
  RUN_TIME,
  STEP_DT,
} from "./constants";
import { devRoom, type RoomLink } from "./devRoom";
import { Dig, type DigEvent } from "./Dig";
import { Hud, money } from "./Hud";
import { Loop, Quality } from "./Loop";
import { ITEMS, type Item, type ItemKind, type Surprise } from "./Mine";
import { Stage, type Podium } from "./Stage";
import { Rivals, parseLive, type BoLive } from "./Rivals";
import { hashSeed } from "./rng";
import { Music, SoundEffects } from "./SoundEffects";

type State = "ready" | "countdown" | "playing" | "pile" | "podium" | "over";

/** Lo que se guarda para que recargar en una sala no regale un minuto entero. */
interface SavedRun {
  startedAt: number;
  score: number;
  streak: number;
  taken: number[];
  haul: [ItemKind, number, number, string][];
}

/** Recordatorio de estado para el que perdio un mensaje, en s. */
const KEEPALIVE = 2;
/** Lo que se espera a que llegue el final de los demas antes de mostrar la fila. */
const WAIT_FINALS = 8;
/** Duracion de la fila de montañas de la sala antes de reportar, en s. */
const PODIUM_TIME = 6;

/**
 * Buscaoro: un gancho que se balancea, un minuto y un solo boton. La simulacion vive en
 * `Dig.ts`; aca van el flujo, la sala, el sonido y el pegamento con el dibujo.
 */
export class Game {
  private readonly hud: Hud;
  private readonly stage: Stage;
  private readonly quality = new Quality();
  private readonly music = new Music();
  private readonly room: RoomLink | null;
  private rivals: Rivals | null = null;
  private seat = 0;

  private state: State = "ready";
  private best: number | null = null;
  private dig: Dig;
  private countdownTime = 0;
  private lastCountdownIndex = -1;
  private stateT = 0;
  private lastTick = -1;
  private ratchet = 0;
  private landed = 0;
  private startedAt = 0;
  private seq = 0;
  private keep = 0;
  private reported = false;
  private podium: Podium[] = [];
  private podiumT = 0;
  private prevRope = 0;
  private prevAngle = 0;

  constructor(container: HTMLElement) {
    const saved = Number(localStorage.getItem(BEST_KEY));
    if (saved > 0) this.best = saved;

    const canvas = document.createElement("canvas");
    canvas.className = "game-canvas";
    container.append(canvas);
    this.stage = new Stage(canvas);
    this.hud = new Hud(container);
    this.hud.showStart(this.best);
    this.dig = new Dig(20261223);
    this.snap();

    this.room =
      initRoomMode(GAME_ID, {
        getScore: () => this.dig.score,
        onStart: () => this.beginCountdown(),
        // Terminado, se sigue viendo cavar a los demas y la fila del final.
        // Salvo que se haya recargado despues de reportar: ahi va la espera de siempre.
        onReportedWaiting: () => this.state !== "ready",
      }) ?? devRoom(() => this.beginCountdown());
    this.room?.onLive((player, data) => {
      const m = parseLive(data, this.room?.round() ?? 0);
      if (m) this.rivals?.apply(player, m);
    });

    this.resize();
    // Compilar los materiales cuesta: se hace al cargar la pagina, no al apretar Enter.
    this.stage.warm();
    let pending = 0;
    window.addEventListener("resize", () => {
      window.clearTimeout(pending);
      pending = window.setTimeout(this.resize, 120);
    });
    window.addEventListener("keydown", this.onKeyDown);
    // Sobre el container y no sobre el canvas: la pantalla de inicio lo tapa.
    container.addEventListener("pointerdown", this.onPointerDown);
    void document.fonts?.ready.then(() => this.resize());

    new Loop(
      STEP_DT,
      (dt) => this.step(dt),
      (alpha, dt, raw) => this.draw(alpha, dt, raw),
      () => this.room !== null,
    );
    // El que cierra la pestaña mientras miran la fila del final no pierde su puntaje.
    window.addEventListener("pagehide", () => {
      if (this.state === "pile" || this.state === "podium") this.report();
    });
    if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = this;
  }

  private resize = (): void => {
    this.stage.resize(this.quality.settings, this.rivals?.list.length ?? 0);
    const root = document.documentElement.style;
    root.setProperty("--s", `${this.stage.S}px`);
    root.setProperty("--sky", `${this.stage.sy}px`);
  };

  // ---------- Input: un solo boton ----------

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === "Space" || e.code === "ArrowDown") {
      e.preventDefault();
      if (!e.repeat) this.press(false);
    } else if (e.key === "Enter" && !e.repeat) {
      this.press(true);
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    this.press(true);
  };

  /** `start`: si esta entrada tambien arranca la partida (Enter o un toque). */
  private press(start: boolean): void {
    if (this.state === "playing") {
      this.dig.press();
      return;
    }
    // Un toque mientras cae la pila la completa de una.
    if (this.state === "pile" && this.pileBuilt && !this.room) {
      this.stage.rushPile();
      return;
    }
    // Un respiro antes de aceptar el reinicio: el dedo venia apretando.
    if (this.state === "over" && this.stateT < 0.6) return;
    if ((this.state === "ready" || this.state === "over") && (start || this.state === "ready") && !this.room) {
      this.beginCountdown();
    }
  }

  // ---------- Flujo ----------

  private beginCountdown(): void {
    if (this.state !== "ready" && this.state !== "over") return;
    if (this.room && this.reported) return;
    const seed = this.room ? this.roomSeed(this.room) : (Math.random() * 2 ** 31) | 0;
    this.dig = new Dig(seed);
    this.snap();
    this.stage.reset();
    this.hud.hideOverlay();
    this.hud.showPlaying(true);
    this.hud.setTime(RUN_TIME);
    this.lastTick = -1;
    this.seq = 0;
    this.landed = 0;
    this.pileBuilt = false;
    this.waiting = false;
    if (this.room) {
      const players = this.room.players();
      this.seat = Math.max(0, players.indexOf(this.room.me));
      this.rivals = new Rivals(players, this.room.me);
      this.resize();
      if (this.resumeRun()) return;
    }
    this.set("countdown");
    this.countdownTime = 0;
    this.lastCountdownIndex = -1;
  }

  /**
   * La misma mina para todos. El vencimiento de la ronda es el mismo en todas las
   * pantallas y cambia en cada revancha: sin el, "volver a la sala" repetia la mina.
   */
  private roomSeed(room: RoomLink): number {
    return hashSeed(`${GAME_ID}:${room.code}:${room.round()}:${room.deadline()?.getTime() ?? 0}`);
  }

  /** Recargar en una sala: se sigue con el reloj que corria y la plata que habia. */
  private resumeRun(): boolean {
    const saved = this.room && loadRoomRun<SavedRun>(this.room as RoomMode, GAME_ID);
    if (!saved || typeof saved.startedAt !== "number") return false;
    this.startedAt = saved.startedAt;
    this.dig.resume(Math.min(RUN_TIME - 0.01, elapsedSince(saved.startedAt)), Number(saved.score) || 0, Number(saved.streak) || 0, saved.taken ?? []);
    for (const [kind, v, value, loot] of saved.haul ?? []) {
      const surprise = loot ? ({ kind: loot, value, name: "" } as Surprise) : null;
      this.dig.haul.push({ item: { id: -1, kind, v, x: 0, y: 0, rot: 0, vx: 0, taken: true, surprise } satisfies Item, value });
    }
    this.seq = Math.floor(Date.now() / 100) % 1e7;
    this.set("playing");
    this.music.start();
    this.music.setLayer(this.dig.layer);
    this.send("p");
    return true;
  }

  private saveRun(): void {
    if (!this.room) return;
    const data: SavedRun = {
      startedAt: this.startedAt, score: this.dig.score, streak: this.dig.streak,
      taken: [...this.dig.taken],
      haul: this.dig.haul.map((h) => [h.item.kind, h.item.v, h.value, h.item.surprise?.kind ?? ""]),
    };
    saveRoomRun(this.room as RoomMode, GAME_ID, data);
  }

  private startPlaying(): void {
    this.set("playing");
    this.startedAt = Date.now();
    this.saveRun();
    this.music.start();
  }

  private set(state: State): void {
    this.state = state;
    this.stateT = 0;
  }

  private endRun(hanging: boolean): void {
    this.music.stop();
    SoundEffects.timeUp();
    this.hud.setTime(0);
    this.hud.setTip(false);
    this.hud.banner("¡Tiempo!", hanging ? "Lo que colgaba no llegó a subir" : "", 1500);
    this.send("p");
    if (!this.room && (this.best === null || this.dig.score > this.best) && this.dig.score > 0) {
      this.best = this.dig.score;
      this.newBest = true;
      localStorage.setItem(BEST_KEY, String(this.best));
    } else {
      this.newBest = false;
    }
    this.set("pile");
  }
  private newBest = false;

  private showEnd(): void {
    this.set("over");
    const s = this.dig.score;
    const top = [...this.dig.haul].sort((a, b) => b.value - a.value)[0];
    const n = this.dig.haul.length;
    const title = s <= 0 ? "Ni una pepita" : this.newBest ? "¡Récord!" : "Fin de la jornada";
    const what = top?.item.surprise?.name ?? (top ? ITEMS[top.item.kind].name : "");
    const detail =
      s <= 0
        ? "El oro no salta solo al carro: apuntá con la luz y soltá."
        : `Sacaste ${n} ${n === 1 ? "cosa" : "cosas"}. Lo mejor: ${tidy(what)} (${money(top.value)}).`;
    this.hud.showPlaying(false);
    this.hud.showGameOver(title, detail, s, this.best);
    this.hud.showRanking(GAME_ID, s);
    SoundEffects.fanfare(s > 0);
  }

  private startPodium(): void {
    const room = this.room;
    if (!room) return;
    this.set("podium");
    this.podiumT = 0;
    this.hud.hideBanner();
    this.hud.showPlaying(false);
    this.podium = [
      { name: room.me, seat: this.seat, score: this.dig.score, me: true },
      ...(this.rivals?.list ?? []).map((r) => ({ name: r.name, seat: r.seat, score: r.score, me: false })),
    ].sort((a, b) => a.seat - b.seat);
    SoundEffects.fanfare(true);
  }

  private report(): void {
    if (this.reported || !this.room) return;
    this.reported = true;
    // La partida guardada no se borra aca: si el reporte no llega (cerrar o recargar lo
    // corta), al volver se retoma terminada y con su puntaje en vez de jugar de nuevo.
    this.room.reportScore(this.dig.score);
  }

  // ---------- Red ----------

  private send(k: BoLive["k"], extra: Partial<BoLive> = {}): void {
    if (!this.room) return;
    this.keep = 0;
    const msg: BoLive = {
      g: "bo",
      r: this.room.round(),
      n: this.seq++,
      k,
      s: this.dig.score,
      i: "",
      v: 0,
      u: 0,
      w: 0,
      l: "",
      e: this.dig.over ? 1 : 0,
      ...extra,
    } as BoLive;
    this.room.broadcastLive(msg);
  }

  // ---------- Bucle ----------

  private step(dt: number): void {
    this.stateT += dt;
    this.rivals?.update(dt);
    if (this.room && this.state !== "ready") {
      this.keep += dt;
      if (this.keep >= KEEPALIVE) this.send("p");
    }
    switch (this.state) {
      case "countdown": {
        this.countdownTime += dt;
        const i = Math.floor(this.countdownTime / COUNTDOWN_STEP);
        if (i >= COUNTDOWN_LABELS.length) {
          this.hud.showCountdown(null);
          this.startPlaying();
        } else if (i !== this.lastCountdownIndex) {
          this.lastCountdownIndex = i;
          SoundEffects.playCountdownTick();
          this.hud.showCountdown(COUNTDOWN_LABELS[i]);
        }
        break;
      }
      case "playing":
        this.stepPlaying(dt);
        break;
      case "pile":
        if (this.stateT > 1.3 && this.landed === 0 && !this.pileBuilt) {
          this.pileBuilt = true;
          this.hud.showPlaying(false);
          if (!this.room) this.stage.buildPile(this.dig.haul.map((h) => ({ item: h.item, loot: h.item.surprise?.kind ?? null })), this.dig.score);
        }
        if (this.room) {
          const all = this.rivals?.allFinished() ?? true;
          if (this.stateT > 1.6 && (all || this.stateT > 1.6 + WAIT_FINALS)) this.startPodium();
          else if (!all && !this.waiting && this.stateT > 1.6) {
            this.waiting = true;
            this.hud.banner("Falta alguien", "Todavía hay gente cavando", WAIT_FINALS * 1000);
          }
        } else if (this.pileBuilt) {
          const n = this.stage.landed;
          if (n > this.landed) {
            this.landed = n;
            SoundEffects.thud(n);
          }
          if (this.stage.pileDone && this.stateT > 2) {
            this.pileBuilt = false;
            this.showEnd();
          }
        }
        break;
      case "podium":
        this.podiumT += dt;
        // El que llego tarde todavia corrige su numero.
        for (const p of this.podium) {
          const r = this.rivals?.list.find((q) => q.name === p.name);
          if (r) p.score = Math.max(p.score, r.score);
        }
        if (this.podiumT > PODIUM_TIME) this.report();
        break;
    }
  }
  private pileBuilt = false;
  private waiting = false;

  private stepPlaying(dt: number): void {
    const dig = this.dig;
    this.snap();
    dig.step(dt);
    for (const e of dig.events) this.onEvent(e);
    dig.events.length = 0;
    const left = RUN_TIME - dig.t;
    const whole = Math.ceil(left);
    if (whole <= 10 && whole > 0 && whole !== this.lastTick) {
      this.lastTick = whole;
      SoundEffects.clockTick();
    }
    if (dig.state === "back") {
      const reel = dig.held ? ITEMS[dig.held.kind].reel : 8;
      this.ratchet += dt * (3 + reel * 1.6);
      if (this.ratchet > 1) {
        this.ratchet = 0;
        SoundEffects.ratchet(dig.held ? Math.max(0, 1 - reel / 9) : 0);
      }
    }
  }

  private onEvent(e: DigEvent): void {
    const dig = this.dig;
    switch (e.type) {
      case "launch":
        SoundEffects.launch();
        break;
      case "hit": {
        const k = e.item.kind;
        this.stage.onHit(e.item, dig.hookX, dig.hookY);
        if (k === "topo") SoundEffects.hitMole();
        else if (k === "diamante") SoundEffects.hitGem();
        else if (k === "pepita" || k === "pepa" || k === "pepon") SoundEffects.hitGold(k === "pepon");
        else SoundEffects.hitRock(ITEMS[k].reel < 3);
        this.saveRun();
        this.send("h", { i: k, v: e.item.v, u: round2((dig.rope - 1) / ITEMS[k].reel) });
        break;
      }
      case "miss":
        this.stage.onMiss(dig.hookX, dig.hookY);
        SoundEffects.miss();
        {
          const p = this.stage.project(dig.hookX - PIVOT_X, -dig.hookY);
          this.hud.float(p.x, p.y, "Nada", "", false, "is-small");
        }
        this.send("m", { u: 1 });
        break;
      case "blast":
        this.stage.onBlast(e.item, e.lost);
        {
          const p = this.stage.project(e.item.x - PIVOT_X, -e.item.y);
          this.hud.float(p.x, p.y, "¡PUM!", e.lost.length ? "Se voló lo de al lado" : "", false);
        }
        SoundEffects.boom();
        this.saveRun();
        this.send("x");
        break;
      case "release":
        this.stage.onRelease(e.item, dig.hookX, dig.hookY);
        SoundEffects.release();
        this.send("r");
        break;
      case "score": {
        const loot = e.surprise?.kind ?? null;
        this.stage.onScore(e.item, e.value, loot);
        const name = e.surprise?.name ?? ITEMS[e.item.kind].name;
        const p = this.stage.popAt();
        this.hud.float(p.x, p.y, e.value > 0 ? `+${money(e.value)}` : "$0", e.mult > 1 ? `${name} x${String(e.mult).replace(".", ",")}` : name, e.value >= 50);
        if (loot === "murcielagos") SoundEffects.bats();
        else if (e.value >= 50) {
          SoundEffects.coins(e.value);
          if (dig.streak > 1) SoundEffects.streak(dig.streak);
        } else SoundEffects.junk();
        this.saveRun();
        this.send("b", { w: e.value, l: loot ?? "" });
        break;
      }
      case "streak":
        SoundEffects.streakLost();
        this.hud.streakLost();
        break;
      case "layer":
        this.hud.banner("¡Más hondo!", `Quedan ${RUN_TIME - e.layer * LAYER_TIME} segundos y hay mejores cosas`, 1200);
        this.music.setLayer(e.layer);
        SoundEffects.descend();
        this.saveRun();
        break;
      case "over":
        this.endRun(e.hanging !== null);
        break;
    }
  }

  /** Nombres y plata: en los nichos mientras se juega, sobre las montañas al final. */
  private updateTags(mode: string): void {
    if (mode === "podium") {
      const best = Math.max(...this.podium.map((p) => p.score));
      const w = this.stage.W / this.podium.length;
      const tight = w < 74 ? " is-tight" : "";
      this.hud.setTags(
        this.podium.flatMap((p, i) => {
          const at = this.stage.podiumLabel(i);
          const order = [...this.podium].sort((a, b) => a.score - b.score).indexOf(p);
          const k = this.stage.podiumProgress(order, this.podiumT);
          const win = k >= 1 && p.score === best && p.score > 0 ? " is-win" : "";
          // La plata arriba y el nombre abajo, sobre la tierra: asi entran ocho en un celu.
          return [
            { x: at.x, y: at.top, name: "", score: money(p.score * k), w: w + 6, tone: `is-end${tight}${win}` },
            { x: at.x, y: at.bottom + (tight ? 22 : 34), name: p.me ? "VOS" : p.name, score: "", w: w - 2, tone: `is-name${tight}${p.me ? " is-me" : ""}` },
          ];
        }),
      );
      return;
    }
    if (!this.rivals || mode !== "play") {
      this.hud.setTags([]);
      return;
    }
    const top = Math.max(...this.rivals.list.map((r) => r.score));
    const ahead = this.rivals.list.filter((r) => r.score > this.dig.score).length;
    this.hud.setPlace(this.dig.score > 0 || top > 0 ? ahead + 1 : 0);
    this.hud.setTags(
      this.rivals.list.map((r, i) => {
        const c = this.stage.cells[i];
        const at = this.stage.project(c.x, c.y + 0.02);
        return {
          x: at.x, y: at.y + 6, name: r.name, w: c.w * this.stage.S + 8,
          score: r.popT > 0.5 ? r.pop : money(r.score), tone: r.popT > 0.5 ? (r.popGood ? "is-pop" : "is-bad") : r.score === top && top > this.dig.score ? "is-lead" : "",
        };
      }),
    );
  }

  private snap(): void {
    this.prevRope = this.dig.rope;
    this.prevAngle = this.dig.angle;
  }

  private draw(alpha: number, dt: number, raw: number): void {
    if (this.quality.sample(raw)) this.stage.setQuality(this.quality.settings);
    const dig = this.dig;
    const now = performance.now() / 1000;
    const playing = this.state === "playing";
    // En la pantalla de inicio el gancho se balancea de muestra.
    const demo = this.state === "ready";
    if (demo) {
      dig.step(dt);
      dig.t = 0;
      dig.events.length = 0;
      this.snap();
    }
    const rope = playing ? this.prevRope + (dig.rope - this.prevRope) * alpha : dig.rope;
    const angle = playing ? this.prevAngle + (dig.angle - this.prevAngle) * alpha : dig.angle;
    if (playing) {
      this.hud.setTime(RUN_TIME - dig.t);
      this.hud.setTip(dig.state === "back" && dig.held !== null && ITEMS[dig.held.kind].junk && dig.stateT > RELEASE_GUARD);
    }
    this.hud.setScore(dig.score, dig.streak, dig.mult, dt);
    const mode = this.state === "podium" ? "podium" : (this.state === "pile" && this.pileBuilt && !this.room) || this.state === "over" ? "pile" : "play";
    this.stage.draw({
      dig,
      rope,
      angle,
      time: now,
      dt,
      seat: this.seat,
      rivals: this.rivals?.list ?? [],
      mode,
      podium: this.podium,
      podiumT: this.podiumT,
    });
    this.hud.setDanger(playing && RUN_TIME - dig.t < 5);
    this.updateTags(mode);
  }
}

function round2(n: number): number {
  return Math.round(Math.max(0, n) * 100) / 100;
}

/** "¡PEPÓN!" -> "pepón": el nombre suelto, para meterlo en una frase. */
function tidy(name: string): string {
  return name.replace(/[¡!]/g, "").toLowerCase();
}
