import * as THREE from "three";
import { BALL_SPEED } from "./constants";

/**
 * Bolitas de pintura, manchones y papelitos. Los manchones quedan pegados toda la tanda:
 * son la cuenta de los tiros errados, a la vista de todos.
 */

const SPLATS = 64;
const BITS = 160;
const BALLS = 14;

interface Ball {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  dur: number;
  done: () => void;
}

interface Bit {
  p: THREE.Vector3;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  rot: THREE.Euler;
  size: number;
  life: number;
  max: number;
  /** Papelito (planea) o gota (cae). */
  paper: boolean;
}

export class Effects {
  readonly group = new THREE.Group();
  private readonly splats: THREE.InstancedMesh;
  private splatCount = 0;
  private readonly bits: THREE.InstancedMesh;
  private readonly live: Bit[] = [];
  private readonly balls: Ball[] = [];
  private readonly ballGeometry = new THREE.SphereGeometry(0.034, 12, 8);

  constructor() {
    this.splats = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: splatTexture(), alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      SPLATS,
    );
    this.bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), BITS);
    for (const m of [this.splats, this.bits]) {
      m.count = 0;
      m.frustumCulled = false;
      // Sin esto el primer `setColorAt` cambia el shader en plena partida.
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((m === this.splats ? SPLATS : BITS) * 3), 3);
      this.group.add(m);
    }
  }

  /** Tanda nueva: paredes limpias. */
  clear(): void {
    this.splatCount = 0;
    this.splats.count = 0;
    this.live.length = 0;
    this.bits.count = 0;
    for (const b of this.balls) this.drop(b);
    this.balls.length = 0;
  }

  private drop(b: Ball): void {
    b.mesh.removeFromParent();
    (b.mesh.material as THREE.Material).dispose();
  }

  /** Bolita que viaja de un punto a otro. El tiro ya esta resuelto: esto es para verlo. */
  ball(from: THREE.Vector3, to: THREE.Vector3, color: string, done: () => void): void {
    if (this.balls.length >= BALLS) {
      done();
      return;
    }
    const mesh = new THREE.Mesh(this.ballGeometry, new THREE.MeshBasicMaterial({ color }));
    mesh.position.copy(from);
    this.group.add(mesh);
    this.balls.push({ mesh, from: from.clone(), to: to.clone(), t: 0, dur: Math.max(0.04, from.distanceTo(to) / BALL_SPEED), done });
  }

  splat(point: THREE.Vector3, normal: THREE.Vector3, color: string, radius = 0.14): void {
    const i = this.splatCount++ % SPLATS;
    _q.setFromUnitVectors(_z, normal);
    _q.multiply(_r.setFromAxisAngle(_z, Math.random() * Math.PI * 2));
    const s = radius * 2 * (0.85 + Math.random() * 0.4);
    _m.compose(_v.copy(point).addScaledVector(normal, 0.004), _q, _s.set(s, s, 1));
    this.splats.setMatrixAt(i, _m);
    this.splats.setColorAt(i, _c.set(color));
    this.splats.count = Math.min(SPLATS, this.splatCount);
    this.splats.instanceMatrix.needsUpdate = true;
    this.splats.instanceColor!.needsUpdate = true;
    this.burst(point, normal, [color], 9, 1.5, 0.028, 0.45, false);
  }

  confetti(point: THREE.Vector3, colors: string[], count = 46): void {
    this.burst(point, _up, colors, count, 3.1, 0.05, 1.9, true);
  }

  private burst(at: THREE.Vector3, dir: THREE.Vector3, colors: string[], count: number, speed: number, size: number, life: number, paper: boolean): void {
    for (let i = 0; i < count && this.live.length < BITS; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.5).add(dir);
      this.live.push({
        p: at.clone().addScaledVector(dir, 0.02),
        v: v.multiplyScalar(speed * (0.5 + Math.random() * 0.6)),
        spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(18),
        rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        size: size * (0.6 + Math.random() * 0.8),
        life: life * (0.7 + Math.random() * 0.5),
        max: life,
        paper,
      });
      this.bits.setColorAt(this.live.length - 1, _c.set(colors[i % colors.length]));
    }
    this.bits.instanceColor!.needsUpdate = true;
  }

  update(dt: number): void {
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      b.t += dt;
      const k = Math.min(1, b.t / b.dur);
      b.mesh.position.lerpVectors(b.from, b.to, k);
      // Una comba minima, para que se lea como algo tirado.
      b.mesh.position.y += Math.sin(k * Math.PI) * Math.min(0.12, b.dur * 0.2);
      if (k < 1) continue;
      this.balls.splice(i, 1);
      this.drop(b);
      b.done();
    }

    if (this.live.length === 0 && this.bits.count === 0) return;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const b = this.live[i];
      b.life -= dt;
      if (b.life <= 0) {
        // El ultimo toma su lugar (con su color).
        const last = this.live.length - 1;
        this.live[i] = this.live[last];
        this.bits.getColorAt(last, _c);
        this.bits.setColorAt(i, _c);
        this.live.length = last;
        this.bits.instanceColor!.needsUpdate = true;
        continue;
      }
      b.v.y -= (b.paper ? 3.4 : 9) * dt;
      b.v.multiplyScalar(Math.exp(-(b.paper ? 2.2 : 0.6) * dt));
      b.p.addScaledVector(b.v, dt);
      b.rot.x += b.spin.x * dt;
      b.rot.y += b.spin.y * dt;
      b.rot.z += b.spin.z * dt;
    }
    this.live.forEach((b, i) => {
      const s = b.size * Math.min(1, b.life * 5);
      _m.compose(b.p, _q.setFromEuler(b.rot), _s.set(s, b.paper ? s * 0.62 : s, 1));
      this.bits.setMatrixAt(i, _m);
    });
    this.bits.count = this.live.length;
    this.bits.instanceMatrix.needsUpdate = true;
  }
}

const _z = new THREE.Vector3(0, 0, 1);
const _up = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/** Manchon: un centro con dedos y gotas sueltas alrededor. */
function splatTexture(): THREE.CanvasTexture {
  const n = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = n;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#ffffff";
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const disc = (x: number, y: number, r: number): void => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  disc(64, 64, 31);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + rnd() * 0.4;
    const len = 33 + rnd() * 17;
    const w = 5 + rnd() * 6;
    c.save();
    c.translate(64, 64);
    c.rotate(a);
    c.beginPath();
    c.moveTo(20, -w * 1.5);
    c.quadraticCurveTo(len * 0.8, -w * 0.4, len, -w * 0.7);
    c.lineTo(len, w * 0.7);
    c.quadraticCurveTo(len * 0.8, w * 0.4, 20, w * 1.5);
    c.fill();
    c.restore();
    disc(64 + Math.cos(a) * len, 64 + Math.sin(a) * len, w * 0.85);
    if (rnd() < 0.5) disc(64 + Math.cos(a + 0.2) * 57, 64 + Math.sin(a + 0.2) * 57, 2 + rnd() * 2.4);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
