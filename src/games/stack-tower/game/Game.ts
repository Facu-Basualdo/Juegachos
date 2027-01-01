import { initRoomMode, type RoomMode } from "../../../shared/room/roomMode";
import { BANDS, bandIndex } from "./bands";
import { BASE_WIDTH, COUNTDOWN_LABELS, COUNTDOWN_STEP, MAX_DT, RESTART_GUARD } from "./constants";
import { Hud } from "./Hud";
import { InputController } from "./InputController";
import { debutNotice } from "./motion";
import { Renderer } from "./Renderer";
import { SoundEffects } from "./SoundEffects";
import { Tower } from "./Tower";

type State = "ready" | "countdown" | "playing" | "dead";

const GAME_ID = "stack-tower";
/** El sufijo es la temporada del ranking: las marcas de la version vieja no se comparan. */
const BEST_KEY = "stack-tower:best:2";
const BEST_FLOOR_KEY = "stack-tower:best-floor:2";

/** Estados de la partida, bucle y enlace con la sala. Las reglas viven en Tower, el dibujo en Renderer. */
export class Game {
  private readonly tower = new Tower();
  private readonly renderer: Renderer;
  private readonly hud: Hud;
  private readonly input: InputController;
  /** Modo sala (multijugador): activo solo con ?room= en la URL. */
  private readonly room: RoomMode | null;

  private state: State = "ready";
  private best = Number(localStorage.getItem(BEST_KEY)) || 0;
  private bestFloor = Number(localStorage.getItem(BEST_FLOOR_KEY)) || 0;
  /** Hasta que instante esta simulada la partida (reloj de performance.now). */
  private simTime = performance.now();
  private deadFor = 0;
  private countdownTime = 0;
  private lastCountdownIndex = -1;
  private frame = 0;

  constructor(container: HTMLElement) {
    this.renderer = new Renderer(container);
    this.hud = new Hud(container);
    this.hud.showStart(this.best);

    this.room = initRoomMode(GAME_ID, {
      getScore: () => this.tower.score,
      onStart: () => this.beginCountdown(),
    });

    // Sobre el container y no sobre el canvas: las pantallas de inicio y fin lo tapan.
    this.input = new InputController(container, (at) => this.onPress(at));
    window.addEventListener("resize", this.onResize);
    this.frame = requestAnimationFrame(this.tick);
  }

  private onPress(at: number): void {
    switch (this.state) {
      case "ready":
        this.beginCountdown();
        break;
      case "playing":
        // El encastre se juzga a la hora del toque: a 30 fps el ultimo cuadro puede
        // tener 33 ms, que es mas que toda la ventana del perfecto.
        this.advance(at);
        this.drop();
        break;
      case "dead":
        // En modo sala se juega una sola partida por ronda: sin reintento.
        if (this.room) return;
        if (this.deadFor > RESTART_GUARD) this.beginCountdown();
        break;
    }
  }

  private beginCountdown(): void {
    this.tower.reset();
    this.renderer.reset();
    this.state = "countdown";
    this.countdownTime = 0;
    this.lastCountdownIndex = -1;
    this.hud.hide();
    this.hud.showTag(false);
    this.hud.setScore(0, 0, 0, true);
  }

  private updateCountdown(dt: number): void {
    this.countdownTime += dt;
    const index = Math.floor(this.countdownTime / COUNTDOWN_STEP);
    if (index >= COUNTDOWN_LABELS.length) {
      this.state = "playing";
      this.hud.showCountdown(null);
      this.hud.showTag(true);
      this.tower.begin();
    } else if (index !== this.lastCountdownIndex) {
      this.lastCountdownIndex = index;
      SoundEffects.playCountdownTick();
      this.hud.showCountdown(COUNTDOWN_LABELS[index]);
    }
  }

  private drop(): void {
    const bandBefore = bandIndex(this.tower.floors);
    const result = this.tower.drop();
    if (!result) return;
    const { score, floors, streak } = this.tower;
    this.renderer.onDrop(result, streak);
    if (result.kind === "miss") {
      this.die();
      return;
    }
    if (result.kind === "perfect") SoundEffects.playPerfect(streak, result.grown > 0.5);
    else SoundEffects.playPlace(result.cut?.width ?? 0);
    this.hud.setScore(score, floors, streak, this.tower.top.width >= BASE_WIDTH - 0.5);
    this.hud.bump(result.kind === "perfect");
    const band = bandIndex(floors);
    if (band !== bandBefore) {
      this.hud.showBanner(BANDS[band].name);
      SoundEffects.playBand();
    }
    const notice = debutNotice(floors + 1);
    if (notice) this.hud.showBanner(notice);
  }

  private die(): void {
    this.state = "dead";
    this.deadFor = 0;
    SoundEffects.playMiss();
    const { score, floors, perfects, bestStreak } = this.tower;
    const isRecord = score > this.best;
    if (isRecord) {
      this.best = score;
      localStorage.setItem(BEST_KEY, String(score));
    }
    if (floors > this.bestFloor) {
      this.bestFloor = floors;
      localStorage.setItem(BEST_FLOOR_KEY, String(floors));
    }
    this.hud.showTag(false);
    this.hud.showGameOver({ score, floors, perfects, bestStreak, bandName: BANDS[bandIndex(floors)].name, best: this.best, isRecord });
    if (this.room) this.room.reportScore(score);
    else this.hud.showRanking(GAME_ID, score);
  }

  /** Lleva la simulacion hasta el instante `now`. La llaman el cuadro y cada toque. */
  private advance(now: number): void {
    const dt = Math.min((now - this.simTime) / 1000, MAX_DT);
    // El reloj del cuadro puede ser anterior a un toque ya procesado.
    if (dt <= 0) return;
    this.simTime = now;
    if (this.state === "dead") this.deadFor += dt;
    else if (this.state === "countdown") this.updateCountdown(dt);
    this.tower.update(dt);
    this.hud.update(dt);
    // Medir la tarjeta obliga a recalcular el layout: solo cuando hace falta el encuadre final.
    this.renderer.update(this.tower, dt, this.state === "dead" ? this.hud.freeArea() : null);
  }

  private tick = (now: number): void => {
    this.advance(now);
    this.renderer.draw(this.tower, this.bestFloor);
    this.frame = requestAnimationFrame(this.tick);
  };

  private onResize = (): void => this.renderer.resize();

  dispose(): void {
    cancelAnimationFrame(this.frame);
    window.removeEventListener("resize", this.onResize);
    this.input.dispose();
  }
}
