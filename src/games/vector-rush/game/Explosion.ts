import * as THREE from "three";
import { getDotTexture } from "./dotTexture";

/** Frenado de las particulas (1/s). */
const DRAG = 2.4;

export interface BurstStyle {
  amount: number;
  lifetime: number;
  size: number;
  speed: [number, number];
  /** Color al nacer y al apagarse. */
  hot: number;
  cool: number;
}

/** Bola de fuego del choque. */
export const FIREBALL: BurstStyle = { amount: 160, lifetime: 0.75, size: 0.9, speed: [4, 16], hot: 0xfff2c0, cool: 0xff5a1e };
/** Chispas de la celda de energia. */
export const SPARKLE: BurstStyle = { amount: 48, lifetime: 0.5, size: 0.34, speed: [3, 10], hot: 0xeafff4, cool: 0x19c878 };

/** Estallido de particulas de un solo uso, aditivo: se dispara, se frena y se apaga. */
export class Explosion {
  private readonly style: BurstStyle;
  private readonly hot: THREE.Color;
  private readonly cool: THREE.Color;
  private readonly points: THREE.Points;
  private readonly positions: THREE.BufferAttribute;
  private readonly colors: THREE.BufferAttribute;
  private readonly velocities: Float32Array;
  private readonly life: Float32Array;

  constructor(scene: THREE.Scene, style: BurstStyle) {
    this.style = style;
    this.hot = new THREE.Color(style.hot);
    this.cool = new THREE.Color(style.cool);
    this.positions = new THREE.BufferAttribute(new Float32Array(style.amount * 3), 3);
    this.colors = new THREE.BufferAttribute(new Float32Array(style.amount * 3), 3);
    this.velocities = new Float32Array(style.amount * 3);
    this.life = new Float32Array(style.amount);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", this.positions);
    geom.setAttribute("color", this.colors);
    const mat = new THREE.PointsMaterial({
      map: getDotTexture(),
      size: style.size,
      sizeAttenuation: true,
      transparent: true,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.points = new THREE.Points(geom, mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
  }

  reset(): void {
    this.life.fill(0);
    this.points.visible = false;
  }

  burst(x: number, y: number, z: number): void {
    const [min, max] = this.style.speed;
    for (let i = 0; i < this.style.amount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      const speed = min + Math.random() * (max - min);
      const k = i * 3;
      this.positions.setXYZ(i, x, y, z);
      this.velocities[k] = Math.sin(phi) * Math.cos(theta) * speed;
      this.velocities[k + 1] = Math.sin(phi) * Math.sin(theta) * speed;
      this.velocities[k + 2] = Math.cos(phi) * speed * 0.6;
      this.life[i] = this.style.lifetime * (0.6 + Math.random() * 0.4);
    }
    this.points.visible = true;
  }

  update(dt: number): void {
    if (!this.points.visible) return;
    const drag = Math.exp(-DRAG * dt);
    let alive = false;
    for (let i = 0; i < this.style.amount; i++) {
      if (this.life[i] > 0) this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.colors.setXYZ(i, 0, 0, 0);
        continue;
      }
      alive = true;
      const k = i * 3;
      const v = this.velocities;
      this.positions.setXYZ(
        i,
        this.positions.getX(i) + v[k] * dt,
        this.positions.getY(i) + v[k + 1] * dt,
        this.positions.getZ(i) + v[k + 2] * dt,
      );
      v[k] *= drag;
      v[k + 1] *= drag;
      v[k + 2] *= drag;
      // Se enfria del color caliente al frio mientras se apaga.
      const f = this.life[i] / this.style.lifetime;
      this.colors.setXYZ(
        i,
        (this.cool.r + (this.hot.r - this.cool.r) * f) * f,
        (this.cool.g + (this.hot.g - this.cool.g) * f) * f,
        (this.cool.b + (this.hot.b - this.cool.b) * f) * f,
      );
    }
    this.positions.needsUpdate = true;
    this.colors.needsUpdate = true;
    this.points.visible = alive;
  }
}
