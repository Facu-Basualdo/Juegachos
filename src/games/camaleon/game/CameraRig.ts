import * as THREE from "three";
import type { Body } from "./Body";
import { poseData } from "./Body";
import { FOV, FOV_PORTRAIT, ORBIT_MAX, ORBIT_MIN, ORBIT_PITCH, ORBIT_START, PITCH_LIMIT, ZOOM_FOV } from "./constants";
import type { World } from "./World";

const NEAR = 0.05;
/** A menos de esto de lo que mira, la camara ya no se acerca mas: corta lo que tapa. */
const CLOSEST = 1.15;
const WALL_GAP = 0.12;
/** Donde quedan la cabeza y los pies del que esta parado, desde lo que mira la camara (metros de cuerpo entero). */
const HEAD = 0.97;
const FEET = -0.78;
/** A que distancia termina quedando: casi siempre hay algo que la adelanta un poco. */
const ORBIT_USUAL = 2.2;
/** Aire que la camara deja a los costados: un mueble pegado al lente tapa media pantalla. */
const SIDE_GAP = 0.24;
const AERIAL_FOV = 40;
/** En la presentacion se mira de un poco mas lejos: hay que ver donde estaba, no solo a el. */
const FRAME_FAR = 3.2;
/** Un mueble a menos de esto del lente tapa; y por donde se prueba la imagen, de -1 a 1. */
const IN_FRONT = 1.4;
const ACROSS = [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9];
const UP = [-0.75, -0.25, 0.25];

/**
 * Las camaras del juego, una sola a la vez: la orbita alrededor del cuerpo (pintarse,
 * escondido, mirar), la primera persona del que busca, la maqueta desde arriba y la que
 * presenta a los que se salvaron.
 */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, NEAR, 120);
  /** Giro (rotation.y) y, en la orbita, altura de la camara sobre lo que mira. */
  yaw = 0;
  pitch = 0.28;
  /** Distancia de la orbita, como si se mirara un cuerpo entero. */
  dist = ORBIT_START;
  /**
   * Tamaño de lo que se mira: achica todas las distancias de la orbita. El que se esconde
   * ocupa en su pantalla lo mismo que ocuparia uno entero, y la casa le queda grande.
   */
  unit = 1;

  private shown = ORBIT_START;
  private readonly focus = new THREE.Vector3();
  private fov = FOV;
  private readonly shift = new THREE.Vector2();
  private readonly shiftTo = new THREE.Vector2();
  private w = 1;
  private h = 1;

  constructor() {
    this.camera.rotation.order = "YXZ";
  }

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.camera.aspect = w / h;
    this.apply();
  }

  /**
   * Corre la imagen (en pixeles, hacia la izquierda y hacia arriba): lo que se mira tiene
   * que quedar en el medio de lo que dejan libre los botones y los carteles.
   */
  setShift(left: number, up: number): void {
    this.shiftTo.set(left, up);
  }

  get baseFov(): number {
    const k = Math.max(0, Math.min(1, (1.25 - this.w / this.h) / 0.6));
    return FOV + (FOV_PORTRAIT - FOV) * k;
  }

  private apply(): void {
    this.camera.fov = this.fov;
    if (this.shift.lengthSq() > 0.25) this.camera.setViewOffset(this.w, this.h, this.shift.x, this.shift.y, this.w, this.h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  private lens(fov: number, dt: number): void {
    const k = dt > 0 ? 1 - Math.exp(-14 * dt) : 1;
    this.fov += (fov - this.fov) * k;
    this.shift.lerp(this.shiftTo, dt > 0 ? 1 - Math.exp(-8 * dt) : 1);
  }

  /** Rayo que pasa por un punto de la pantalla. Arranca donde se empieza a ver. */
  ray(x: number, y: number, origin: THREE.Vector3, dir: THREE.Vector3): void {
    const nx = (x / this.w) * 2 - 1;
    const ny = 1 - (y / this.h) * 2;
    origin.set(nx, ny, -1).unproject(this.camera);
    dir.set(nx, ny, 0.5).unproject(this.camera).sub(origin).normalize();
  }

  /**
   * Pixeles que ocupa un cuerpo parado hacia arriba y hacia abajo del centro, desde donde
   * arranca la orbita. Se mira desde arriba: la cabeza esta mas cerca que los pies.
   */
  get standing(): { up: number; down: number } {
    const px = this.h / (2 * Math.tan((this.baseFov * Math.PI) / 360));
    const reach = (y: number): number => (px * y * Math.cos(ORBIT_PITCH)) / (ORBIT_USUAL - y * Math.sin(ORBIT_PITCH));
    return { up: reach(HEAD), down: -reach(FEET) };
  }

  /** Pixeles de pantalla que ocupa un metro a esa distancia. */
  pixelsPerMeter(dist: number): number {
    return this.h / (2 * Math.tan((this.camera.fov * Math.PI) / 360) * Math.max(0.05, dist));
  }

  // ---------- Orbita ----------

  /** Arrastre en pixeles. */
  orbit(dx: number, dy: number, k: number): void {
    this.yaw -= dx * k;
    this.pitch = Math.max(-0.5, Math.min(PITCH_LIMIT, this.pitch + dy * k));
  }

  zoomBy(factor: number): void {
    this.dist = Math.max(ORBIT_MIN, Math.min(ORBIT_MAX, this.dist * factor));
  }

  /**
   * Gira alrededor de `target`. Si hay una pared en el medio la camara se adelanta, y en
   * un rincon apretado (abajo de la cama) deja de acercarse y el plano cercano recorta lo
   * que tapa: siempre se tiene que poder ver para pintarse.
   */
  follow(target: THREE.Vector3, dt: number, world: World): void {
    const k = dt > 0 ? 1 - Math.exp(-16 * dt) : 1;
    this.focus.lerp(target, k);
    const cp = Math.cos(this.pitch);
    const dx = Math.sin(this.yaw) * cp;
    const dy = Math.sin(this.pitch);
    const dz = Math.cos(this.yaw) * cp;
    const { unit } = this;
    const closest = CLOSEST * unit;
    let want = this.dist * unit;
    // El piso y el techo no son cajas: la camara se frena antes.
    if (dy < -0.01) want = Math.min(want, Math.max(0.3 * unit, (this.focus.y - 0.07) / -dy));
    if (dy > 0.01) want = Math.min(want, Math.max(0.6 * unit, (world.map.height - 0.08 - this.focus.y) / dy));
    const hit = world.collision.raycast(this.focus.x, this.focus.y, this.focus.z, dx, dy, dz, want + WALL_GAP);
    if (hit) want = Math.max(hit.t - WALL_GAP, Math.min(want, closest));
    // Acercarse es ya (nunca del otro lado de una pared); alejarse y esquivar, suave.
    if (want < this.shown) this.shown = want;
    const calm = Math.max(Math.min(want, closest), this.beside(want, dx, dy, dz, world));
    this.shown = dt === 0 ? calm : this.shown + (calm - this.shown) * (1 - Math.exp(-7 * dt));
    this.camera.near = hit && this.shown > hit.t - 0.05 ? Math.max(NEAR, this.shown - hit.t + 0.03) : NEAR;
    this.lens(this.baseFov, dt);
    this.camera.position.set(this.focus.x + dx * this.shown, this.focus.y + dy * this.shown, this.focus.z + dz * this.shown);
    this.camera.rotation.set(-this.pitch, this.yaw, 0);
    this.apply();
  }

  /** Hasta donde puede ir sin que algo que esta al lado (y no en el medio) se le pegue al lente. */
  private beside(want: number, dx: number, dy: number, dz: number, world: World): number {
    // Ejes de la pantalla: derecha y arriba.
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    let best = want;
    for (const [sx, sy] of SIDES) {
      const side = sx * this.unit;
      const up = sy * this.unit;
      const x = dx * want + rx * side - Math.sin(this.yaw) * sp * up;
      const y = dy * want + cp * up;
      const z = dz * want + rz * side - Math.cos(this.yaw) * sp * up;
      const len = Math.hypot(x, y, z);
      const hit = world.collision.raycast(this.focus.x, this.focus.y, this.focus.z, x / len, y / len, z / len, len);
      if (hit) best = Math.min(best, (hit.t / len) * want - 0.04);
    }
    return best;
  }

  /** Salta a mirar otra cosa, sin recorrer el camino. */
  jumpTo(target: THREE.Vector3): void {
    this.focus.copy(target);
    this.shown = this.dist * this.unit;
  }

  /** Que parte de la imagen (0 a 1) taparia un mueble que esta mas cerca del lente que el cuerpo. */
  private covered(dist: number, world: World): number {
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    const sp = Math.sin(this.pitch);
    const cp = Math.cos(this.pitch);
    const x = this.focus.x + sy * cp * dist;
    const y = this.focus.y + sp * dist;
    const z = this.focus.z + cy * cp * dist;
    const tall = Math.tan((this.baseFov * Math.PI) / 360);
    const wide = (tall * this.w) / this.h;
    let hits = 0;
    for (const across of ACROSS) {
      for (const up of UP) {
        const a = across * wide;
        const b = up * tall;
        const dx = cy * a - sy * sp * b - sy * cp;
        const dy = cp * b - sp;
        const dz = -sy * a - cy * sp * b - cy * cp;
        const len = Math.hypot(dx, dy, dz);
        if (world.collision.raycast(x, y, z, dx / len, dy / len, dz / len, IN_FRONT * this.unit)) hits++;
      }
    }
    return hits / (ACROSS.length * UP.length);
  }

  /** Arranca a mirar desde `yaw`, o desde el costado mas parecido que deje ver el lugar. */
  open(target: THREE.Vector3, yaw: number, pitch: number, world: World): void {
    this.jumpTo(target);
    this.pitch = pitch;
    const cp = Math.cos(pitch);
    let best = -Infinity;
    let pick = yaw;
    for (let i = 0; i < 17; i++) {
      const turn = ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 8;
      this.yaw = yaw + turn;
      const free = this.beside(this.dist * this.unit, Math.sin(this.yaw) * cp, Math.sin(pitch), Math.cos(this.yaw) * cp, world);
      const score = free / this.unit - this.covered(free, world) * 2 - Math.abs(turn) * 0.22;
      if (score <= best) continue;
      best = score;
      pick = this.yaw;
    }
    this.yaw = pick;
  }

  // ---------- Primera persona ----------

  first(x: number, y: number, z: number, yaw: number, pitch: number, zoomed: boolean, dt: number): void {
    this.camera.near = NEAR;
    this.lens(zoomed ? ZOOM_FOV : this.baseFov, dt);
    this.camera.position.set(x, y, z);
    this.camera.rotation.set(pitch, yaw, 0);
    this.apply();
  }

  /** Cuanto gira la mirada por pixel, segun el zoom. */
  get aimScale(): number {
    return this.fov / this.baseFov;
  }

  // ---------- Maqueta ----------

  /** El mapa entero desde arriba, girando apenas. En vertical se mira de costado para que entre. */
  aerial(now: number, world: World): void {
    const b = world.map.bounds;
    const aspect = this.w / this.h;
    const tall = aspect < 0.95;
    const pitch = 1.06;
    const w = (tall ? b.z1 - b.z0 : b.x1 - b.x0) + (tall ? 2.4 : 1.4);
    const d = ((tall ? b.x1 - b.x0 : b.z1 - b.z0) + 1) * Math.sin(pitch) + world.map.height * Math.cos(pitch);
    const t = Math.tan((AERIAL_FOV * Math.PI) / 360);
    // Corrida hacia arriba, le queda menos alto para entrar.
    const room = 1 - (2 * Math.abs(this.shiftTo.y)) / this.h;
    const dist = Math.max(w / (2 * t * aspect), d / (2 * t * room)) + 4.4;
    const yaw = (tall ? Math.PI / 2 : 0) + Math.sin(now * 0.00035) * 0.17;
    this.camera.near = 1;
    this.fov = AERIAL_FOV;
    this.shift.copy(this.shiftTo);
    const cp = Math.cos(pitch) * dist;
    this.camera.position.set((b.x0 + b.x1) / 2 + Math.sin(yaw) * cp, Math.sin(pitch) * dist, (b.z0 + b.z1) / 2 + Math.cos(yaw) * cp);
    this.camera.rotation.set(-pitch, yaw, 0);
    this.apply();
  }

  // ---------- Presentacion ----------

  /** Acomoda la orbita para mostrar un cuerpo: el lado con mas aire, mejor si es de frente. */
  frame(body: Body, world: World): void {
    const target = bodyCenter(body, _c);
    const face = body.group.rotation.y;
    const unit = (this.unit = body.scale);
    let best = -Infinity;
    for (let i = 0; i < 20; i++) {
      const yaw = (i / 20) * Math.PI * 2;
      for (const pitch of [0.12, 0.45, 0.95]) {
        const cp = Math.cos(pitch);
        const hit = world.collision.raycast(target.x, target.y, target.z, Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp, FRAME_FAR * unit);
        const free = Math.min(hit ? hit.t : FRAME_FAR * unit, (world.map.height - 0.1 - target.y) / Math.sin(pitch)) / unit;
        const score = Math.min(FRAME_FAR - 0.3, free) + Math.cos(yaw - face) * 0.35 - Math.abs(pitch - 0.3) * 0.5;
        if (score <= best) continue;
        best = score;
        this.yaw = yaw;
        this.pitch = pitch;
        this.dist = Math.max(1.3, Math.min(FRAME_FAR - 0.4, free - WALL_GAP / unit));
      }
    }
    this.jumpTo(target);
  }
}

const SIDES: [side: number, up: number][] = [
  [SIDE_GAP, 0],
  [-SIDE_GAP, 0],
  [0, SIDE_GAP * 0.7],
  [0, -SIDE_GAP * 0.7],
];
const _c = new THREE.Vector3();

const centers = new Map<number, THREE.Vector3>();

/** Centro del cuerpo en su pose, en el mundo: lo que mira la camara. */
export function bodyCenter(body: Body, out: THREE.Vector3): THREE.Vector3 {
  let c = centers.get(body.pose);
  if (!c) {
    const p = poseData(body.pose).probes;
    const lo = new THREE.Vector3(Infinity, Infinity, Infinity);
    const hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (let i = 0; i < p.length; i += 4) {
      lo.min(_p.set(p[i], p[i + 1], p[i + 2]));
      hi.max(_p);
    }
    c = lo.add(hi).multiplyScalar(0.5);
    centers.set(body.pose, c);
  }
  return out.copy(c).multiplyScalar(body.scale).applyAxisAngle(_up, body.group.rotation.y).add(body.group.position);
}

const _p = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
