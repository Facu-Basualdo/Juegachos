import * as THREE from "three";
import { Body, type BodyHit } from "./Body";
import type { CmRole } from "./CamaleonProtocol";
import { HIDER_SCALE, REMOTE_EASE, seatColor } from "./constants";
import { PART } from "./Mannequin";
import { POSE_FIRME } from "./poses";
import { blobShadow, gun, nameTag, paperHat } from "./Utileria";

/** Largo de un paso, en metros recorridos. */
const STEP = 0.82;
const TINT_TIME = 0.85;
/** Lo que se le permite a un rival "saltar" sin dibujar el camino. */
const TELEPORT = 2.5;

/** Un jugador en escena: su cuerpo, lo que lleva puesto y hacia donde va (si es remoto). */
export class Actor {
  readonly seat: number;
  readonly name: string;
  readonly color: string;
  readonly body = new Body();
  role: CmRole = "out";
  /** Ya se sabe donde esta en esta tanda. */
  placed = false;
  /** En primera persona el cuerpo propio no se dibuja. */
  hidden = false;
  /** Pegado a la camara del que mira: tampoco, que no tape. */
  inTheWay = false;
  x = 0;
  y = 0;
  z = 0;
  /** Giro del cuerpo (mira a +z en 0) e inclinacion de la mirada. */
  yaw = 0;
  pitch = 0;
  moving = false;
  speed = 0;

  private tx = 0;
  private ty = 0;
  private tz = 0;
  private tyaw = 0;
  private tpitch = 0;
  private walked = 0;
  private tint = 0;
  private tinting = false;
  private readonly hat: THREE.Mesh;
  private readonly gun: THREE.Mesh;
  private readonly shadow = blobShadow();
  private readonly tag: THREE.Sprite;

  constructor(seat: number, name: string, scene: THREE.Scene, anisotropy: number) {
    this.seat = seat;
    this.name = name;
    this.color = seatColor(seat);
    this.hat = paperHat(anisotropy);
    this.gun = gun(this.color);
    this.tag = nameTag(name, this.color);
    for (const m of [this.hat, this.gun]) {
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      this.body.group.add(m);
    }
    this.body.group.visible = this.tag.visible = this.shadow.visible = false;
    scene.add(this.body.group, this.shadow, this.tag);
  }

  startTurn(role: CmRole): void {
    this.role = role;
    this.placed = false;
    this.hidden = false;
    this.tint = 0;
    this.tinting = false;
    this.speed = this.walked = 0;
    this.pitch = this.tpitch = 0;
    this.body.scale = role === "hide" ? HIDER_SCALE : 1;
    this.body.setTint(this.color, 0);
    this.body.paint.reset();
    if (role === "seek") this.body.paint.fill(this.color);
    this.body.setPose(POSE_FIRME, true);
    this.hat.visible = this.gun.visible = role === "seek";
  }

  /** Lo pone directo en un lugar (el propio, o uno que recien aparece). */
  place(x: number, y: number, z: number, yaw: number, pitch = 0): void {
    this.placed = true;
    this.x = this.tx = x;
    this.y = this.ty = y;
    this.z = this.tz = z;
    this.yaw = this.tyaw = yaw;
    this.pitch = this.tpitch = pitch;
  }

  /** Posicion que llego por la red. */
  goTo(x: number, y: number, z: number, yaw: number, pitch: number, pose: number, moving: boolean): void {
    if (!this.placed || Math.hypot(x - this.x, z - this.z) > TELEPORT) {
      this.place(x, y, z, yaw, pitch);
      this.body.setPose(pose, true);
    }
    this.tx = x;
    this.ty = y;
    this.tz = z;
    this.tyaw = yaw;
    this.tpitch = pitch;
    this.moving = moving;
    if (pose !== this.body.pose) this.body.setPose(pose);
  }

  /** Lo encontraron o se presenta al final: su color sube desde los pies. */
  uncover(instant = false): void {
    this.tinting = true;
    if (instant) this.tint = 1;
  }

  get uncovered(): boolean {
    return this.tinting;
  }

  /** `remote`: suaviza hacia lo ultimo que llego. Devuelve si dio un paso (para el ruido). */
  update(dt: number, remote: boolean, showTag: boolean, eye: THREE.Vector3): boolean {
    let step = false;
    if (remote) {
      const k = 1 - Math.exp(-REMOTE_EASE * dt);
      const px = this.x;
      const pz = this.z;
      this.x += (this.tx - this.x) * k;
      this.y += (this.ty - this.y) * k;
      this.z += (this.tz - this.z) * k;
      this.yaw += wrapAngle(this.tyaw - this.yaw) * k;
      this.pitch += (this.tpitch - this.pitch) * k;
      const moved = Math.hypot(this.x - px, this.z - pz);
      if (dt > 0) this.speed += (moved / dt - this.speed) * Math.min(1, dt * 12);
      if (this.role === "seek" && this.placed) {
        this.walked += moved;
        if (this.walked > STEP) {
          this.walked = 0;
          step = true;
        }
      }
    }
    if (this.tinting && this.tint < 1) this.tint = Math.min(1, this.tint + dt / TINT_TIME);
    if (this.tinting) this.body.setTint(this.color, this.tint);

    const seen = this.placed && !this.hidden && !this.inTheWay && this.role !== "out";
    this.body.group.visible = seen;
    this.shadow.visible = seen && this.role === "seek";
    this.tag.visible = seen && showTag;
    if (!seen) return step;
    this.body.place(this.x, this.y, this.z, this.yaw);
    this.body.update(dt, this.speed, this.role === "seek" ? this.pitch : null);
    if (this.role === "seek") {
      this.hat.matrix.copy(this.body.mats[PART.head]);
      this.gun.matrix.multiplyMatrices(this.body.mats[PART.handR], GRIP);
      this.hat.matrixWorldNeedsUpdate = this.gun.matrixWorldNeedsUpdate = true;
      this.shadow.position.set(this.x, this.y + 0.012, this.z);
    }
    if (showTag) {
      this.tag.position.set(this.x, this.y + this.body.height + (this.role === "seek" ? 0.32 : 0.2), this.z);
      // De cerca no crece y de lejos se sigue leyendo.
      const h = 0.04 * Math.max(1.2, Math.min(7, this.tag.position.distanceTo(eye)));
      this.tag.scale.set(h * (this.tag.userData.ratio as number), h, 1);
    }
    return step;
  }

  /** Boca del soplete en el mundo (de ahi salen las bolitas de los demas). */
  muzzle(out: THREE.Vector3): THREE.Vector3 {
    this.body.group.updateMatrixWorld();
    return out.set(0, 0, -0.32).applyMatrix4(this.gun.matrix).applyMatrix4(this.body.group.matrixWorld);
  }

  dispose(): void {
    for (const m of [this.hat, this.gun, this.shadow]) {
      m.removeFromParent();
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.tag.removeFromParent();
    this.tag.material.map?.dispose();
    this.tag.material.dispose();
    this.body.dispose();
  }
}

/** El soplete apunta a -z; la mano, colgando, a -y y con el dorso en +z. */
const GRIP = new THREE.Matrix4().compose(
  new THREE.Vector3(0, -0.075, 0.03),
  new THREE.Quaternion()
    .setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI)),
  new THREE.Vector3(1, 1, 1),
);

export function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/** Todos los jugadores, por asiento. */
export class Cast {
  readonly actors: Actor[] = [];
  private readonly scene: THREE.Scene;
  private readonly anisotropy: number;

  constructor(scene: THREE.Scene, anisotropy: number) {
    this.scene = scene;
    this.anisotropy = anisotropy;
  }

  fill(seats: string[]): void {
    if (this.actors.length === seats.length && this.actors.every((a, i) => a.name === seats[i])) return;
    for (const a of this.actors) a.dispose();
    this.actors.length = 0;
    seats.forEach((name, seat) => this.actors.push(new Actor(seat, name, this.scene, this.anisotropy)));
  }

  /** Primer escondido sin encontrar que toca un rayo antes de `max`. */
  hitHider(origin: THREE.Vector3, dir: THREE.Vector3, max: number): { actor: Actor; hit: BodyHit } | null {
    let best: { actor: Actor; hit: BodyHit } | null = null;
    for (const actor of this.actors) {
      if (actor.role !== "hide" || !actor.placed || actor.uncovered) continue;
      const hit = actor.body.raycast(origin, dir, best ? best.hit.dist : max);
      if (hit) best = { actor, hit };
    }
    return best;
  }
}
