import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";
import { elapsedSince, loadRoomRun, saveRoomRun } from "../../../shared/room/roomRun";
import { BEST_KEY, COUNTDOWN_LABELS, COUNTDOWN_STEP, GAME_ID, STEP_DT } from "./constants";
import { devRoom, type RoomLink } from "./devRoom";
import { Hud, walls } from "./Hud";
import { Loop, Quality } from "./Loop";
import { SEATS } from "./models";
import { encode, REST, same, type Part, type Pose } from "./poses";
import { parseLive, Rivals, type LpLive } from "./Rivals";
import { hashSeed } from "./rng";
import { Show, type ShowEvent, type Wall } from "./Show";
import { Music, SoundEffects } from "./SoundEffects";
import { Stage, type Actor } from "./Stage";

type State = "ready" | "countdown" | "playing" | "sunk" | "finale" | "over";

interface SavedRun {
  startedAt: number;
  passed: number;
  style: number;
  fallen: boolean;
}

const KEEPALIVE = 2;
/** Los cambios de pose se juntan: machacar teclas no puede inundar el canal de la sala. */
const SEND_GAP = 0.12;
/** Foto final de la sala antes de reportar, en s. */
const FINALE_TIME = 6;
/** Desde que cae al agua hasta el cartel, jugando solo. */
const SINK_TIME = 2.7;
/** Hasta que pared se muestran las teclas al lado del cuerpo. */
const TEACH_WALLS = 4;

const KEYS: Record<string, Part> = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "lift", KeyW: "lift", ArrowDown: "open", KeyS: "open", Space: "crouch",
};

/**
 * La Pared: poner el cuerpo como el agujero. La partida vive en `Show.ts` (tiempo y
 * poses); aca van el flujo, la sala, el sonido y el pegamento con la escena.
 */
export class Game {
  private readonly hud: Hud;
  private readonly stage: Stage;
  private readonly quality = new Quality();
  private readonly music = new Music();
  private readonly room: RoomLink | null;
  private rivals: Rivals | null = null;
  private seat = 0;
  private actors: Actor[] = [];

  private state: State = "ready";
  private stateT = 0;
  private best: number | null = null;
  private show: Show;
  private startedAt = 0;
  private lastCountdownIndex = -1;
  private lastFall: { pose: Pose; wall: Wall } | null = null;
  private seq = 0;
  private keep = 0;
  private dirty = false;
  private quacks = 0;
  private quackT = 0;
  private readonly told = new Set<string>();
  private reported = false;
  private newBest = false;

  constructor(container: HTMLElement) {
    const saved = Number(localStorage.getItem(BEST_KEY));
    if (saved > 0) this.best = saved;
    const canvas = document.createElement("canvas");
    canvas.className = "game-canvas";
    container.append(canvas);
    this.stage = new Stage(canvas);
    this.hud = new Hud(container);
    this.hud.showStart(this.best);
    this.hud.onPart = (p) => this.part(p);
    this.show = new Show(1980);
    this.stage.onSplash = (me) => SoundEffects.splash(me);

    this.room =
      initRoomMode(GAME_ID, {
        getScore: () => this.show.score,
        onStart: () => this.beginCountdown(),
        onReportedWaiting: () => this.state !== "ready",
      }) ?? devRoom(() => this.beginCountdown());
    this.room?.onLive((player, data) => this.onLive(player, data));

    this.resize();
    this.stage.warm(this.show);
    let pending = 0;
    window.addEventListener("resize", () => {
      window.clearTimeout(pending);
      pending = window.setTimeout(this.resize, 120);
    });
    window.addEventListener("keydown", this.onKeyDown);
    // Sobre el container y no sobre el canvas: la pantalla de inicio lo tapa.
    container.addEventListener("pointerdown", (e) => {
      if (e.button === 0) this.start();
    });
    window.addEventListener("pagehide", () => {
      if (this.state === "finale" || (this.show.fallen && this.state !== "over")) this.report();
    });

    new Loop(
      STEP_DT,
      (dt) => this.step(dt),
      (_a, dt, raw) => this.draw(dt, raw),
      () => this.room !== null,
    );
    if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = this;
  }

  private resize = (): void => {
    // Los paneles compartidos (como se juega, ranking) miden en px fijos: se agrandan aparte.
    document.documentElement.style.setProperty("--z", String(Math.max(0.9, Math.min(2, window.innerHeight / 800))));
    this.stage.resize(this.quality.settings);
  };

  // ---------- Input ----------

  private onKeyDown = (e: KeyboardEvent): void => {
    const part = KEYS[e.code];
    if (part) {
      e.preventDefault();
      if (e.repeat) return;
      if (this.state === "playing" || this.state === "countdown") this.part(part);
      else if (e.code === "Space" && this.state === "ready") this.start();
    } else if (e.key === "Enter" && !e.repeat) this.start();
  };

  private part(p: Part): void {
    if (this.state !== "playing") return;
    if (this.show.fallen) this.quack();
    else this.show.press(p);
  }

  /** El que ya esta en la pileta puede hacer sonar el patito y salpicar. */
  private quack(): void {
    if (this.stateT - this.quackT < 0.25) return;
    this.quackT = this.stateT;
    this.quacks++;
    this.stage.paddle(this.actors.findIndex((a) => a.me));
    SoundEffects.quack();
    this.dirty = true;
  }

  private start(): void {
    if (this.room) return;
    if (this.state === "over" && this.stateT < 0.5) return;
    if (this.state === "ready" || this.state === "over") this.beginCountdown();
  }

  // ---------- Flujo ----------

  private set(s: State): void {
    this.state = s;
    this.stateT = 0;
  }

  private beginCountdown(): void {
    if (this.state !== "ready" && this.state !== "over") return;
    if (this.room && this.reported) return;
    const seed = this.room ? this.roomSeed(this.room) : (Math.random() * 2 ** 31) | 0;
    this.show = new Show(seed);
    this.lastFall = null;
    this.quacks = 0;
    this.quackT = 0;
    this.endWait = 0;
    this.built = 0;
    this.crowned = -1;
    this.seq = 0;
    if (this.room) {
      const players = this.room.players();
      this.seat = Math.max(0, players.indexOf(this.room.me));
      this.rivals = new Rivals(players, this.room.me);
      this.actors = players.map((name, seat) => ({ name, seat, me: name === this.room?.me, pose: REST, passed: 0, fallen: false }));
      if (!this.actors.some((a) => a.me)) this.actors.push({ name: this.room.me, seat: this.actors.length, me: true, pose: REST, passed: 0, fallen: false });
    } else this.actors = [{ name: "", seat: this.seat, me: true, pose: REST, passed: 0, fallen: false }];
    this.stage.setActors(this.actors);
    this.stage.reset();
    this.stage.prepare(this.show.walls[0]);
    this.hud.hideOverlay();
    this.hud.hideBanner();
    this.hud.showPlaying(true);
    this.hud.setCount(0);
    this.hud.setWatching(false);
    this.hud.lower("", "");
    this.lastCountdownIndex = -1;
    if (this.resumeRun()) return;
    this.set("countdown");
    // El reloj de la partida queda fijado desde la cuenta: recargar ahi no la atrasa.
    this.startedAt = Date.now() + COUNTDOWN_LABELS.length * COUNTDOWN_STEP * 1000;
    this.saveRun();
  }

  /** El vencimiento de la ronda cambia en cada revancha: asi no se repite el programa. */
  private roomSeed(room: RoomLink): number {
    return hashSeed(`${GAME_ID}:${room.code}:${room.round()}:${room.deadline()?.getTime() ?? 0}`);
  }

  private resumeRun(): boolean {
    const s = this.room && loadRoomRun<SavedRun>(this.room as RoomMode, GAME_ID);
    if (!s || typeof s.startedAt !== "number") return false;
    this.startedAt = s.startedAt;
    const left = (s.startedAt - Date.now()) / 1000;
    if (left > 0) {
      this.set("countdown");
      this.stateT = Math.max(0, COUNTDOWN_LABELS.length * COUNTDOWN_STEP - left);
      return true;
    }
    this.show.resume(elapsedSince(s.startedAt), Number(s.passed) || 0, Number(s.style) || 0, s.fallen === true);
    this.seq = Math.floor(Date.now() / 100) % 1e7;
    this.set("playing");
    this.hud.setCount(this.show.passed);
    this.music.start();
    if (this.show.fallen) this.hud.setWatching(true);
    if (this.show.fallen) this.stage.onFall(this.actors.findIndex((a) => a.me), REST, this.show.wall);
    this.send();
    return true;
  }

  private saveRun(): void {
    if (!this.room) return;
    const d: SavedRun = { startedAt: this.startedAt, passed: this.show.passed, style: this.show.style, fallen: this.show.fallen };
    saveRoomRun(this.room as RoomMode, GAME_ID, d);
  }

  private onEvent(e: ShowEvent): void {
    const mine = this.actors.findIndex((a) => a.me);
    switch (e.type) {
      case "wall": {
        this.music.setWall(e.wall.i);
        this.hud.clearPop();
        if (this.show.fallen) break;
        SoundEffects.rumble(e.wall.at - e.wall.from);
        if (e.wall.twist !== "none") {
          SoundEffects.twist();
          const [t, s] = {
            dark: ["¡Sin señal!", "Mirá la pared, no la pantalla"],
            late: ["¡Tapada!", "Ya se va a destapar..."],
            swap: ["¡Ojo con esta!", "Capaz cambia, capaz no"],
          }[e.wall.twist];
          // La explicacion, solo la primera vez que sale cada truco.
          this.hud.say(t, this.told.has(e.wall.twist) ? "" : s, 1900);
          this.told.add(e.wall.twist);
        }
        break;
      }
      case "reveal":
        if (!this.show.fallen) {
          SoundEffects.reveal();
          this.stage.flash();
          this.hud.say("¡Ahí está!", "", 700);
        }
        break;
      case "swap":
        if (!this.show.fallen) {
          if (e.changed) SoundEffects.twist();
          this.stage.flash();
          this.hud.say(e.changed ? "¡Cambiazo!" : "¡Era un amague!", "", 900);
        }
        break;
      case "pose":
        SoundEffects.part(e.part);
        this.hud.press(e.part);
        {
          // Suena contra lo que se ve, no contra la que vale: si no, el sonido contaba el truco.
          const seen = this.show.shown();
          if (seen && same(e.pose, seen)) SoundEffects.ready();
        }
        this.dirty = true;
        break;
      case "pass":
        this.stage.onPass(mine, e.margin);
        SoundEffects.pass(e.margin);
        this.hud.setCount(this.show.passed);
        this.hud.pop(e.margin > 0.6 ? "¡CLAVADO!" : e.margin > 0.16 ? "¡ADENTRO!" : "¡JUSTITO!", e.margin > 0.6 ? "good" : "ok");
        this.saveRun();
        this.send();
        break;
      case "fall":
        this.lastFall = { pose: e.pose, wall: e.wall };
        this.stage.onFall(mine, e.pose, e.wall);
        SoundEffects.thump();
        SoundEffects.ooh();
        this.hud.hideBanner();
        this.hud.say("¡Al agua!", "", 1600);
        this.saveRun();
        this.send();
        if (!this.room) {
          this.music.stop();
          this.set("sunk");
        } else this.hud.setWatching(true);
        if (this.room) this.hud.say("¡Al agua!", "Flechas: chapotear", 3200);
        break;
      case "end":
        if (!this.room) {
          this.music.stop();
          this.set("sunk");
        }
        break;
    }
  }

  private showEnd(): void {
    const n = this.show.passed;
    this.newBest = n > 0 && (this.best === null || n > this.best);
    if (this.newBest) {
      this.best = n;
      localStorage.setItem(BEST_KEY, String(n));
    }
    this.set("over");
    this.hud.showPlaying(false);
    this.hud.showGameOver({
      title: this.newBest ? "¡Récord!" : n === 0 ? "Ni una" : n < 6 ? "¡Al agua!" : "¡Qué show!",
      n,
      best: this.best,
      pose: this.lastFall?.pose ?? null,
      hole: this.lastFall?.wall.pose ?? null,
    });
    this.hud.showRanking(GAME_ID, this.show.score);
    SoundEffects.fanfare(this.newBest);
  }

  /** En la sala termina cuando queda uno solo que ya paso mas que todos, o nadie. */
  private roomFinished(): boolean {
    if (!this.rivals) return false;
    const meIn = !this.show.fallen && !this.show.over;
    const alive = this.rivals.alive(meIn);
    if (!alive.length && !meIn) return true;
    if (!this.rivals.list.length) return false;
    if (alive.length + (meIn ? 1 : 0) > 1) return false;
    return meIn ? this.show.passed > this.rivals.bestPassed : alive[0].passed > Math.max(this.show.passed, ...this.rivals.list.filter((r) => r !== alive[0]).map((r) => r.passed));
  }

  private scores(): number[] {
    return this.actors.map((a) => (a.me ? this.show.score : this.rivals?.list.find((r) => r.name === a.name)?.score ?? 0));
  }

  private startFinale(): void {
    this.set("finale");
    this.music.stop();
    this.hud.hideBanner();
    this.hud.showPlaying(false);
    this.crown();
    this.send();
    SoundEffects.fanfare(true);
    SoundEffects.crowd(1.4);
  }

  /** Sube al que gano. Se repite si llega tarde un puntaje mejor. */
  private crown(): void {
    const s = this.scores();
    const top = Math.max(...s);
    if (top === this.crowned) return;
    this.crowned = top;
    this.stage.startFinale(s.map((v) => v === top && v > 0));
    const who = this.actors[s.indexOf(top)];
    this.hud.lower(top > 0 ? (who.me ? "¡Ganaste!" : `¡Ganó ${who.name}!`) : "¡Todos al agua!", top > 0 ? walls(Math.floor(top / 1000)) : "Nadie pasó ni una");
  }
  private crowned = -1;

  private report(): void {
    if (this.reported || !this.room) return;
    this.reported = true;
    // La partida guardada no se borra aca: si este reporte no llega (cerrar o recargar lo
    // corta), al volver se retoma caido y con su puntaje en vez de jugar de nuevo.
    // RoomMode la limpia al volver al lobby.
    this.room.reportScore(this.show.score);
  }

  // ---------- Red ----------

  private onLive(player: string, data: Record<string, unknown>): void {
    const m = parseLive(data, this.room?.round() ?? 0);
    const r = m && this.rivals?.apply(player, m);
    if (!r) return;
    const i = this.actors.findIndex((a) => a.name === player && !a.me);
    if (i < 0) return;
    if (r.passed) this.stage.onPass(i, 0.3);
    if (r.quack && r.rival.fallen) {
      this.stage.paddle(i);
      SoundEffects.quack(0.5);
    }
    if (r.fell) {
      const w = this.show.walls[Math.min(r.rival.passed, this.show.walls.length - 1)];
      this.stage.onFall(i, r.rival.pose, w);
      if (this.state === "playing" || this.state === "countdown") SoundEffects.ooh();
    }
  }

  private send(): void {
    if (!this.room) return;
    this.keep = 0;
    this.dirty = false;
    const msg: LpLive = {
      g: "lp", r: this.room.round(), n: this.seq++, p: encode(this.show.pose), w: this.show.passed, s: this.show.score,
      f: this.show.fallen ? 1 : this.show.over || this.state === "finale" ? 2 : 0,
      q: this.quacks,
    };
    this.room.broadcastLive(msg);
  }

  // ---------- Bucle ----------

  private step(dt: number): void {
    this.stateT += dt;
    if (this.room && this.state !== "ready") {
      this.keep += dt;
      if (this.dirty && this.keep >= SEND_GAP) this.send();
      if (this.keep >= KEEPALIVE) {
        this.send();
        // Lista vacia = el canal todavia no sincronizo: no se asume que se fueron todos.
        const here = this.room.presentPlayers();
        if (this.rivals) this.rivals.present = here.length ? new Set(here) : null;
      }
    }
    switch (this.state) {
      case "countdown": {
        const i = Math.floor(this.stateT / COUNTDOWN_STEP);
        if (i >= COUNTDOWN_LABELS.length) {
          this.hud.showCountdown(null);
          this.set("playing");
          this.music.start();
        } else if (i !== this.lastCountdownIndex) {
          this.lastCountdownIndex = i;
          SoundEffects.playCountdownTick();
          this.hud.showCountdown(COUNTDOWN_LABELS[i]);
        }
        // Tallar una pared cuesta unos milisegundos: se adelantan varias mientras se cuenta.
        if (this.stateT > this.built * 0.2 && this.built < 14) this.stage.prepare(this.show.walls[this.built++]);
        break;
      }
      case "playing": {
        const show = this.show;
        show.step(dt);
        for (let k = 0; k < show.events.length; k++) this.onEvent(show.events[k]);
        show.events.length = 0;
        // Un momento despues de la ultima caida, para que se vea.
        if (this.room && this.roomFinished()) {
          this.endWait += dt;
          if (this.endWait > 2.4) this.startFinale();
        } else this.endWait = 0;
        break;
      }
      case "sunk":
        // El programa sigue corriendo para que la pared termine de pasar.
        this.show.t += dt;
        if (this.stateT > SINK_TIME) this.showEnd();
        break;
      case "finale":
        this.crown();
        if (this.stateT > FINALE_TIME) this.report();
        break;
    }
  }
  private endWait = 0;
  private built = 0;

  private draw(dt: number, raw: number): void {
    if (this.quality.sample(raw)) this.stage.setQuality(this.quality.settings);
    const show = this.show;
    const on = this.state === "playing" || this.state === "sunk";
    for (const a of this.actors) {
      if (a.me) {
        a.pose = show.pose;
        a.passed = show.passed;
        a.fallen = show.fallen;
      } else {
        const r = this.rivals?.list.find((q) => q.name === a.name);
        if (r) {
          a.pose = r.pose;
          a.passed = r.passed;
          a.fallen = r.fallen;
        }
      }
    }
    this.stage.draw({ show, t: show.t, playing: on, time: performance.now() / 1000, dt, demo: this.state === "ready" || (this.state === "countdown" && !this.room) });
    this.hud.placeSay(this.stage.hostSpot());
    if (this.room && show.fallen && this.state === "playing") this.hud.setCount(show.wall.i + 1);
    this.updateKeys();
    this.updateTags();
  }

  /** Las teclas flotan al lado de la parte del cuerpo que mueven, las primeras paredes. */
  private updateKeys(): void {
    const teach = (this.state === "playing" || this.state === "countdown") && this.show.passed < TEACH_WALLS && !this.show.fallen;
    if (!teach) {
      this.hud.setKeys(null);
      return;
    }
    const at = this.stage.keySpots(this.actors.findIndex((a) => a.me));
    this.hud.setKeys(at);
  }

  private updateTags(): void {
    if (!this.room || !this.rivals) {
      this.hud.setTags([]);
      return;
    }
    const fin = this.state === "finale";
    const s = this.scores();
    const top = Math.max(...s);
    this.hud.setTags(
      this.actors.flatMap((a, i) => {
        const p = this.stage.tag(i);
        if (!p.on) return [];
        // Mientras se ven las teclas, ESPACIO ocupa ese lugar.
        if (a.me && !a.fallen && !fin && this.show.passed < TEACH_WALLS) return [];
        const n = a.me ? this.show.passed : a.passed;
        return [{ x: p.x, y: p.y, name: a.me ? "VOS" : a.name, sub: fin || a.fallen ? String(n) : "", tone: `${a.me ? "is-me" : ""}${fin && s[i] === top && top > 0 ? " is-win" : ""}${a.fallen && !fin ? " is-out" : ""}` }];
      }),
    );
    if (this.stage.portrait && this.actors.length > 2 && !fin) {
      this.hud.setStrip(this.rivals.list.map((r) => ({ name: r.name, color: SEATS[r.seat % 8], pose: r.pose, out: r.fallen || this.rivals!.stale(r) })));
    } else this.hud.setStrip([]);
  }
}
