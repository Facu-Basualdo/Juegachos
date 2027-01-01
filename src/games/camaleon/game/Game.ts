import * as THREE from "three";
import { initRoomMode, isRoomMode, type RoomMode } from "../../../shared/room/roomMode";
import { loadRoomRun, saveRoomRun } from "../../../shared/room/roomRun";
import { isGameServerConfigured, resolveGameServerUrl } from "../../../shared/server-status";
import { bodyCenter, CameraRig } from "./CameraRig";
import type { CmInit, CmPaint, CmPhase, CmPos, CmRole, CmShot, CmSnap, CmState, CmWhistle } from "./CamaleonProtocol";
import { CamaleonSocket } from "./CamaleonSocket";
import { Cast, wrapAngle, type Actor } from "./Cast";
import {
  COUNTDOWN_LABELS,
  COUNTDOWN_MS,
  COUNTDOWN_STEP,
  MAX_DT,
  POS_IDLE_MS,
  POS_SEND_MS,
  SERVER_GRACE_MS,
  WHISTLE_COOLDOWN_MS,
  seatColor,
} from "./constants";
import { devRoom, type RoomLink } from "./devRoom";
import { Effects } from "./Effects";
import { Eyedropper } from "./Eyedropper";
import { Hider } from "./Hider";
import { Hud, escapeHtml } from "./Hud";
import { InputController } from "./InputController";
import { earAt, type Kit } from "./Kit";
import { MapLoader } from "./MapLoader";
import { MAPS } from "./maps";
import { parseHex } from "./Paint";
import { poseIcons } from "./PoseIcons";
import { Reveal, rows } from "./Reveal";
import { Seeker } from "./Seeker";
import { SoundEffects } from "./SoundEffects";
import type { World } from "./World";

const GAME_ID = "camaleon";
/** Al encontrado se le deja ver el momento antes de pasar a mirar a los demas. */
const CAUGHT_MS = 2800;
/** Sin conexion este tiempo, se da la partida por perdida y se reporta lo que haya. */
const LOST_MS = 30_000;
/** Cuanto se mira la tabla final antes de reportar: con el ultimo reporte la sala la tapa. */
const FINAL_MS = 3400;
const MOUSE_ORBIT = 0.0058;
const TOUCH_ORBIT = 0.0082;
/** Radio del manchon que deja un tiro en el cuerpo, en metros. */
const HIT_SPLAT = 0.12;
/** El chiflido dice por donde viene, no donde esta: error maximo del arco (radianes). */
const WHISTLE_BLUR = 0.24;

/**
 * Camaleon: juego SOLO de sala. Supabase maneja lobby / marcador / rejoin (via RoomMode) y
 * el game server las tandas, el reloj, la pintura y los puntos (namespace `/camaleon`, ver
 * `server/src/games/camaleon.ts`). Cada cliente simula su propio cuerpo y apunta contra su
 * propia pantalla.
 *
 * Esta clase es la que escucha al server y pasa de una fase a la otra; lo que hace cada
 * uno vive en `Hider`, `Seeker` y `Reveal`.
 */
export class Game {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly rig = new CameraRig();
  private readonly cast: Cast;
  private readonly fx = new Effects();
  private readonly loader: MapLoader;
  private readonly hud: Hud;
  private readonly input: InputController;
  private readonly dropper: Eyedropper;
  private readonly kit: Kit;
  private readonly room: RoomLink | null;

  private hider: Hider | null = null;
  private seeker: Seeker | null = null;
  private reveal: Reveal | null = null;

  private socket: CamaleonSocket | null = null;
  private connecting = false;
  private started = false;
  private startedAt = 0;
  private offlineSince = 0;
  private reported = false;

  private s: CmState | null = null;
  private me = -1;
  private phase: CmPhase = "waiting";
  private phaseEnd = 0;
  private turn = -1;
  private world: World | null = null;
  private worldId = "";
  /** Ya tengo lugar en esta tanda. */
  private inPlace = false;
  /** Lugar que devolvio el server al volver de un F5. */
  private saved: CmPos | null = null;
  /** El server me va a mandar mi propia pintura (F5). */
  private wantOwnPaint = false;

  private countIndex = -1;
  private readonly shownFound = new Set<number>();
  /** Cuando me encontraron (`performance.now()`, puede dar negativo tras un F5), o null si sigo escondido. */
  private caughtAt: number | null = null;
  private watching = -1;
  private watchFreeUntil = 0;
  private lastWhistle = -Infinity;
  private heat = 0;
  private heatAt = 0;
  private beatAt = 0;
  private tickSecond = -1;
  private readyAsked = false;
  private readonly arcs: { x: number; z: number; blur: number; until: number; set: (angle: number) => void }[] = [];
  private ammo = 0;

  private posAt = 0;
  private posKey = "";
  private last = performance.now();
  /** Promedio de lo que tarda un cuadro, para bajar la resolucion si no da. */
  private pace = 16;
  private slowFor = 0;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.autoClear = false;
    this.renderer.domElement.className = "game-canvas";
    container.append(this.renderer.domElement);
    this.scene.background = new THREE.Color("#c9bc9c");
    this.scene.add(this.fx.group);

    const anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.cast = new Cast(this.scene, anisotropy);
    this.loader = new MapLoader(anisotropy);
    this.dropper = new Eyedropper(this.renderer, () => this.draw());
    this.input = new InputController(this.renderer.domElement, {
      gesture: () => SoundEffects.unlock(),
      touchBody: (x, y, touch) => this.hider?.touchBody(x, y, touch) ?? null,
      pressEnd: (commit) => this.hider?.pressEnd(commit),
      strokeStart: (x, y) => this.hider?.strokeStart(x, y),
      strokeMove: (x, y) => this.hider?.painter.move(x, y),
      strokeEnd: (undo) => this.hider?.strokeEnd(undo),
      tap: (x, y, touch) => this.onTap(x, y, touch),
      loupe: (x, y, step) => this.hider?.setLoupe(x, y, step),
      look: (dx, dy, touch) => this.onLook(dx, dy, touch),
      zoom: (k) => this.rig.zoomBy(k),
      aim: (on) => this.seeker?.setZoom(on),
      key: (code) => this.onKey(code),
    });
    this.hud = new Hud(container, {
      pose: (id) => this.painting && this.hider?.setPose(id),
      tool: (tool) => this.hider?.setTool(tool),
      brush: (i) => this.hider?.setBrush(i),
      bath: () => this.hider?.bath(),
      undo: () => this.hider?.undo(),
      color: (hex) => this.hider?.choose(hex),
      ready: () => this.toggleReady(),
      jump: () => this.input.requestJump(),
      turn: (dir) => this.input.setTurn(dir),
      whistle: () => this.whistle(),
      aim: () => this.seeker?.setZoom(!this.seeker.zoomed),
      watch: (step) => this.switchWatch(step),
    });
    this.kit = { scene: this.scene, rig: this.rig, input: this.input, hud: this.hud, cast: this.cast, fx: this.fx, dropper: this.dropper };
    this.input.stickZone = (x, y) => this.inStickZone(x, y);
    this.hud.onBand = () => this.layout();
    this.hud.setPoseImages(poseIcons(this.renderer));

    this.resize();
    window.addEventListener("resize", this.resize);
    window.addEventListener("orientationchange", this.resize);

    this.room =
      initRoomMode(GAME_ID, {
        getScore: () => this.myTotal(),
        onStart: () => this.beginCountdown(),
        // Terminada la partida se sigue viendo la tabla propia.
        onReportedWaiting: () => true,
      }) ?? devRoom(() => this.beginCountdown());

    requestAnimationFrame(this.tick);

    if (!this.room) {
      if (isRoomMode()) {
        this.hud.showMessage({ title: "No disponible", body: "Este juego necesita las credenciales de la sala y no están configuradas." });
      } else {
        this.hud.showMessage({
          title: "Camaleón",
          body: "Son escondidas, así que hace falta alguien que te busque. Se juega en una sala, de a dos o más.",
          action: { label: "Ir a las salas", onClick: () => (window.location.href = "/rooms/") },
        });
      }
      return;
    }
    if (!isGameServerConfigured()) {
      this.hud.showMessage({ title: "No disponible", body: "Este juego necesita el game server y no está configurado (VITE_GAME_SERVER_URL)." });
      return;
    }
    this.hud.showMessage({ title: "Camaleón", body: "Esperá a que empiece la ronda..." });
  }

  // ---------- Conexion ----------

  /** Lo llama la sala cuando la ronda empieza. El 3 / 2 / 1 / YA corre al final del cartel de rol. */
  private beginCountdown(): void {
    if (this.started || !isGameServerConfigured()) return;
    this.started = true;
    this.startedAt = performance.now();
    document.documentElement.classList.add("cm-live");
    this.hud.showMessage({ title: "Camaleón", body: "Conectando..." });
    void this.connect();
  }

  private async connect(): Promise<void> {
    if (this.socket || this.connecting || !this.room) return;
    this.connecting = true;
    const url = await resolveGameServerUrl();
    this.connecting = false;
    if (this.socket || this.reported) return;
    if (!url) {
      this.giveUp();
      return;
    }
    // La pestana recuerda en que partida estaba: un F5 vuelve a la suya. La sala borra
    // estos recuerdos al terminar, asi la revancha entra sin ninguno y arranca de cero.
    const room = this.room as RoomMode;
    this.socket = new CamaleonSocket(
      url,
      { code: room.code, nickname: room.me, roster: room.players(), round: room.round(), match: loadRoomRun<number>(room, GAME_ID) ?? 0 },
      {
        init: (m) => {
          saveRoomRun(room, GAME_ID, m.match);
          this.onInit(m);
        },
        state: (m) => this.onState(m),
        snap: (m) => this.onSnap(m),
        paint: (m) => this.onPaint(m),
        shot: (m) => this.onShot(m),
        whistle: (m) => this.onWhistle(m),
      },
    );
    void this.socket.connect();
  }

  private giveUp(): void {
    if (this.reported) return;
    this.input.setMode("off");
    this.hud.setView("none");
    this.hud.setPlate(null);
    this.hud.setAlert(null);
    this.hud.showMessage({ title: "Sin conexión", body: "Se cortó la conexión con el game server. La ronda sigue con los demás." });
    this.report(this.myTotal(), false);
    this.socket?.close();
  }

  private watchConnection(now: number): void {
    if (!this.started || this.reported || this.phase === "over") return;
    if (!this.s) {
      if (now - this.startedAt > SERVER_GRACE_MS) this.giveUp();
      return;
    }
    if (this.socket?.connected) {
      if (this.offlineSince > 0) this.hud.setAlert(null);
      this.offlineSince = 0;
      return;
    }
    if (this.offlineSince === 0) this.offlineSince = now;
    const off = now - this.offlineSince;
    if (off > LOST_MS) this.giveUp();
    else if (off > 1500) this.hud.setAlert("Se cortó la conexión, <b>reconectando</b>...");
  }

  // ---------- Mensajes ----------

  private onInit(m: CmInit): void {
    this.cast.fill(m.seats);
    this.me = m.seat;
    if (this.me >= 0) {
      const mine = this.cast.actors[this.me];
      this.hider ??= new Hider(this.kit, mine);
      this.seeker ??= new Seeker(this.kit, mine);
    }
    // Con la tanda ya en curso en esta pagina (un corte de red) mando yo; si no, es un F5.
    const fresh = m.turn !== this.turn;
    if (fresh) {
      this.saved = m.me;
      this.wantOwnPaint = m.me !== null;
    } else if (this.readyAsked && !m.ready[this.me]) {
      // El LISTO que se apreto sin conexion.
      this.socket?.sendReady(true);
    }
    this.onState(m, fresh);
  }

  /** `fresh`: recien entro a esta tanda, asi que lo que ya paso no se vuelve a anunciar. */
  private onState(s: CmState, fresh = false): void {
    if (this.reported) return;
    this.s = s;
    this.phaseEnd = performance.now() + s.msLeft;
    if (s.phase === "waiting") {
      this.showWaiting(s);
      return;
    }
    if (s.phase === "over") {
      this.finish(s);
      return;
    }
    if (s.turn !== this.turn) this.enterTurn(s);
    if (s.phase !== this.phase) this.enterPhase(s);
    if (this.role === "seek") this.ammo = s.ammo[this.me];
    if (this.phase === "paint") this.showReady(s);
    // Por si se perdio el tiro (o se entro despues): lo que dice el estado manda.
    s.found.forEach((f, seat) => {
      if (f < 0 || this.shownFound.has(seat)) return;
      const late = fresh || this.phase !== "hunt";
      window.setTimeout(() => this.uncover(seat, s.by[seat], late), late ? 0 : 700);
    });
  }

  private onSnap(m: CmSnap): void {
    for (let i = 0; i + 7 < m.p.length; i += 8) {
      const [seat, x, y, z, r, p, pose, moving] = m.p.slice(i, i + 8);
      if (seat === this.me) continue;
      this.cast.actors[seat]?.goTo(x, y, z, r, p, pose, moving === 1);
    }
  }

  private onPaint(m: CmPaint): void {
    const actor = this.cast.actors[m.seat];
    if (!actor) return;
    if (m.seat === this.me) {
      if (!this.wantOwnPaint) return;
      this.wantOwnPaint = false;
    }
    if (!actor.body.paint.decode(m.d)) console.warn("[camaleon] pintura ilegible de", actor.name);
  }

  private onShot(m: CmShot): void {
    const shooter = this.cast.actors[m.seat];
    if (!shooter) return;
    const point = new THREE.Vector3(...m.h);
    const normal = new THREE.Vector3(...m.n).normalize();
    if (m.seat === this.me) {
      // La bolita propia ya salio al apretar: aca llega el veredicto.
      this.ammo = m.ammo;
      if (m.t >= 0) this.found(m.t, m.seat, point);
      return;
    }
    const from = shooter.placed ? shooter.muzzle(new THREE.Vector3()) : new THREE.Vector3(...m.o);
    SoundEffects.playShot(earAt(this.rig, from.x, from.z, 6));
    this.fx.ball(from, point, shooter.color, () => {
      SoundEffects.playSplat(earAt(this.rig, point.x, point.z, 5));
      if (m.t >= 0) this.found(m.t, m.seat, point);
      else this.splat(point, normal, shooter.color);
    });
  }

  private onWhistle(m: CmWhistle): void {
    const actor = this.cast.actors[m.seat];
    if (!actor || this.phase !== "hunt") return;
    if (m.seat === this.me) {
      SoundEffects.playWhistle({ pan: 0, gain: 0.7 });
      this.hud.pop(m.auto ? "¡Fiu!" : m.pts > 0 ? `+${m.pts}` : "¡Fiu!");
      return;
    }
    if (!actor.placed) return;
    const ear = earAt(this.rig, actor.x, actor.z, 7);
    SoundEffects.playWhistle({ pan: ear.pan, gain: Math.max(0.16, ear.gain) });
    if (this.role !== "seek") return;
    this.arcs.push({
      x: actor.x,
      z: actor.z,
      blur: (Math.random() * 2 - 1) * WHISTLE_BLUR,
      until: performance.now() + 2600,
      set: this.hud.addArc(ear.gain),
    });
  }

  // ---------- Tandas y fases ----------

  private get role(): CmRole {
    return this.s && this.me >= 0 ? this.s.role[this.me] : "out";
  }

  private get painting(): boolean {
    return this.phase === "paint" && this.role === "hide";
  }

  private showWaiting(s: CmState): void {
    const list = this.cast.actors
      .map((a) => `<li class="${s.on[a.seat] ? "is-here" : ""}" style="--c:${a.color}">${escapeHtml(a.name)}</li>`)
      .join("");
    this.hud.showMessage({ title: "Camaleón", body: `Esperando a que entren todos.<ul>${list}</ul>` });
  }

  private enterTurn(s: CmState): void {
    this.turn = s.turn;
    this.phase = "waiting";
    this.inPlace = false;
    this.reveal = null;
    this.shownFound.clear();
    this.caughtAt = null;
    this.watching = -1;
    this.readyAsked = false;
    this.lastWhistle = -Infinity;
    this.posKey = "";
    this.tabled = false;
    this.fx.clear();
    this.cast.actors.forEach((a, i) => a.startTurn(s.role[i]));
    if (this.role === "hide") this.hider!.startTurn(this.cast.actors[this.me]);
    if (this.role === "seek") this.seeker!.startTurn(this.cast.actors[this.me]);
    this.hud.showMessage(null);
    this.hud.showTable(null);
    this.hud.banner(null);
    this.hud.setLids(false);
    void this.loadWorld(s.map);
  }

  private async loadWorld(id: string): Promise<void> {
    const world = await this.loader.load(id);
    // Mientras se armaba pudo empezar otra tanda.
    if (this.s?.map !== id) return;
    // Dos tandas seguidas pueden caer en el mismo mapa: no se cambia, pero hay que ubicarse igual.
    if (this.world !== world) {
      if (this.world) {
        this.scene.remove(this.world.group);
        this.loader.drop(this.worldId);
      }
      this.world = world;
      this.worldId = id;
      this.scene.add(world.group);
    }
    world.showRoof(this.phase !== "intro" && this.phase !== "over");
    if (this.phase !== "over") this.takePlace();
    if (this.phase === "reveal") this.startReveal();
  }

  /** Me pone en el mapa: hace falta el mapa armado y saber que me toca. */
  private takePlace(): void {
    if (!this.world || !this.s || this.inPlace || this.role === "out") return;
    this.inPlace = true;
    const { map } = this.world;
    // Cada uno larga de un lugar distinto.
    const order = this.s.role.slice(0, this.me).filter((r) => r === this.role).length;
    if (this.role === "hide") this.hider!.enter(this.world, map.hiderSpawns[order % map.hiderSpawns.length], this.saved);
    else this.seeker!.enter(this.world, map.seekerSpawns[order % map.seekerSpawns.length], this.saved);
    this.saved = null;
  }

  private enterPhase(s: CmState): void {
    const from = this.phase;
    this.phase = s.phase;
    const { hud, input } = this;
    hud.showCountdown(null);
    hud.setTip(null);
    this.countIndex = -1;
    this.tickSecond = -1;
    if (s.phase !== "intro") {
      hud.showCard(null);
      this.world?.showRoof(true);
    }
    switch (s.phase) {
      case "intro":
        input.setMode("off");
        hud.setView("none");
        hud.setPlate(null);
        this.world?.showRoof(false);
        this.showRole(s);
        break;
      case "paint":
        input.setMode(this.role === "hide" ? "paint" : this.role === "seek" ? "seek" : "watch");
        hud.setView(this.role === "hide" ? "paint" : this.role === "seek" ? "scout" : "none");
        this.sendPos(performance.now(), true);
        break;
      case "lock":
        this.lock(from !== "waiting");
        break;
      case "hunt":
        hud.setLids(false);
        hud.setView(this.role === "hide" ? "hide" : this.role === "seek" ? "seek" : "watch");
        input.setMode(this.role === "seek" ? "seek" : "watch");
        hud.setCross(true);
        if (this.role === "seek") {
          this.backToDoor();
          if (from !== "waiting") hud.banner("¡Salgo a buscar!", "Tirale a lo que te parezca raro", 1700);
        }
        break;
      case "reveal":
        input.setMode("off");
        hud.setView("reveal");
        hud.setPlate(null);
        hud.setHeat(null);
        for (const a of this.cast.actors) a.hidden = false;
        this.startReveal();
        break;
    }
    this.layout(true);
  }

  private showRole(s: CmState): void {
    const names = (role: CmRole): string => listed(this.cast.actors.filter((a) => s.role[a.seat] === role).map((a) => `<b>${escapeHtml(a.name)}</b>`));
    const kicker = `Tanda ${s.turn + 1} de ${s.turns} · ${MAPS[s.map]?.name ?? ""}`;
    const seekers = s.role.filter((r) => r === "seek").length;
    if (this.role === "hide") {
      this.hud.showCard({
        kicker,
        title: "Escondete",
        body: `Pintate como la pared, elegí una pose y quedate quieto. ${seekers > 1 ? "Buscan" : "Busca"} ${names("seek")}.`,
        tone: "hide",
      });
    } else if (this.role === "seek") {
      this.hud.showCard({ kicker, title: "Te toca buscar", body: "Mientras se pintan, recorré el lugar vacío y memorizalo. Ojo: son más chicos que vos.", tone: "seek" });
    } else {
      this.hud.showCard({ kicker, title: "Mirás esta tanda", body: "Entrás a jugar en la próxima.", tone: "out" });
    }
  }

  /** Punto y coma: se entrega la pintura y el que busca vuelve a la puerta con los ojos cerrados. */
  private lock(live: boolean): void {
    if (live) SoundEffects.playBell();
    this.input.setMode(this.role === "seek" ? "seek" : "watch");
    this.hud.setView("none");
    if (this.role === "seek") {
      this.hud.setLids(true);
      this.seeker!.setZoom(false);
      // Recien con los ojos cerrados: ni el salto a la puerta ni la limpieza se ven.
      window.setTimeout(() => {
        if (this.phase !== "lock") return;
        this.fx.clear();
        this.backToDoor();
      }, 420);
      return;
    }
    if (this.role === "hide") {
      this.sendPos(performance.now(), true);
      this.deliverPaint();
    }
    if (live) this.hud.banner("Punto y coma", "El que no se escondió se embroma", 3000);
  }

  /** El que busca arranca siempre desde la puerta (una sola vez por tanda). */
  private atDoor = -1;
  private backToDoor(): void {
    if (!this.world || !this.s || this.role !== "seek" || this.atDoor === this.turn) return;
    this.atDoor = this.turn;
    // El que vuelve de un F5 en plena busqueda sigue donde estaba.
    if (this.phase === "hunt" && this.saved) return;
    this.fx.clear();
    this.inPlace = false;
    this.saved = null;
    this.takePlace();
    this.sendPos(performance.now(), true);
  }

  /** La tabla de la tanda ya esta en pantalla. */
  private tabled = false;
  private startReveal(): void {
    if (!this.world || !this.s || this.reveal) return;
    this.world.showRoof(true);
    this.reveal = new Reveal(
      this.kit,
      this.world,
      () => this.s!,
      () => {
        this.tabled = true;
        this.layout();
        // Con la tabla en pantalla un tironcito no molesta: se arma el mapa que sigue.
        const next = this.s?.next;
        if (next) window.setTimeout(() => void this.loader.load(next), 500);
      },
    );
    this.reveal.mine = this.me;
  }

  private finish(s: CmState): void {
    if (this.phase === "over") return;
    this.phase = "over";
    this.reveal = null;
    this.input.setMode("off");
    const { hud } = this;
    hud.setView("none");
    hud.setPlate(null);
    hud.setTip(null);
    hud.setAlert(null);
    hud.setLids(false);
    hud.showCard(null);
    hud.showCountdown(null);
    hud.banner(null);
    this.world?.showRoof(false);

    // Se corto porque quedo uno solo: los puntos valen para la sala, no para el ranking.
    const alone = s.reason === "alone";
    const score = this.myTotal();
    window.setTimeout(() => this.report(score, !alone), FINAL_MS);
    if (s.turns === 0) {
      hud.showMessage({ title: "No vino nadie", body: "Hacen falta dos para jugar a las escondidas." });
      return;
    }
    // Un F5 justo al final: falta el mapa de fondo.
    if (!this.world) void this.loadWorld(s.map);
    hud.showMessage(null);
    const list = rows(this.cast.actors, s, this.me, true);
    const best = list[0].total;
    const winners = list.filter((r) => r.total === best);
    const won = winners.some((r) => r.mine);
    const title = alone
      ? "Se fueron los demás"
      : winners.length > 1
        ? `Empate entre ${listed(winners.map((w) => w.name))}`
        : won
          ? "¡Ganaste!"
          : `Ganó ${winners[0].name}`;
    hud.showTable(title, list, alone ? "Se cortó la partida" : "");
    SoundEffects.playEnd(won && !alone);
    this.layout();
  }

  /** Puntos con lo ganado en la tanda en curso. */
  private myTotal(): number {
    if (!this.s || this.me < 0) return 0;
    return (this.s.total[this.me] ?? 0) + (this.s.gain[this.me] ?? 0);
  }

  private report(score: number, ranked: boolean): void {
    if (this.reported) return;
    this.reported = true;
    if (!ranked || this.me < 0 || !this.s) {
      this.room?.reportScore(score, { ranked: false });
      return;
    }
    const totals = this.s.total;
    this.room?.reportScore(score, { place: 1 + totals.filter((t) => t > totals[this.me]).length, players: totals.length });
  }

  // ---------- Encontrados ----------

  private found(seat: number, by: number, point: THREE.Vector3): void {
    const actor = this.cast.actors[seat];
    if (!actor || this.shownFound.has(seat)) return;
    // El manchon del tiro queda pintado en el cuerpo.
    const local = actor.body.toLocal(point);
    if (actor.body.paint.dab(actor.body.mats, local, local.clone().multiplyScalar(1.2), HIT_SPLAT / actor.body.scale, parseHex(seatColor(by)))) actor.body.paint.seal();
    this.fx.confetti(point, [actor.color, seatColor(by), "#fbf1d8"]);
    this.uncover(seat, by, false);
  }

  private uncover(seat: number, by: number, late: boolean): void {
    const actor = this.cast.actors[seat];
    if (!actor || this.shownFound.has(seat)) return;
    this.shownFound.add(seat);
    actor.uncover(late);
    if (seat === this.me) this.caughtAt = performance.now() - (late ? CAUGHT_MS : 0);
    if (late || !this.world) return;
    const place = this.world.placeName(actor.x, actor.y, actor.z, actor.body.height);
    const finder = this.cast.actors[by]?.name ?? "";
    if (seat === this.me) {
      SoundEffects.playCaught();
      this.hud.setView("caught");
      this.hud.banner("¡Te encontraron!", `${finder} te vio ${place}`, CAUGHT_MS, "red");
      this.hud.setHeat(null);
      return;
    }
    SoundEffects.playFound();
    this.hud.banner(`¡Piedra libre para ${actor.name}!`, by === this.me ? place : `${place}, por ${finder}`, 2100);
  }

  /** Un tiro que se fue por el cielo del patio no deja manchon. */
  private splat(point: THREE.Vector3, normal: THREE.Vector3, color: string): void {
    const b = this.world?.map.bounds;
    if (!b || point.x < b.x0 - 0.6 || point.x > b.x1 + 0.6 || point.z < b.z0 - 0.6 || point.z > b.z1 + 0.6 || point.y > 3.4) return;
    this.fx.splat(point, normal, color);
  }

  // ---------- Entrada ----------

  private inStickZone(x: number, y: number): boolean {
    if (this.role === "seek") return x < window.innerWidth * 0.44 && y > window.innerHeight * 0.38;
    if (!this.painting) return false;
    const rest = this.hud.stickRest;
    return Math.hypot(x - rest.x, y - rest.y) < rest.r + 16;
  }

  private onLook(dx: number, dy: number, touch: boolean): void {
    if (this.role === "seek" && this.phase !== "reveal") {
      if (this.phase !== "lock") this.seeker?.look(dx, dy, touch);
      return;
    }
    this.watchFreeUntil = performance.now() + 2500;
    this.rig.orbit(dx, dy, touch ? TOUCH_ORBIT : MOUSE_ORBIT);
  }

  private onTap(x: number, y: number, touch: boolean): void {
    if (this.role === "seek") this.shoot(x, y, touch);
    else if (this.painting) this.hider?.tap(x, y);
  }

  private onKey(code: string): void {
    if (this.painting && this.hider) {
      const digit = /^(?:Digit|Numpad)(\d)$/.exec(code);
      if (digit) return this.hider.setPose((Number(digit[1]) + 9) % 10);
      switch (code) {
        case "Space":
          return this.input.requestJump();
        case "KeyG":
          return this.hider.setTool("parts");
        case "KeyR":
          return this.hider.setTool("brush");
        case "KeyB":
          return this.hider.bath();
        case "KeyZ":
          return this.hider.undo();
        case "Enter":
          return this.toggleReady();
      }
      return;
    }
    if (this.role === "seek") {
      if (code === "Space") this.input.requestJump();
      return;
    }
    if (this.isWatching) {
      if (code === "ArrowRight" || code === "KeyD") this.switchWatch(1);
      if (code === "ArrowLeft" || code === "KeyA") this.switchWatch(-1);
    } else if (code === "Space" || code === "KeyF") this.whistle();
  }

  private toggleReady(): void {
    if (!this.painting) return;
    this.readyAsked = !this.readyAsked;
    this.socket?.sendReady(this.readyAsked);
    SoundEffects.playReady(this.readyAsked);
    this.showReady(this.s!);
  }

  private showReady(s: CmState): void {
    const hiders = [...s.role.keys()].filter((i) => s.role[i] === "hide" && s.on[i]);
    const count = hiders.filter((i) => (i === this.me ? this.readyAsked : s.ready[i])).length;
    this.hud.setReady(this.readyAsked, count, hiders.length);
  }

  private shoot(x: number, y: number, touch: boolean): void {
    const practice = this.phase === "paint";
    if ((!practice && this.phase !== "hunt") || !this.seeker) return;
    const color = this.cast.actors[this.me].color;
    const shot = this.seeker.shoot(x, y, touch, practice ? Infinity : this.ammo, (done) => {
      SoundEffects.playSplat();
      // Si toco a alguien, el veredicto lo trae el server.
      if (done.target < 0) this.splat(new THREE.Vector3(...done.point), new THREE.Vector3(...done.normal), color);
    });
    if (!shot || practice) return;
    this.ammo--;
    this.sendPos(performance.now(), true);
    this.socket?.sendShot(shot.origin, shot.point, shot.normal, shot.target);
  }

  private whistle(): void {
    const now = performance.now();
    if (this.phase !== "hunt" || this.role !== "hide" || this.caughtAt !== null) return;
    if (now - this.lastWhistle < WHISTLE_COOLDOWN_MS) return;
    this.lastWhistle = now;
    this.socket?.sendWhistle();
  }

  // ---------- Mirar a los demas ----------

  private get isWatching(): boolean {
    if (this.phase !== "hunt" && this.phase !== "paint") return false;
    return this.role === "out" || (this.caughtAt !== null && performance.now() - this.caughtAt > CAUGHT_MS);
  }

  /** A quien se puede mirar: los que buscan y los que siguen escondidos. */
  private watchable(): Actor[] {
    return this.cast.actors.filter((a) => a.seat !== this.me && a.placed && a.role !== "out" && !a.uncovered);
  }

  private switchWatch(step: number): void {
    const list = this.watchable();
    if (list.length === 0) return;
    const at = list.findIndex((a) => a.seat === this.watching);
    this.watch(list[(at + step + list.length) % list.length]);
    SoundEffects.playTool();
  }

  private watch(actor: Actor): void {
    this.watching = actor.seat;
    this.rig.unit = actor.body.scale;
    this.rig.dist = actor.role === "seek" ? 2.1 : 2.3;
    this.rig.pitch = 0.3;
    this.watchFreeUntil = 0;
    if (actor.role === "seek") this.rig.yaw = actor.yaw + Math.PI;
    this.rig.jumpTo(this.watchPoint(actor));
  }

  private watchPoint(actor: Actor): THREE.Vector3 {
    return actor.role === "seek" ? _p.set(actor.x, actor.y + 1.3, actor.z) : bodyCenter(actor.body, _p);
  }

  private updateWatch(dt: number, now: number): void {
    const list = this.watchable();
    let actor = list.find((a) => a.seat === this.watching);
    if (!actor) {
      // Primero, el que me encontro.
      actor = list.find((a) => a.seat === this.s?.by[this.me]) ?? list.find((a) => a.role === "seek") ?? list[0];
      if (!actor) {
        this.rig.aerial(now, this.world!);
        return;
      }
      this.watch(actor);
    }
    this.hud.setView("watch");
    this.hud.setWatch(actor.name, actor.color, list.length > 1);
    // La camara sigue la mirada del que busca, salvo que el que mira la haya movido.
    if (actor.role === "seek" && now > this.watchFreeUntil) this.rig.yaw += wrapAngle(actor.yaw + Math.PI - this.rig.yaw) * Math.min(1, dt * 3.5);
    this.rig.follow(this.watchPoint(actor), dt, this.world!);
  }

  // ---------- Cada cuadro ----------

  private tick = (now: number): void => {
    requestAnimationFrame(this.tick);
    const raw = (now - this.last) / 1000;
    this.last = now;
    const dt = Math.min(raw, MAX_DT);
    this.tune(raw);
    this.watchConnection(now);
    this.update(dt, now);
    this.draw();
  };

  private update(dt: number, now: number): void {
    const left = Math.max(0, this.phaseEnd - now);
    if (this.world && this.s) {
      switch (this.phase) {
        case "intro":
          this.rig.aerial(now, this.world);
          break;
        case "paint":
        case "lock":
        case "hunt":
          this.play(dt, now, left);
          break;
        case "reveal":
          this.reveal?.update(dt, this.s.phaseMs - left);
          break;
        case "over":
          this.rig.aerial(now, this.world);
          break;
      }
    }
    if (this.phase === "intro") this.countdown(left);
    this.fx.update(dt);
    this.moveCast(dt);
    this.showPlate(left);
  }

  /** Pintarse, punto y coma y busqueda, segun el papel de cada uno. */
  private play(dt: number, now: number, left: number): void {
    const world = this.world!;
    this.showHunted();
    if (this.isWatching) {
      this.updateWatch(dt, now);
      return;
    }
    if (this.role === "seek") {
      this.seeker!.update(dt, this.phase === "lock");
      this.hud.setStick(this.phase === "lock" ? null : this.input.stickView);
      if (this.phase === "lock") this.hud.setLids(true, left > 2600 ? "8" : left > 1700 ? "9" : left > 800 ? "10" : "¡Salgo!");
      else this.seekerTips();
      if (this.phase === "hunt") this.hud.setAmmo(this.ammo, this.cast.actors[this.me].color);
      this.turnArcs(now);
      this.sendPos(now, false);
      return;
    }
    if (this.role === "hide") {
      const free = this.phase === "paint";
      this.hider!.update(dt, now, !free);
      this.dressCursor(free);
      if (free) this.hud.setStick(this.input.stickView);
      if (free || this.phase === "lock") this.sendPos(now, false);
      if (free) this.hider!.painter.sync(now, (d) => this.socket?.sendPaint(d) ?? false);
      else if (!this.delivered) this.deliverPaint();
      if (this.phase === "hunt") this.sweat(now);
      return;
    }
    this.rig.aerial(now, world);
  }

  /** La pintura final se reintenta hasta que sale (el server la acepta un rato mas). */
  private delivered = true;
  private deliverPaint(): void {
    this.delivered = this.hider!.painter.sync(performance.now(), (d) => this.socket?.sendPaint(d) ?? false, true);
  }

  private countdown(left: number): void {
    if (left > COUNTDOWN_MS || left <= 0) return;
    const i = Math.min(COUNTDOWN_LABELS.length - 1, Math.floor((COUNTDOWN_MS - left) / 1000 / COUNTDOWN_STEP));
    if (i === this.countIndex) return;
    this.countIndex = i;
    SoundEffects.playCountdownTick();
    this.hud.showCountdown(COUNTDOWN_LABELS[i]);
  }

  private showPlate(left: number): void {
    const s = this.s;
    if (!s || (this.phase !== "paint" && this.phase !== "hunt")) {
      if (this.phase === "lock") this.hud.setPlate(null);
      return;
    }
    const { role } = this;
    const label =
      this.phase === "paint"
        ? { seek: "Memorizá", hide: "Pintate", out: "Se pintan" }[role]
        : { seek: "Buscá", hide: this.caughtAt !== null ? "Buscando" : "Quieto", out: "Buscando" }[role];
    this.hud.setPlate(label, left, left / Math.max(1, s.phaseMs));
    const second = Math.ceil(left / 1000);
    if (second === this.tickSecond || second > 10 || second < 1) return;
    this.tickSecond = second;
    SoundEffects.playTick(second % 2 === 1);
  }

  private seekerTips(): void {
    const { touch } = this.hud;
    if (this.input.needsClick && !touch) this.hud.setTip("Hacé <b>clic</b> para mirar con el mouse. Caminás con <b>WASD</b>");
    else if (this.phase === "paint") this.hud.setTip(`Memorizá el lugar. ${touch ? "<b>Tocá</b>" : "Hacé <b>clic</b>"} para practicar la puntería`);
    else this.hud.setTip(null);
  }

  /** Los de esta tanda, tambien para el que mira (el que encontraron o el que llego tarde). */
  private showHunted(): void {
    this.hud.setHunted(
      this.cast.actors
        .filter((a) => this.s!.role[a.seat] === "hide")
        .map((a) => ({ name: a.name, color: a.color, found: this.shownFound.has(a.seat) })),
    );
  }

  /** Frio, tibio, caliente: que tan cerca anda el que busca y si esta mirando para aca. */
  private sweat(now: number): void {
    const me = this.cast.actors[this.me];
    if (this.caughtAt !== null) return;
    let near = Infinity;
    if (now - this.heatAt > 120) {
      this.heatAt = now;
      let level = 0;
      for (const a of this.cast.actors) {
        if (a.role !== "seek" || !a.placed) continue;
        const dx = me.x - a.x;
        const dz = me.z - a.z;
        const d = Math.hypot(dx, dz);
        near = Math.min(near, d);
        let l = d < 1.9 ? 3 : d < 3.8 ? 2 : d < 7 ? 1 : 0;
        const looking = Math.abs(wrapAngle(Math.atan2(dx, dz) - a.yaw)) < 0.24;
        if (looking && d < 8 && this.clear(a, me)) l = Math.min(3, l + 1);
        level = Math.max(level, l);
      }
      this.heat = level;
      this.hud.setHeat(level);
      const cool = Math.max(0, 1 - (now - this.lastWhistle) / WHISTLE_COOLDOWN_MS);
      const gain = this.s!.gain[this.me];
      this.hud.setWhistle(Math.min(near <= 3 ? 12 : near <= 6 ? 8 : 4, WHISTLE_CAP - gain), cool, gain >= WHISTLE_CAP);
    }
    const every = [0, 0, 950, 620][this.heat];
    if (every > 0 && now - this.beatAt > every) {
      this.beatAt = now;
      SoundEffects.playHeart(this.heat === 3 ? 1 : 0.4);
    }
  }

  private clear(a: Actor, b: Actor): boolean {
    const y = a.y + 1.5;
    const to = bodyCenter(b.body, _p);
    const dx = to.x - a.x;
    const dy = to.y - y;
    const dz = to.z - a.z;
    const d = Math.hypot(dx, dy, dz);
    return d < 0.1 || this.world!.collision.raycast(a.x, y, a.z, dx / d, dy / d, dz / d, d - 0.35) === null;
  }

  private turnArcs(now: number): void {
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const arc = this.arcs[i];
      if (now > arc.until) {
        this.arcs.splice(i, 1);
        continue;
      }
      const { position } = this.rig.camera;
      const facing = Math.atan2(position.x - arc.x, position.z - arc.z);
      arc.set(wrapAngle(this.seeker!.yaw - facing) + arc.blur);
    }
  }

  private dressCursor(painting: boolean): void {
    const { classList } = this.renderer.domElement;
    classList.toggle("is-grabbing", this.input.doing("orbit"));
    classList.toggle("is-cursorless", painting && this.input.hover !== null && !this.input.doing("orbit"));
    if (!painting) this.hud.setCursor(null);
  }

  /** Alrededor de quien gira la camara. */
  private get star(): Actor | null {
    if (this.phase === "reveal") return this.reveal?.star ?? null;
    if (this.isWatching) return this.cast.actors[this.watching] ?? null;
    const own = this.phase === "paint" || this.phase === "lock" || this.phase === "hunt";
    return own && this.role === "hide" ? this.cast.actors[this.me] : null;
  }

  private moveCast(dt: number): void {
    const eye = this.rig.camera.position;
    const { star } = this;
    // Al lado del cuerpo propio suele haber otro escondido: ese se saca solo si se pega al lente.
    const near = star?.seat === this.me && this.phase !== "reveal" ? 0.7 : 1.15;
    for (const a of this.cast.actors) {
      a.inTheWay = star !== null && a !== star && covers(a, eye, near, this.phase === "reveal" ? star : null);
      const own = a.seat === this.me && this.phase !== "reveal" && this.phase !== "over";
      // Los nombres: siempre los del equipo; los escondidos, solo cuando ya no importa.
      const team = this.phase === "paint" || this.phase === "lock";
      const tag = !own && (a.role === "seek" ? this.watching !== a.seat || !this.isWatching : team || a.uncovered);
      if (a.update(dt, !own, tag && this.phase !== "intro" && this.phase !== "reveal", eye)) SoundEffects.playStep(earAt(this.rig, a.x, a.z, 2.6));
    }
  }

  private sendPos(now: number, force: boolean): void {
    if (!this.inPlace || !this.socket || this.role === "out") return;
    const pos = this.role === "hide" ? this.hider!.pos : this.seeker!.pos;
    const key = `${pos.x.toFixed(3)},${pos.y.toFixed(3)},${pos.z.toFixed(3)},${pos.r.toFixed(3)},${pos.p.toFixed(3)},${pos.s}`;
    const wait = now - this.posAt;
    if (!force && (wait < POS_SEND_MS || (key === this.posKey && wait < POS_IDLE_MS))) return;
    this.posAt = now;
    this.posKey = key;
    this.socket.sendPos(pos);
  }

  // ---------- Dibujo ----------

  private draw(): void {
    this.renderer.clear();
    this.renderer.render(this.scene, this.rig.camera);
    const hand = this.role === "seek" && (this.phase === "paint" || this.phase === "hunt") && this.inPlace;
    if (!hand) return;
    this.renderer.clearDepth();
    this.renderer.render(this.seeker!.scene, this.seeker!.camera);
  }

  /** Un celu que no llega a 40 cuadros baja la resolucion de a poco. */
  private tune(raw: number): void {
    if (raw > 0.12 || !this.world) return;
    this.pace += (raw * 1000 - this.pace) * 0.04;
    this.slowFor = this.pace > 25 ? this.slowFor + raw : 0;
    if (this.slowFor < 1.6) return;
    this.slowFor = 0;
    this.pace = 16;
    const ratio = this.renderer.getPixelRatio();
    if (ratio <= 1) return;
    this.renderer.setPixelRatio(Math.max(1, ratio - 0.35));
    this.resize();
  }

  private resize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.rig.resize(w, h);
    this.layout(true);
  };

  /** Corre la imagen al medio de lo que dejan libre los botones y los carteles. */
  private layout(fresh = false): void {
    if (fresh) this.band = { top: 0, bottom: Infinity };
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const flat = h <= 520;
    const tall = w < h;
    let left = 0;
    let up = 0;
    if (this.phase === "intro") up = flat ? 44 : tall ? h * 0.11 : h * 0.1;
    else if (this.phase !== "over" && this.phase !== "reveal" && this.role === "hide") up = this.intoBand(h);
    else if (this.phase === "reveal") {
      // Con la tabla puesta, el que se salvo queda al costado (o arriba, en el celu parado).
      if (!this.tabled) up = flat ? 18 : h * 0.05;
      else if (tall) up = h * 0.2;
      else left = Math.min(w * 0.2, 260);
    }
    this.rig.setShift(left, up);
  }

  /** Lo que los carteles dejaron libre en lo que va de la fase (ver `intoBand`). */
  private band = { top: 0, bottom: Infinity };

  /**
   * Cuanto subir la imagen para que el cuerpo entre en la franja libre, lo mas al medio que
   * se pueda. La ayuda que se va no agranda la franja: si no, el cuerpo subiria y bajaria con
   * cada cartel, justo cuando se lo esta por tocar.
   */
  private intoBand(h: number): number {
    const free = this.hud.band;
    const top = (this.band.top = Math.max(this.band.top, free.top));
    const bottom = (this.band.bottom = Math.min(this.band.bottom, free.bottom));
    const { up, down } = this.rig.standing;
    const high = top + up;
    const low = bottom - down;
    // Si no entra, lo que sobra se reparte entre la cabeza y los pies.
    const mid = high > low ? (high + low) / 2 : Math.max(high, Math.min(low, h / 2));
    return h / 2 - mid;
  }
}

/** "Ana, Beto y Caro". */
function listed(names: string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}` : (names[0] ?? "");
}

/** Si un cuerpo tapa la vista: esta a menos de `near` de la camara o, si se da `star`, entre ella y el. */
function covers(a: Actor, eye: THREE.Vector3, near: number, star: Actor | null): boolean {
  const { scale } = a.body;
  const dx = a.x - eye.x;
  const dz = a.z - eye.z;
  if (Math.hypot(dx, dz) < near * scale) return true;
  if (!star) return false;
  const sx = star.x - eye.x;
  const sz = star.z - eye.z;
  const len = Math.hypot(sx, sz) || 1;
  const along = (dx * sx + dz * sz) / len;
  return along > 0 && along < len - 0.25 * scale && Math.abs(dx * sz - dz * sx) / len < 0.55 * scale;
}

const _p = new THREE.Vector3();
/** Tope de puntos por chiflar en una tanda (lo aplica el server; aca solo se muestra). */
const WHISTLE_CAP = 40;
