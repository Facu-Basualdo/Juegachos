import * as THREE from "three";
import { CELL, DANGER_COLOR, RING_THICKNESS } from "../constants";
import { Surface, ringOffset, surfaceAt, type FloorSpec } from "../sim/floor";
import { floorTop } from "../sim/Simulation";
import { SHARD_RADIUS, buildShard } from "./geometry";
import { solidCells } from "./TowerView";

const CELLS_PER_SHARD = 1.5;
/** Tres pisos rotos seguidos volando a la vez. */
const CAPACITY = 54;
const LIFE = 0.9;
const GRAVITY = 17;

interface Shard {
  life: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  rotation: THREE.Euler;
  spin: THREE.Vector3;
}

const rand = (min: number, max: number): number => min + Math.random() * (max - min);

/** Pedazos del piso que rompe la pelota en llamas. Se achican, no se transparentan. */
export class Debris {
  readonly object: THREE.InstancedMesh;
  private readonly shards: Shard[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private cursor = 0;

  constructor() {
    this.object = new THREE.InstancedMesh(
      buildShard(CELL * CELLS_PER_SHARD * 0.96),
      new THREE.MeshStandardMaterial({ roughness: 0.27 }),
      CAPACITY,
    );
    this.object.frustumCulled = false;
    for (let i = 0; i < CAPACITY; i++) {
      this.shards.push({
        life: 0,
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        rotation: new THREE.Euler(),
        spin: new THREE.Vector3(),
      });
      this.object.setColorAt(i, this.color);
    }
    this.update(0);
  }

  clear(): void {
    for (const shard of this.shards) shard.life = 0;
  }

  shatter(spec: FloorSpec, color: number, towerRotation: number, time: number): void {
    const y = floorTop(spec.index) - RING_THICKNESS / 2;
    const offset = ringOffset(spec, time);
    for (const cell of solidCells(spec, CELLS_PER_SHARD)) {
      const shard = this.shards[this.cursor];
      const danger = surfaceAt(spec, cell + offset, time) === Surface.Danger;
      this.object.setColorAt(this.cursor, this.color.setHex(danger ? DANGER_COLOR : color));
      this.cursor = (this.cursor + 1) % CAPACITY;

      const angle = cell + offset + towerRotation;
      const out = rand(5, 8.5);
      const side = Math.sin(angle);
      shard.life = LIFE;
      shard.position.set(Math.sin(angle) * SHARD_RADIUS, y, Math.cos(angle) * SHARD_RADIUS);
      // Los de adelante se abren a los costados: nada tapa la pelota ni lo que viene.
      const push = Math.cos(angle) > 0 ? Math.sign(side) * (Math.abs(side) * 0.5 + 0.5) : side;
      shard.velocity.set(push * out, rand(1.5, 6), Math.min(0.15, Math.cos(angle)) * out);
      shard.rotation.set(0, angle, 0);
      shard.spin.set(rand(-9, 9), rand(-3, 3), rand(-9, 9));
    }
    this.object.instanceColor!.needsUpdate = true;
  }

  update(dt: number): void {
    for (let i = 0; i < CAPACITY; i++) {
      const s = this.shards[i];
      if (s.life > 0) {
        s.life -= dt;
        s.position.addScaledVector(s.velocity, dt);
        s.position.y -= (GRAVITY * dt * dt) / 2;
        s.velocity.y -= GRAVITY * dt;
        s.rotation.x += s.spin.x * dt;
        s.rotation.y += s.spin.y * dt;
        s.rotation.z += s.spin.z * dt;
      }
      this.dummy.position.copy(s.position);
      this.dummy.rotation.copy(s.rotation);
      this.dummy.scale.setScalar(Math.min(1, Math.max(0, s.life / (LIFE * 0.55))));
      this.dummy.updateMatrix();
      this.object.setMatrixAt(i, this.dummy.matrix);
    }
    this.object.instanceMatrix.needsUpdate = true;
  }
}
