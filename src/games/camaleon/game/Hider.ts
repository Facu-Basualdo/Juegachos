import * as THREE from "three";
import { poseData } from "./Body";
import { bodyCenter } from "./CameraRig";
import type { CmPos } from "./CamaleonProtocol";
import { wrapAngle, type Actor } from "./Cast";
import { BRUSHES, HIDER_SPEED, SHUFFLE_SPEED, TURN_SPEED } from "./constants";
import { LOUPE_CELLS, cellHex } from "./Eyedropper";
import { toWorld, type Kit } from "./Kit";
import type { Spot } from "./MapBuilder";
import { Painter } from "./Painter";
import { POSES, POSE_FIRME } from "./poses";
import { SoundEffects } from "./SoundEffects";
import { Walker, WALK_SHAPE, type Shape } from "./Walker";
import type { World } from "./World";

const STEP = 0.8;
/** Hasta donde busca una pared la pose que va pegada. */
const WALL_REACH = 0.95;
/** El color bajo el mouse se relee como mucho cada tanto: leer la pantalla frena la placa. */
const PEEK_MS = 45;
/** Con cuanta calma los brazos salen de la pared al quedarse parado (m/s). */
const EASE_SPEED = 0.45;
/** Giros que se prueban, del mas chico al mas grande, cuando una pose no entra derecho. */
const TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.57, -1.57, 2.2, -2.2, Math.PI];
const LEARNED_KEY = "camaleon:aprendido";

/** Lo que se aprende la primera vez, en orden. */
type Skill = "walk" | "pick" | "bath" | "paint" | "pose" | "turn";
const LESSON: { skill: Skill; mouse: string; touch: string }[] = [
  { skill: "walk", mouse: "Caminá con <b>WASD</b> hasta un rincón que te guste", touch: "Caminá con el <b>joystick</b> hasta un rincón que te guste" },
  { skill: "pick", mouse: "Hacé <b>clic en la pared</b> para copiar su color", touch: "<b>Tocá la pared</b> para copiar su color" },
  { skill: "bath", mouse: "Apretá <b>B</b> para bañarte entero de ese color", touch: "Tocá <b>la ducha</b> para bañarte entero de ese color" },
  { skill: "pose", mouse: "Elegí una <b>pose</b> acá abajo", touch: "Elegí una <b>pose</b> acá abajo" },
  { skill: "paint", mouse: "Copiá otro color y <b>pintate el dibujo</b> encima", touch: "Copiá otro color y <b>pintate el dibujo</b> con el dedo" },
  { skill: "turn", mouse: "Arrastrá con el <b>botón derecho</b> para verte de atrás", touch: "Arrastrá <b>afuera del cuerpo</b> para verte de atrás" },
];

const shapeOf = (pose: number): Shape => (pose === POSE_FIRME ? WALK_SHAPE : poseData(pose));

/**
 * El que se esconde: camina con su maniqui en tercera persona, se acomoda en una pose y se
 * pinta copiando los colores de la casa.
 */
export class Hider {
  readonly painter: Painter;
  private readonly kit: Kit;
  private actor: Actor;
  private world: World | null = null;
  private readonly walker = new Walker(WALK_SHAPE);
  private walked = 0;
  private wasMoving = false;
  private readonly learned = new Set<Skill>();
  private teaching = true;
  private walkedTotal = 0;
  private strokes = 0;
  private peekAt = 0;
  private peek: string | null = null;
  private loupe: { x: number; y: number } | null = null;

  constructor(kit: Kit, actor: Actor) {
    this.kit = kit;
    this.actor = actor;
    this.painter = new Painter(actor.body, kit.rig);
    this.teaching = readFlag() === null;
  }

  startTurn(actor: Actor): void {
    this.actor = actor;
    this.world = null;
    this.painter.startTurn(actor.body);
    this.loupe = null;
    this.peek = null;
    this.walked = this.walkedTotal = 0;
    this.refresh();
    this.kit.hud.setPose(POSE_FIRME);
  }

  /** En su lugar de largada, o donde estaba antes de un F5. */
  enter(world: World, at: Spot, saved: CmPos | null): void {
    this.world = world;
    const pose = saved ? saved.s : POSE_FIRME;
    this.actor.body.setPose(pose, true);
    this.walker.setShape(shapeOf(pose));
    if (saved) this.walker.placeAt(saved.x, saved.y, saved.z, saved.r);
    else this.walker.placeAt(at.x, at.y ?? 0, at.z, at.yaw);
    this.kit.hud.setPose(pose);
    this.copy();
    this.kit.rig.open(this.center(), this.walker.yaw + Math.PI, 0.3, world);
  }

  get pos(): CmPos {
    const w = this.walker;
    return { x: w.x, y: w.y, z: w.z, r: w.yaw, p: 0, s: this.actor.body.pose, m: w.speed > 0.4 ? 1 : 0 };
  }

  private copy(): void {
    const w = this.walker;
    this.actor.place(w.x, w.y, w.z, w.yaw);
    this.actor.speed = w.speed;
    this.actor.body.place(w.x, w.y, w.z, w.yaw);
  }

  private center(): THREE.Vector3 {
    return bodyCenter(this.actor.body, _c);
  }

  // ---------- Cada cuadro ----------

  /** `frozen`: punto y coma o busqueda, ya no se mueve. */
  update(dt: number, now: number, frozen: boolean): void {
    const { input, rig } = this.kit;
    if (!this.world) return;
    if (!frozen) this.walk(dt);
    this.copy();
    rig.follow(this.center(), dt, this.world);
    this.painter.flush();
    if (frozen) return;
    this.cursor(now);
    if (this.loupe) this.readLoupe();
    if (input.doing("orbit")) this.learn("turn");
    this.teach();
  }

  private walk(dt: number): void {
    const { input, rig } = this.kit;
    const world = this.world!;
    const { body } = this.actor;
    const standing = body.pose === POSE_FIRME;
    const v = toWorld(input.move, rig.yaw, standing ? HIDER_SPEED : SHUFFLE_SPEED);
    const moving = Math.hypot(v.x, v.z) > 0.05;
    let jump = input.consumeJump();
    if (jump && !standing) {
      // Saltar con una pose puesta es pararse.
      jump = false;
      this.setPose(POSE_FIRME);
    }
    if (jump && this.walker.grounded) SoundEffects.playJump();
    const x = this.walker.x;
    const z = this.walker.z;
    this.walker.update(dt, v.x, v.z, jump, world.collision);
    if (this.walker.landed) SoundEffects.playLand();
    if (standing && moving) this.walker.yaw += wrapAngle(Math.atan2(v.x, v.z) - this.walker.yaw) * Math.min(1, dt * 12);
    if (input.turn !== 0) this.walker.turn(input.turn * TURN_SPEED * dt, world.collision);

    // Al terminar de acomodarse, la pose de pared se vuelve a pegar.
    if (this.wasMoving && !moving && POSES[body.pose].wall) this.hug(0.4);
    if (standing && !moving && this.walker.grounded) this.walker.ease(poseData(POSE_FIRME), EASE_SPEED * dt, world.collision);
    this.wasMoving = moving;

    const d = Math.hypot(this.walker.x - x, this.walker.z - z);
    this.walkedTotal += d;
    if (this.walkedTotal > 2.2) this.learn("walk");
    if (!standing || !this.walker.grounded) return;
    this.walked += d;
    if (this.walked < STEP) return;
    this.walked = 0;
    SoundEffects.playStep({ pan: 0, gain: 0.3 });
  }

  private hug(reach: number): void {
    this.walker.hugWall(poseData(this.actor.body.pose).back, reach, this.world!.collision);
  }

  // ---------- Pose ----------

  setPose(id: number): void {
    const { body } = this.actor;
    if (!this.world || !POSES[id] || id === body.pose) return;
    const shape = shapeOf(id);
    const w = this.walker;
    const from = { x: w.x, z: w.z, yaw: w.yaw, shape: w.shape };
    // La pared se busca con el cuerpo nuevo: acostado no se llega a ella igual que parado.
    w.setShape(shape);
    const stuck = POSES[id].wall === true && w.hugWall(poseData(id).back, WALL_REACH, this.world.collision);
    if (!w.fit(shape, this.world.collision, stuck ? [0] : TURNS)) {
      w.x = from.x;
      w.z = from.z;
      w.yaw = from.yaw;
      w.setShape(from.shape);
      this.kit.hud.refusePose(id);
      this.say("Así no entrás acá");
      SoundEffects.playNope();
      return;
    }
    body.setPose(id);
    this.kit.hud.setPose(id);
    SoundEffects.playPose();
    if (id !== POSE_FIRME) this.learn("pose");
  }

  // ---------- Pintura ----------

  onBody(x: number, y: number): boolean {
    return this.world !== null && this.painter.touches(x, y, this.world);
  }

  strokeStart(x: number, y: number): void {
    if (!this.painter.start(x, y)) {
      this.say("Primero copiá un color de la pared");
      SoundEffects.playNope();
      return;
    }
    if (++this.strokes >= 5) this.learn("paint");
    this.refresh();
  }

  strokeEnd(undo: boolean): void {
    this.painter.end(undo);
    this.refresh();
  }

  tap(x: number, y: number): void {
    this.choose(this.kit.dropper.pick(x, y));
    this.learn("pick");
  }

  choose(hex: string): void {
    this.painter.setColor(hex);
    SoundEffects.playPick();
    this.refresh();
  }

  setBrush(i: number): void {
    this.painter.brush = i;
    this.painter.bucket = false;
    SoundEffects.playTool();
    this.refresh();
  }

  nextBrush(): void {
    this.setBrush(this.painter.bucket ? this.painter.brush : (this.painter.brush + 1) % BRUSHES.length);
  }

  toggleBucket(): void {
    this.painter.bucket = !this.painter.bucket;
    SoundEffects.playTool();
    this.refresh();
  }

  bath(): void {
    if (this.painter.bath()) this.learn("bath");
    else {
      this.say("Primero copiá un color de la pared");
      SoundEffects.playNope();
    }
    this.refresh();
  }

  undo(): void {
    this.painter.undo();
    this.refresh();
  }

  private refresh(): void {
    const p = this.painter;
    this.kit.hud.setColors(p.color, p.recent);
    this.kit.hud.setTools(p.brush, p.bucket, this.actor.body.paint.canUndo);
  }

  // ---------- Gotero ----------

  setLoupe(x: number, y: number, step: "open" | "move" | "pick" | "cancel"): void {
    if (step === "pick" && this.loupe) {
      const cells = this.kit.dropper.grid(x, y, LOUPE_CELLS);
      this.choose(cellHex(cells, (LOUPE_CELLS * LOUPE_CELLS) >> 1));
      this.learn("pick");
    }
    this.loupe = step === "open" || step === "move" ? { x, y } : null;
    if (!this.loupe) this.kit.hud.setLoupe(null);
  }

  private readLoupe(): void {
    const { x, y } = this.loupe!;
    this.kit.hud.setLoupe({ x, y, cells: this.kit.dropper.grid(x, y, LOUPE_CELLS) });
  }

  /** Con el mouse: anillo del pincel sobre el cuerpo, gota con el color sobre la casa. */
  private cursor(now: number): void {
    const { input, hud } = this.kit;
    const at = input.hover;
    if (!at || input.doing("orbit")) {
      hud.setCursor(null);
      return;
    }
    const radius = this.painter.cursor(at.x, at.y);
    if (radius !== null || input.doing("stroke")) {
      this.peek = null;
      hud.setCursor({ ...at, radius: radius ?? 8, color: this.painter.color, bucket: this.painter.bucket });
      return;
    }
    if (now - this.peekAt > PEEK_MS) {
      this.peekAt = now;
      this.peek = this.kit.dropper.pick(at.x, at.y);
    }
    hud.setCursor({ ...at, radius: null, color: this.peek });
  }

  // ---------- Ayuda ----------

  private sayUntil = 0;

  /** Aviso corto en el lugar de la ayuda. */
  private say(text: string): void {
    this.sayUntil = performance.now() + 1800;
    this.kit.hud.setTip(text);
  }

  private learn(skill: Skill): void {
    if (this.learned.has(skill)) return;
    this.learned.add(skill);
    if (LESSON.every((l) => this.learned.has(l.skill))) writeFlag();
  }

  private teach(): void {
    if (performance.now() < this.sayUntil) return;
    const next = this.teaching ? LESSON.find((l) => !this.learned.has(l.skill)) : undefined;
    this.kit.hud.setTip(next ? (this.kit.hud.touch ? next.touch : next.mouse) : null);
  }
}

const _c = new THREE.Vector3();

function readFlag(): string | null {
  try {
    return localStorage.getItem(LEARNED_KEY);
  } catch {
    return null;
  }
}

function writeFlag(): void {
  try {
    localStorage.setItem(LEARNED_KEY, "1");
  } catch {
    // Sin almacenamiento la ayuda vuelve a salir la proxima: no pasa nada.
  }
}
