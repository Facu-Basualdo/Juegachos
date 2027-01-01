import * as THREE from "three";
import { BALL_DISTANCE, FIRE_COLORS } from "../constants";

const CAPACITY = 240;

interface Particle {
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  size: number;
}

const rand = (min: number, max: number): number => min + Math.random() * (max - min);

/** Gotas de pintura, estela, llamas y papelitos: bolitas opacas que se achican. */
export class Particles {
  readonly object: THREE.InstancedMesh;
  private readonly items: Particle[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private cursor = 0;

  constructor() {
    this.object = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 8, 6),
      new THREE.MeshStandardMaterial({ roughness: 0.35 }),
      CAPACITY,
    );
    this.object.frustumCulled = false;
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let i = 0; i < CAPACITY; i++) {
      this.items.push({ life: 0, maxLife: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, size: 0 });
      this.object.setMatrixAt(i, this.dummy.matrix);
      this.object.setColorAt(i, this.color);
    }
  }

  clear(): void {
    for (const p of this.items) p.life = 0;
  }

  /** Salpicadura al picar. */
  splash(y: number, color: number, count: number, force: number): void {
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const v = rand(0.5, 1) * force;
      const p = this.spawn(color, rand(0.035, 0.085), rand(0.35, 0.6), 16);
      p.x = Math.cos(a) * 0.14;
      p.y = y;
      p.z = BALL_DISTANCE + Math.sin(a) * 0.14;
      p.vx = Math.cos(a) * v;
      p.vz = Math.sin(a) * v;
      p.vy = rand(0.8, 1.5) * force;
    }
  }

  /** Estela de caida; prendida fuego, bolitas mas grandes y desparejas. */
  trail(y: number, color: number, fire: boolean): void {
    if (!fire) {
      const p = this.spawn(color, 0.17, 0.3, 0);
      p.x = 0;
      p.y = y;
      p.z = BALL_DISTANCE;
      p.vx = p.vy = p.vz = 0;
      return;
    }
    const p = this.spawn(FIRE_COLORS[(Math.random() * FIRE_COLORS.length) | 0], rand(0.1, 0.22), rand(0.3, 0.5), -5);
    p.x = rand(-0.13, 0.13);
    p.y = y + rand(0, 0.15);
    p.z = BALL_DISTANCE + rand(-0.1, 0.16);
    p.vx = p.x * 3;
    p.vy = rand(0.5, 2);
    p.vz = 0;
  }

  /** Papelitos de cambio de nivel, a los dos costados de la torre. */
  confetti(y: number, colors: readonly number[], count: number): void {
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const p = this.spawn(colors[i % colors.length], rand(0.05, 0.11), rand(0.8, 1.3), 9);
      p.x = side * rand(2.2, 2.9);
      p.y = y + rand(-1, 1);
      p.z = rand(0, 1.5);
      p.vx = side * rand(0.2, 2.6);
      p.vy = rand(2, 7);
      p.vz = rand(-1, 1);
    }
  }

  private spawn(color: number, size: number, life: number, gravity: number): Particle {
    const i = this.cursor;
    this.cursor = (i + 1) % CAPACITY;
    const p = this.items[i];
    p.size = size;
    p.life = p.maxLife = life;
    p.gravity = gravity;
    this.object.setColorAt(i, this.color.setHex(color));
    this.object.instanceColor!.needsUpdate = true;
    return p;
  }

  update(dt: number): void {
    for (let i = 0; i < CAPACITY; i++) {
      const p = this.items[i];
      if (p.life > 0) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt - (p.gravity * dt * dt) / 2;
        p.z += p.vz * dt;
        p.vy -= p.gravity * dt;
      }
      const t = Math.max(0, p.life / p.maxLife);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.scale.setScalar(p.size * Math.sqrt(t));
      this.dummy.updateMatrix();
      this.object.setMatrixAt(i, this.dummy.matrix);
    }
    this.object.instanceMatrix.needsUpdate = true;
  }
}
