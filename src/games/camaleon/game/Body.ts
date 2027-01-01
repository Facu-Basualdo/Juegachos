import * as THREE from "three";
import { PART, PART_COUNT, buildPose, mannequin, solve, type PoseData } from "./Mannequin";
import { Paint } from "./Paint";
import { POSES, POSE_FIRME } from "./poses";

/**
 * Un jugador: el maniqui con su pose y su pintura.
 *
 * Se dibuja SIN luz: lo que se ve de frente es la pintura tal cual, y un sombreado minimo
 * en los bordes redondea el volumen (es la sombra que lo delata, ver DESIGN.md). Como el
 * escenario tampoco cambia con el angulo, el color que se levanta de la pantalla con el
 * gotero es exactamente el que hay que pintar.
 *
 * Es una sola malla con las matrices de las 17 piezas como uniforme: un dibujo por
 * jugador, y los mismos numeros sirven para los rayos en la CPU.
 */

const VERT = /* glsl */ `
attribute float part;
uniform mat4 uParts[${PART_COUNT}];
uniform vec2 uMarks[${PART_COUNT}];
varying vec2 vUv;
varying vec3 vN;
varying vec3 vEye;
varying float vY;
varying vec2 vMark;
void main() {
  mat4 m = uParts[int(part + 0.5)];
  vMark = uMarks[int(part + 0.5)];
  vec4 p = m * vec4(position, 1.0);
  vY = p.y;
  vN = mat3(modelMatrix) * (mat3(m) * normal);
  vEye = cameraPosition - (modelMatrix * p).xyz;
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * p;
}
`;

const FRAG = /* glsl */ `
uniform sampler2D uPaint;
uniform vec3 uTint;
uniform float uTintLine;
uniform float uShade;
uniform vec4 uTry;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vEye;
varying float vY;
varying vec2 vMark;
const vec3 LIGHT = vec3(0.3015, 0.8292, 0.4706);
const vec3 GLOW = vec3(1.0, 0.62, 0.09);
void main() {
  vec4 texel = texture2D(uPaint, vUv);
  // La parte que se esta por pintar se prueba el color (solo en la pantalla propia: Glow.ts).
  vec3 c = mix(texel.rgb, uTry.rgb, uTry.a * vMark.x);
  // Al presentarlo (piedra libre, final) el color del jugador sube desde los pies.
  float k = smoothstep(uTintLine, uTintLine - 0.06, vY);
  c = mix(c, uTint, k);
  // Manda desde donde se mira, no solo la luz: con luz fija, el que se escondia contra una
  // pared del lado de la sombra quedaba mas oscuro que ella aunque copiara bien el color.
  vec3 n = normalize(vN);
  float facing = dot(n, normalize(vEye));
  float d = facing * 0.6 + dot(n, LIGHT) * 0.4;
  float f = 1.0 - smoothstep(-0.3, 0.36, d);
  // Las ranuras de las articulaciones (en el alfa) tampoco se tapan.
  float shade = mix(1.0, 1.0 - uShade, f) * mix(0.86, 1.0, texel.a);
  c *= pow(shade, 2.2);
  c = mix(c, GLOW, max(vMark.x * smoothstep(0.66, 0.4, facing), vMark.y));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}
`;

/** Cuanto oscurece el sombreado que no se puede tapar (en valores de pantalla). */
const SHADE = 0.13;

let poseCache: PoseData[] | null = null;
export function poseData(id: number): PoseData {
  poseCache ??= POSES.map(buildPose);
  return poseCache[id] ?? poseCache[0];
}

export interface BodyHit {
  dist: number;
  part: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

export class Body {
  /** Origen en los pies; `rotation.y` es el giro. */
  readonly group = new THREE.Group();
  readonly paint = new Paint();
  /** Matriz de cada pieza en el marco del cuerpo (las usan el shader, el pincel y los rayos). */
  readonly mats: THREE.Matrix4[] = Array.from({ length: PART_COUNT }, () => new THREE.Matrix4());
  readonly mesh: THREE.Mesh;
  /** Resaltado de cada pieza: x, se esta probando el color; y, recien pintada. Lo maneja `Glow`. */
  readonly marks: THREE.Vector2[] = Array.from({ length: PART_COUNT }, () => new THREE.Vector2());
  private readonly material: THREE.ShaderMaterial;

  private poseId = POSE_FIRME;
  private readonly quats: THREE.Quaternion[];
  private lift: number;
  private blend = 1;
  private readonly fromQuats: THREE.Quaternion[];
  private fromLift: number;
  private stride = 0;
  private gait = 0;
  private size = 1;

  constructor() {
    const base = poseData(POSE_FIRME);
    this.quats = base.quats.map((q) => q.clone());
    this.fromQuats = base.quats.map((q) => q.clone());
    this.lift = this.fromLift = base.lift;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uParts: { value: this.mats },
        uPaint: { value: this.paint.texture },
        uTint: { value: new THREE.Color("#ffffff") },
        uTintLine: { value: -1 },
        uShade: { value: SHADE },
        uMarks: { value: this.marks },
        uTry: { value: new THREE.Vector4(1, 1, 1, 0) },
      },
    });
    this.mesh = new THREE.Mesh(mannequin().geometry, this.material);
    // La pose mueve los vertices en el shader: la esfera de la geometria no sirve.
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    solve(this.quats, this.lift, this.mats);
  }

  get pose(): number {
    return this.poseId;
  }

  /** Alto de la pose puesta, en el mundo. */
  get height(): number {
    return poseData(this.poseId).height * this.size;
  }

  /**
   * Tamaño contra un cuerpo entero (los que se esconden son mas chicos). Solo achica el
   * dibujo: la pintura, las matrices de las piezas y `toLocal` siguen en medidas de
   * cuerpo entero, asi una pincelada es la misma en cualquier tamaño.
   */
  get scale(): number {
    return this.size;
  }

  set scale(k: number) {
    this.size = k;
    this.group.scale.setScalar(k);
  }

  setPose(id: number, instant = false): void {
    if (id === this.poseId && !instant) return;
    this.poseId = id;
    this.quats.forEach((q, i) => this.fromQuats[i].copy(q));
    this.fromLift = this.lift;
    this.blend = instant ? 1 : 0;
    if (instant) this.apply(0);
  }

  place(x: number, y: number, z: number, yaw: number): void {
    this.group.position.set(x, y, z);
    this.group.rotation.y = yaw;
  }

  /** `mps`: metros por segundo (solo camina en Firme). `aim`: brazo del soplete arriba (los que buscan). */
  update(dt: number, mps: number, aim: number | null = null): void {
    // Con las piernas mas cortas, la misma velocidad son mas pasos.
    const speed = mps / this.size;
    const settled = this.blend >= 1 && speed < 0.05 && this.gait < 0.01 && aim === null;
    if (settled) return;
    this.blend = Math.min(1, this.blend + dt * 5);
    this.gait += ((speed > 0.15 ? 1 : 0) - this.gait) * Math.min(1, dt * 10);
    this.stride += speed * dt * 3.6;
    this.apply(speed, aim);
  }

  private apply(speed: number, aim: number | null = null): void {
    const target = poseData(this.poseId);
    const k = this.blend * this.blend * (3 - 2 * this.blend);
    this.quats.forEach((q, i) => q.slerpQuaternions(this.fromQuats[i], target.quats[i], k));
    this.lift = this.fromLift + (target.lift - this.fromLift) * k;
    let bob = 0;
    if (this.poseId === POSE_FIRME && this.gait > 0.01) {
      const amp = this.gait * Math.min(1, 0.45 + speed * 0.2);
      const s = Math.sin(this.stride);
      swing(this.quats[PART.thighL], -s * 0.62 * amp);
      swing(this.quats[PART.thighR], s * 0.62 * amp);
      swing(this.quats[PART.shinL], Math.max(0, Math.sin(this.stride + 2.2)) * 0.95 * amp);
      swing(this.quats[PART.shinR], Math.max(0, Math.sin(this.stride + 2.2 + Math.PI)) * 0.95 * amp);
      swing(this.quats[PART.armL], s * 0.55 * amp);
      swing(this.quats[PART.armR], -s * 0.55 * amp);
      swing(this.quats[PART.foreL], -0.35 * amp);
      swing(this.quats[PART.foreR], -0.35 * amp);
      swing(this.quats[PART.chest], 0.06 * amp);
      bob = Math.abs(Math.cos(this.stride)) * 0.028 * amp - 0.014 * amp;
    }
    if (aim !== null) {
      // Brazo derecho al frente, siguiendo la mirada.
      this.quats[PART.armR].setFromAxisAngle(_x, -Math.PI / 2 + 0.25 - aim);
      this.quats[PART.foreR].setFromAxisAngle(_x, -0.35);
      this.quats[PART.handR].identity();
      this.quats[PART.head].setFromAxisAngle(_x, -aim * 0.6);
    }
    solve(this.quats, this.lift + bob, this.mats);
  }

  /** Pinta todo el cuerpo con el color del jugador desde los pies (0..1). */
  setTint(hex: string, progress: number): void {
    (this.material.uniforms.uTint.value as THREE.Color).set(hex);
    this.material.uniforms.uTintLine.value = progress <= 0 ? -1 : progress * 1.9 - 0.05;
  }

  /** El color que se prueban las piezas marcadas (null: ninguno, solo se les ve el borde). */
  setTry(hex: string | null): void {
    const { value } = this.material.uniforms.uTry as { value: THREE.Vector4 };
    value.w = hex ? 1 : 0;
    if (!hex) return;
    _color.set(hex);
    value.set(_color.r, _color.g, _color.b, 1);
  }

  /** Rayo del mundo contra el cuerpo (triangulos de la malla gruesa). */
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, max = Infinity): BodyHit | null {
    this.group.updateMatrixWorld();
    const { ray } = mannequin();
    // Adentro del cuerpo se mide en sus unidades, no en metros del mundo.
    let best = max / this.size;
    let part = -1;
    for (let p = 0; p < PART_COUNT; p++) {
      _m.multiplyMatrices(this.group.matrixWorld, this.mats[p]);
      _inv.copy(_m).invert();
      _o.copy(origin).applyMatrix4(_inv);
      _d.copy(dir).transformDirection(_inv);
      const r = ray[p];
      // Descarte por esfera.
      const lx = r.cx - _o.x;
      const ly = r.cy - _o.y;
      const lz = r.cz - _o.z;
      const tca = lx * _d.x + ly * _d.y + lz * _d.z;
      const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
      if (d2 > r.r * r.r || tca < -r.r) continue;
      const t = rayTriangles(r.tris, _o, _d, best, _n);
      if (t < best) {
        best = t;
        part = p;
        _bn.copy(_n).transformDirection(_m);
      }
    }
    if (part < 0) return null;
    const dist = best * this.size;
    return { dist, part, point: origin.clone().addScaledVector(dir, dist), normal: _bn.clone() };
  }

  /** Pasa un punto del mundo al marco del cuerpo (en medidas de cuerpo entero). */
  toLocal(world: THREE.Vector3): THREE.Vector3 {
    this.group.updateMatrixWorld();
    return world.clone().applyMatrix4(_inv.copy(this.group.matrixWorld).invert());
  }

  /** Punto del mundo de una pieza (para colgarle cosas). */
  partMatrix(part: number, out: THREE.Matrix4): THREE.Matrix4 {
    return out.copy(this.mats[part]);
  }

  dispose(): void {
    this.group.removeFromParent();
    this.material.dispose();
    this.paint.dispose();
  }
}

const _x = new THREE.Vector3(1, 0, 0);
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _o = new THREE.Vector3();
const _d = new THREE.Vector3();
const _n = new THREE.Vector3();
const _bn = new THREE.Vector3();
const _color = new THREE.Color();

function swing(q: THREE.Quaternion, angle: number): void {
  q.multiply(_q.setFromAxisAngle(_x, angle));
}

/** Moller-Trumbore contra una lista suelta. Solo caras de frente. Deja la normal en `normal`. */
export function rayTriangles(tris: Float32Array, o: THREE.Vector3, d: THREE.Vector3, max: number, normal: THREE.Vector3): number {
  let best = max;
  for (let i = 0; i < tris.length; i += 9) {
    const ax = tris[i];
    const ay = tris[i + 1];
    const az = tris[i + 2];
    const e1x = tris[i + 3] - ax;
    const e1y = tris[i + 4] - ay;
    const e1z = tris[i + 5] - az;
    const e2x = tris[i + 6] - ax;
    const e2y = tris[i + 7] - ay;
    const e2z = tris[i + 8] - az;
    const px = d.y * e2z - d.z * e2y;
    const py = d.z * e2x - d.x * e2z;
    const pz = d.x * e2y - d.y * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (det < 1e-12) continue;
    const tx = o.x - ax;
    const ty = o.y - ay;
    const tz = o.z - az;
    const u = tx * px + ty * py + tz * pz;
    if (u < 0 || u > det) continue;
    const qx = ty * e1z - tz * e1y;
    const qy = tz * e1x - tx * e1z;
    const qz = tx * e1y - ty * e1x;
    const v = d.x * qx + d.y * qy + d.z * qz;
    if (v < 0 || u + v > det) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (t <= 1e-4 || t >= best) continue;
    best = t;
    normal.set(e1y * e2z - e1z * e2y, e1z * e2x - e1x * e2z, e1x * e2y - e1y * e2x).normalize();
  }
  return best;
}
