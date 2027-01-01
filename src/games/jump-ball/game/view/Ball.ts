import * as THREE from "three";
import { BALL_RADIUS } from "../constants";
import { MeshBuilder } from "./MeshBuilder";

const CORAL = new THREE.Color(0xff6a3c);
const CREAM = new THREE.Color(0xfff0d6);
const LEAF = 0x7ed957;

/** Completa los atributos que pide el material del mundo en una geometria de three. */
function dress(g: THREE.BufferGeometry, color: (x: number, y: number, z: number) => THREE.Color, glow = 0): THREE.BufferGeometry {
  const p = g.getAttribute("position");
  const col = new Float32Array(p.count * 3);
  const aux = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    color(p.getX(i), p.getY(i), p.getZ(i)).toArray(col, i * 3);
    aux[i * 2] = glow;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aux", new THREE.BufferAttribute(aux, 2));
  g.setAttribute("chunk", new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
  return g;
}

/**
 * La criatura: cuerpo coral con banda crema, cola, brote en la cabeza y cara (mira para
 * adelante; la vemos en el inicio y en las vueltas de los hongos). Solo la pose: donde
 * esta lo decide `Run`.
 */
export class Ball {
  readonly object = new THREE.Group();
  /** Gira y se deforma; `object` solo se traslada. */
  private readonly body = new THREE.Group();
  private readonly sprout = new THREE.Group();
  private lean = 0;
  private sproutTilt = 0;
  private sproutVel = 0;
  private squash = 0;
  private squashVel = 0;

  constructor(material: THREE.Material) {
    const R = BALL_RADIUS;
    // Polos sobre x: asi la banda crema es un paralelo y su borde sale limpio.
    const skin = new THREE.SphereGeometry(R, 28, 40);
    skin.rotateZ(Math.PI / 2);
    // Banda apenas mas grande que el cuerpo, en vez de pintar vertices a medias.
    const band = new THREE.SphereGeometry(R * 1.012, 40, 10, 0, Math.PI * 2, Math.PI / 2 - 0.3, 0.6);
    band.rotateZ(Math.PI / 2);
    this.body.add(new THREE.Mesh(dress(skin, () => CORAL, 0.28), material));
    this.body.add(new THREE.Mesh(dress(band, () => CREAM, 0.35), material));

    const face = new MeshBuilder();
    for (const s of [-1, 1]) {
      face.glow = 0;
      face.blob(s * 0.17, 0.1, -R * 0.9, 0.072, 0.115, 0.05, 0x2c1430);
      face.glow = 1.3;
      face.blob(s * 0.17 + 0.022, 0.15, -R * 0.98, 0.026, 0.032, 0.02, 0xffffff);
      face.glow = 0.3;
      face.blob(s * 0.3, -0.03, -R * 0.78, 0.07, 0.042, 0.04, 0xff9d8f);
    }
    face.glow = 0;
    face.blob(0, -0.02, -R * 0.99, 0.045, 0.022, 0.025, 0x7a2638);
    face.glow = 0.35;
    face.blob(0, -0.1, R * 1.02, 0.13, 0.13, 0.12, 0xfff0d6, 0xe8c8b0);
    this.body.add(new THREE.Mesh(face.build(), material));

    const leaf = new MeshBuilder();
    leaf.glow = 0.5;
    leaf.cone(0, -0.03, 0, 0.03, 0.022, 0.2, 5, 0x5fa850);
    for (const s of [-1, 1]) {
      const y = 0.17;
      const pts = [[0, 0], [0.13, 0.13], [0.3, 0.15], [0.19, 0.02]] as const;
      const v = (i: number, z: number): [number, number, number] => [s * pts[i][0], y + pts[i][1], z];
      for (const back of [false, true]) {
        const f = (a: [number, number, number], b: [number, number, number], c: [number, number, number], k: number): void =>
          back ? leaf.tri(a, c, b, LEAF, k) : leaf.tri(a, b, c, LEAF, k);
        f(v(0, 0), v(3, 0.07), v(2, 0), 1);
        f(v(0, 0), v(2, 0), v(1, -0.05), 0.82);
      }
    }
    this.sprout.add(new THREE.Mesh(leaf.build(), material));
    this.sprout.position.y = R * 0.97;
    this.body.add(this.sprout);
    this.object.add(this.body);
  }

  /** Golpe de la pisada: se aplasta y rebota solo. */
  hit(force: number): void {
    this.squash = force;
    this.squashVel = 0;
  }

  /**
   * @param vx velocidad lateral (u/s), para inclinarse
   * @param rise -1..1, sube o baja: se estira con la velocidad
   * @param yaw 0 mira adelante, PI mira a camara
   * @param flip vuelta hacia adelante, en radianes
   */
  pose(x: number, y: number, z: number, vx: number, rise: number, yaw: number, flip: number, dt: number): void {
    this.object.position.set(x, y, z);
    this.lean += (-vx * 0.045 - this.lean) * (1 - Math.exp(-dt * 14));

    // Resortes amortiguados, en pasos cortos para que no dependan de los fps.
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.squashVel += (-420 * this.squash - 20 * this.squashVel) * h;
      this.squash += this.squashVel * h;
      const pull = -rise * 0.55;
      this.sproutVel += (-160 * (this.sproutTilt - pull) - 11 * this.sproutVel) * h;
      this.sproutTilt += this.sproutVel * h;
    }
    const sy = Math.max(0.5, 1 + 0.17 * rise * rise - this.squash);
    const sx = 1 / Math.sqrt(sy);
    this.body.scale.set(sx, sy, sx);
    this.body.position.y = (sy - 1) * BALL_RADIUS * 0.5;
    this.body.rotation.set(-flip - rise * 0.1, yaw, this.lean * (1 - (2 * yaw) / Math.PI));
    this.sprout.rotation.set(this.sproutTilt, 0, -this.lean * 1.6);
  }
}
