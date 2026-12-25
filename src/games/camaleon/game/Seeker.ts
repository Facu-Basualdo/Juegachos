import * as THREE from "three";
import type { CmPos, Vec3 } from "./CamaleonProtocol";
import { wrapAngle, type Actor } from "./Cast";
import { EYE_HEIGHT, PITCH_LIMIT, SEEKER_SPEED, SHOT_COOLDOWN_MS, TAP_FORGIVE_PX } from "./constants";
import { toWorld, type Kit } from "./Kit";
import type { Spot } from "./MapBuilder";
import { POSE_FIRME } from "./poses";
import { SoundEffects } from "./SoundEffects";
import { viewModel } from "./Utileria";
import { Walker, WALK_SHAPE } from "./Walker";
import type { World } from "./World";

const MOUSE_LOOK = 0.0024;
const TOUCH_LOOK = 0.0062;
const STEP = 0.86;
/** Hasta donde llega un tiro. */
const RANGE = 30;
/** Lugar del soplete en la pantalla (camara propia, de campo fijo). */
const HOLD = new THREE.Vector3(0.21, -0.185, -0.6);
const VIEW_FOV = 46;

export interface Shot {
  origin: Vec3;
  point: Vec3;
  normal: Vec3;
  target: number;
}

/** El que busca: primera persona, soplete en mano. */
export class Seeker {
  yaw = 0;
  pitch = 0;
  zoomed = false;
  /** Escena aparte, dibujada encima: asi el soplete no se mete en las paredes. */
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(VIEW_FOV, 1, 0.02, 5);

  private readonly kit: Kit;
  private actor: Actor;
  private world: World | null = null;
  private readonly walker = new Walker(WALK_SHAPE);
  private readonly hand = new THREE.Group();
  private gun: THREE.Mesh | null = null;
  private gunColor = "";
  private walked = 0;
  private stride = 0;
  private sway = 0;
  private recoil = 0;
  private lastShot = 0;
  private lastYaw = 0;
  private lagYaw = 0;
  private lagPitch = 0;

  constructor(kit: Kit, actor: Actor) {
    this.kit = kit;
    this.actor = actor;
    this.scene.add(this.hand);
  }

  startTurn(actor: Actor): void {
    this.actor = actor;
    this.world = null;
    this.zoomed = false;
    this.walked = 0;
    this.kit.hud.setAim(false);
    if (this.gunColor === actor.color) return;
    this.gunColor = actor.color;
    if (this.gun) {
      this.gun.removeFromParent();
      this.gun.geometry.dispose();
      (this.gun.material as THREE.Material).dispose();
    }
    this.gun = viewModel(actor.color);
    this.hand.add(this.gun);
  }

  /** En la puerta, o donde estaba antes de un F5. */
  enter(world: World, at: Spot, saved: CmPos | null): void {
    this.world = world;
    const body = saved ? saved.r : at.yaw;
    if (saved) this.walker.placeAt(saved.x, saved.y, saved.z, saved.r);
    else this.walker.placeAt(at.x, at.y ?? 0, at.z, at.yaw);
    // El cuerpo mira a +z y la camara a -z.
    this.yaw = this.lastYaw = body + Math.PI;
    this.pitch = saved ? saved.p : -0.06;
    this.actor.hidden = true;
    this.copy();
  }

  get pos(): CmPos {
    const w = this.walker;
    return { x: w.x, y: w.y, z: w.z, r: wrapAngle(this.yaw + Math.PI), p: this.pitch, s: POSE_FIRME, m: w.speed > 0.4 ? 1 : 0 };
  }

  private copy(): void {
    this.actor.place(this.walker.x, this.walker.y, this.walker.z, this.yaw + Math.PI, this.pitch);
  }

  look(dx: number, dy: number, touch: boolean): void {
    const k = (touch ? TOUCH_LOOK : MOUSE_LOOK) * this.kit.rig.aimScale;
    this.yaw -= dx * k;
    this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch - dy * k));
  }

  setZoom(on: boolean): void {
    if (this.zoomed === on) return;
    this.zoomed = on;
    this.kit.hud.setAim(on);
  }

  // ---------- Cada cuadro ----------

  update(dt: number, frozen: boolean): void {
    const { input, rig } = this.kit;
    if (!this.world) return;
    const w = this.walker;
    w.yaw = this.yaw + Math.PI;
    if (!frozen) {
      const v = toWorld(input.move, this.yaw, this.zoomed ? SEEKER_SPEED * 0.55 : SEEKER_SPEED);
      const jump = input.consumeJump();
      if (jump && w.grounded) SoundEffects.playJump();
      const x = w.x;
      const z = w.z;
      w.update(dt, v.x, v.z, jump, this.world.collision);
      if (w.landed) SoundEffects.playLand();
      const d = Math.hypot(w.x - x, w.z - z);
      if (w.grounded) {
        this.walked += d;
        this.stride += d * 3.7;
        if (this.walked > STEP) {
          this.walked = 0;
          SoundEffects.playStep({ pan: 0, gain: 0.32 });
        }
      }
    }
    this.copy();
    const gait = w.grounded ? Math.min(1, w.speed / SEEKER_SPEED) : 0;
    this.sway += (gait - this.sway) * Math.min(1, dt * 9);
    const bob = Math.sin(this.stride * 2) * 0.017 * this.sway;
    rig.first(w.x, w.y + EYE_HEIGHT + bob, w.z, this.yaw, this.pitch, this.zoomed, dt);
    this.updateHand(dt);
  }

  private updateHand(dt: number): void {
    // El soplete llega un poco tarde al giro de la mirada, y patea al tirar.
    const turn = dt > 0 ? wrapAngle(this.yaw - this.lastYaw) : 0;
    this.lastYaw = this.yaw;
    const k = Math.min(1, dt * 10);
    this.lagYaw += (Math.max(-0.12, Math.min(0.12, -turn * 1.6)) - this.lagYaw) * k;
    this.lagPitch += (this.pitch * 0.05 - this.lagPitch) * k;
    this.recoil = Math.max(0, this.recoil - dt * 5.5);
    const kick = this.recoil * this.recoil;
    const { aspect } = this.kit.rig.camera;
    // En vertical la mano va casi al medio: a la derecha estan los botones.
    const side = Math.min(HOLD.x, 0.5 * aspect * aspect * -HOLD.z);
    this.hand.position.set(
      side + Math.sin(this.stride) * 0.007 * this.sway,
      HOLD.y - Math.abs(Math.cos(this.stride)) * 0.008 * this.sway + this.lagPitch - (this.zoomed ? 0.05 : 0),
      HOLD.z + kick * 0.06,
    );
    this.hand.rotation.set(0.03 + kick * 0.22, 0.1 + this.lagYaw, 0);
    if (this.camera.aspect !== aspect) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }
  }

  // ---------- Tirar ----------

  /** Boca del soplete, llevada del dibujo de la mano al mundo. */
  private muzzle(out: THREE.Vector3): THREE.Vector3 {
    this.hand.updateMatrixWorld(true);
    out.set(0, 0.006, -0.32).applyMatrix4(this.hand.matrixWorld);
    // La mano se dibuja con otro lente: se conserva el lugar en la pantalla, no el metro.
    const { camera } = this.kit.rig;
    const k = Math.tan((camera.fov * Math.PI) / 360) / Math.tan((VIEW_FOV * Math.PI) / 360);
    out.x *= k;
    out.y *= k;
    return out.applyMatrix4(camera.matrixWorld);
  }

  /** `ammo`: cuantas quedan (Infinity en la practica). Devuelve el tiro, o null si no salio. */
  shoot(x: number, y: number, touch: boolean, ammo: number, done: (shot: Shot) => void): Shot | null {
    const now = performance.now();
    if (!this.world || now - this.lastShot < SHOT_COOLDOWN_MS) return null;
    if (ammo <= 0) {
      this.lastShot = now;
      SoundEffects.playDry();
      this.kit.hud.dry();
      return null;
    }
    this.lastShot = now;
    const { rig, cast, fx, hud } = this.kit;
    let ray = this.trace(x, y);
    if (ray.target < 0 && touch) ray = this.around(x, y, cast.actors.length) ?? ray;
    this.recoil = 1;
    hud.kick();
    SoundEffects.playShot();
    const shot: Shot = {
      origin: rig.camera.position.toArray() as Vec3,
      point: ray.point.toArray() as Vec3,
      normal: ray.normal.toArray() as Vec3,
      target: ray.target,
    };
    fx.ball(this.muzzle(_m), ray.point, this.actor.color, () => done(shot));
    return shot;
  }

  private trace(x: number, y: number): { target: number; point: THREE.Vector3; normal: THREE.Vector3 } {
    this.kit.rig.ray(x, y, _o, _d);
    const wall = this.world!.raycast(_o, _d, RANGE);
    const dist = wall ? wall.dist : RANGE;
    const found = this.kit.cast.hitHider(_o, _d, dist);
    if (found) return { target: found.actor.seat, point: found.hit.point, normal: found.hit.normal };
    return { target: -1, point: _o.clone().addScaledVector(_d, dist), normal: wall ? wall.normal : _d.clone().negate() };
  }

  /** El dedo tapa lo que se apunta: un toque al ras de un escondido cuenta. */
  private around(x: number, y: number, hiders: number): ReturnType<Seeker["trace"]> | null {
    if (hiders === 0) return null;
    for (const r of [TAP_FORGIVE_PX * 0.5, TAP_FORGIVE_PX]) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const ray = this.trace(x + Math.cos(a) * r, y + Math.sin(a) * r);
        if (ray.target >= 0) return ray;
      }
    }
    return null;
  }
}

const _o = new THREE.Vector3();
const _d = new THREE.Vector3();
const _m = new THREE.Vector3();
