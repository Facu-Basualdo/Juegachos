import * as THREE from "three";
import { poseData } from "./Body";
import { bodyCenter } from "./CameraRig";
import type { CmPos } from "./CamaleonProtocol";
import { wrapAngle, type Actor } from "./Cast";
import { BRUSHES, HIDER_SCALE, HIDER_SPEED, ORBIT_PITCH, PRIMER, SHUFFLE_SPEED, TURN_SPEED, ZONE_FORGIVE_PX } from "./constants";
import { LOUPE_CELLS, cellHex } from "./Eyedropper";
import { Glow } from "./Glow";
import { toWorld, type Kit } from "./Kit";
import { ZONES } from "./Mannequin";
import type { Spot } from "./MapBuilder";
import { Painter, type Tool } from "./Painter";
import { POSES, POSE_FIRME } from "./poses";
import { SoundEffects } from "./SoundEffects";
import { Walker, WALK_SHAPE, type Shape } from "./Walker";
import type { World } from "./World";

/** Largo de un paso, en metros recorridos. */
const STEP = 0.55;
/** Hasta donde busca una pared la pose que va pegada. */
const WALL_REACH = 0.8;
/** Lo que hay bajo el mouse se relee como mucho cada tanto: leer la pantalla frena la placa. */
const PEEK_MS = 45;
/** Con un color en la mano y sin pintarse nada, a los tantos segundos el cuerpo invita. */
const INVITE_AFTER = 0.7;
/** Con cuanta calma los brazos salen de la pared al quedarse parado (m/s). */
const EASE_SPEED = 0.45;
/** Giros que se prueban, del mas chico al mas grande, cuando una pose no entra derecho. */
const TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.57, -1.57, 2.2, -2.2, Math.PI];
const LEARNED_KEY = "camaleon:aprendido-2";

/** Lo que se aprende la primera vez, en orden. `secs`: es un dato, se va solo a los tantos segundos. */
type Skill = "walk" | "pick" | "part" | "more" | "turn" | "pose" | "brush";
const LESSON: { skill: Skill; mouse: string; touch: string; secs?: number }[] = [
  { skill: "walk", mouse: "Caminá con <b>WASD</b> hasta un rincón que te guste", touch: "Caminá con el <b>joystick</b> hasta un rincón que te guste" },
  { skill: "pick", mouse: "Hacé <b>clic en la pared</b> para copiar su color", touch: "<b>Tocá la pared</b> para copiar su color" },
  { skill: "part", mouse: "Ahora hacé <b>clic en una parte de tu cuerpo</b>", touch: "Ahora <b>tocá una parte de tu cuerpo</b>" },
  { skill: "more", mouse: "¡Eso! Seguí con <b>las otras partes</b>, cada una del color que quieras", touch: "¡Eso! Seguí con <b>las otras partes</b>, cada una del color que quieras", secs: 9 },
  { skill: "turn", mouse: "<b>Arrastrá</b> con el mouse para verte de atrás", touch: "<b>Arrastrá</b> el dedo para verte de atrás" },
  { skill: "pose", mouse: "Elegí una <b>pose</b> acá abajo", touch: "Elegí una <b>pose</b> acá abajo" },
  { skill: "brush", mouse: "Con el <b>pincel</b> te dibujás los detalles a mano", touch: "Con el <b>pincel</b> te dibujás los detalles con el dedo", secs: 7 },
];
/** Partes pintadas con las que ya se entendio como es. */
const ENOUGH_PARTS = 3;
const WHOLE = ZONES.flat();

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
  private readonly walker = new Walker(WALK_SHAPE, HIDER_SCALE);
  private walked = 0;
  private wasMoving = false;
  private readonly glow: Glow;
  /** Partes del cuerpo: la que tiene el dedo encima y la que tiene el mouse. */
  private pressed: number | null = null;
  private hovered: number | null = null;
  /** Ya se pinto algo en esta tanda, y hace cuanto que tiene color y no. */
  private painted = false;
  private idle = 0;
  private readonly learned = new Set<Skill>();
  private teaching = true;
  /** Lo que se esta explicando, y hace cuanto. */
  private lesson: Skill | null = null;
  private lessonFor = 0;
  private walkedTotal = 0;
  private parts = 0;
  private peekAt = 0;
  private peek: string | null = null;
  private loupe: { x: number; y: number } | null = null;

  constructor(kit: Kit, actor: Actor) {
    this.kit = kit;
    this.actor = actor;
    this.painter = new Painter(actor.body, kit.rig);
    this.glow = new Glow(actor.body);
    this.teaching = readFlag() === null;
  }

  startTurn(actor: Actor): void {
    this.actor = actor;
    this.world = null;
    this.painter.startTurn(actor.body);
    this.glow.startTurn(actor.body);
    this.loupe = null;
    this.peek = null;
    this.pressed = this.hovered = null;
    this.painted = false;
    this.idle = 0;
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
    this.kit.rig.unit = this.actor.body.scale;
    this.kit.rig.open(this.center(), this.walker.yaw + Math.PI, ORBIT_PITCH, world);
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
    if (frozen) {
      // Desde aca se ve lo mismo que va a ver el que busca.
      this.glow.clear();
      return;
    }
    this.cursor(now);
    if (this.loupe) this.readLoupe();
    this.light(dt);
    if (input.doing("orbit")) this.learn("turn");
    this.teach(dt);
  }

  /** Enciende la parte apuntada; con un color sin estrenar, el cuerpo entero invita. */
  private light(dt: number): void {
    const { color } = this.painter;
    // Apenas hay color: el que volvio de un F5 puede tener el cuerpo ya pintado.
    if (color && this.idle === 0 && !this.painted) this.painted = !this.actor.body.paint.wears(WHOLE, PRIMER);
    this.idle = color && !this.painted ? this.idle + dt : 0;
    const busy = this.loupe !== null || this.kit.input.doing("orbit");
    this.glow.update(dt, busy ? null : (this.pressed ?? this.hovered), color, this.idle > INVITE_AFTER && !busy);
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
    if (this.wasMoving && !moving && POSES[body.pose].wall) this.hug(0.3);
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

  /** Que hace un gesto que arranca en ese punto, si es sobre el cuerpo. */
  touchBody(x: number, y: number, touch: boolean): "stroke" | "press" | null {
    if (!this.world) return null;
    const byParts = this.painter.tool === "parts";
    // Sin color todavia, tocar al lado del cuerpo es querer copiar la pared: ahi no se perdona.
    const slack = touch && byParts && this.painter.color ? ZONE_FORGIVE_PX : 0;
    const zone = this.painter.zoneAt(x, y, this.world, slack);
    if (zone === null) return null;
    if (!byParts) return "stroke";
    this.pressed = zone;
    return "press";
  }

  /** Solto la parte que apretaba: si no era otro gesto, se pinta entera. */
  pressEnd(commit: boolean): void {
    const zone = this.pressed;
    this.pressed = null;
    if (!commit || zone === null) return;
    if (!this.painter.fillZone(zone)) return this.needColor();
    this.glow.flash(zone);
    this.painted = true;
    this.learn("part");
    if (++this.parts >= ENOUGH_PARTS) this.learn("more");
    this.refresh();
  }

  strokeStart(x: number, y: number): void {
    if (!this.painter.start(x, y)) return this.needColor();
    this.painted = true;
    this.learn("part");
    this.learn("more");
    this.refresh();
  }

  strokeEnd(undo: boolean): void {
    this.painter.end(undo);
    this.refresh();
  }

  private needColor(): void {
    this.say(this.kit.hud.touch ? "Primero <b>tocá la pared</b> para copiar un color" : "Primero hacé <b>clic en la pared</b> para copiar un color");
    SoundEffects.playNope();
  }

  tap(x: number, y: number): void {
    const hex = this.kit.dropper.pick(x, y);
    this.kit.hud.flyColor(x, y, hex);
    this.choose(hex);
    this.learn("pick");
  }

  choose(hex: string): void {
    this.painter.setColor(hex);
    this.sayUntil = 0;
    SoundEffects.playPick();
    this.refresh();
  }

  /** Elegir el pincel cuando ya estaba elegido pasa al tamaño que sigue. */
  setTool(tool: Tool): void {
    const { painter } = this;
    if (tool === "brush") {
      if (painter.tool === "brush") painter.brush = (painter.brush + 1) % BRUSHES.length;
      this.learn("brush");
    }
    painter.tool = tool;
    this.pressed = this.hovered = null;
    SoundEffects.playTool();
    this.refresh();
  }

  setBrush(i: number): void {
    this.painter.brush = i;
    SoundEffects.playTool();
    this.refresh();
  }

  bath(): void {
    if (!this.painter.bath()) return this.needColor();
    this.glow.flash();
    this.painted = true;
    this.refresh();
  }

  undo(): void {
    this.painter.undo();
    this.refresh();
  }

  private refresh(): void {
    const p = this.painter;
    this.kit.hud.setColors(p.color, p.recent);
    this.kit.hud.setTools(p.tool, p.brush, this.actor.body.paint.canUndo);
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

  /**
   * Con el mouse: sobre la casa, una gota con el color que se copiaria; sobre el cuerpo, el
   * color que se lleva puesto (o el anillo del pincel).
   */
  private cursor(now: number): void {
    const { input, hud, dropper } = this.kit;
    const { painter } = this;
    const at = input.hover;
    if (!at || input.doing("orbit")) {
      this.hovered = null;
      hud.setCursor(null);
      return;
    }
    if (painter.tool === "brush") {
      const radius = painter.cursor(at.x, at.y);
      if (radius !== null || input.doing("stroke")) {
        this.peek = null;
        hud.setCursor({ ...at, kind: "brush", radius: radius ?? 8, color: painter.color });
        return;
      }
    }
    if (now - this.peekAt > PEEK_MS) {
      this.peekAt = now;
      this.hovered = painter.tool === "parts" ? painter.zoneAt(at.x, at.y, this.world!) : null;
      if (this.hovered === null) this.peek = dropper.pick(at.x, at.y);
    }
    const word = this.teaching && !this.learned.has("more");
    if (this.hovered !== null) hud.setCursor({ ...at, kind: "paint", color: painter.color, word: word && painter.color ? "Pintar" : "" });
    else hud.setCursor({ ...at, kind: "copy", color: this.peek, word: word ? "Copiar" : "" });
  }

  // ---------- Ayuda ----------

  private sayUntil = 0;

  /** Aviso corto en el lugar de la ayuda. */
  private say(html: string): void {
    this.sayUntil = performance.now() + 2000;
    this.kit.hud.setTip(html);
  }

  private learn(skill: Skill): void {
    if (this.learned.has(skill)) return;
    this.learned.add(skill);
    if (LESSON.every((l) => this.learned.has(l.skill))) writeFlag();
  }

  private teach(dt: number): void {
    if (performance.now() < this.sayUntil) return;
    // Con un color recien copiado, lo que sigue es usarlo, aunque se haya salteado algun paso.
    const from = this.painter.color ? LESSON.findIndex((l) => l.skill === "part") : 0;
    const pending = LESSON.map((l, i) => ({ l, late: i < from })).filter(({ l }) => !this.learned.has(l.skill));
    const next = this.teaching ? (pending.find((p) => !p.late) ?? pending[0])?.l : undefined;
    this.lessonFor = next && next.skill === this.lesson ? this.lessonFor + dt : 0;
    this.lesson = next?.skill ?? null;
    if (next?.secs && this.lessonFor > next.secs) this.learn(next.skill);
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
