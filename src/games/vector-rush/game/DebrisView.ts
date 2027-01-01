import * as THREE from "three";
import {
  DEBRIS_CELL,
  DEBRIS_COLOR,
  DEBRIS_KEEP_CHANCE,
  DEBRIS_OBJ_MAX_RADIUS,
  DEBRIS_OBJ_MIN_RADIUS,
  ICE_COLOR,
  MAX_FIELDS,
  ROCK_COLOR,
} from "./constants";
import type { Field } from "./FieldTrack";
import type { Layout } from "./layout";

/** Objetos por campo, como mucho (la grilla da 24). */
const PER_FIELD = 30;
/** Floats por objeto: forma, posicion, escala, giro inicial y velocidad de giro. */
const STRIDE = 13;
const ROCK = 0;
const ICE = 1;
const BOX = 2;
const CYLINDER = 3;

const rand = (min: number, max: number): number => min + Math.random() * (max - min);

/**
 * Las rocas, el hielo y la chatarra de todos los campos en cuatro InstancedMesh (uno
 * por forma): cuatro llamadas de dibujo en total. Son decorado: lo que choca es la
 * pared, por eso el azar de aca no necesita semilla.
 */
export class DebrisView {
  readonly group = new THREE.Group();

  private readonly meshes: THREE.InstancedMesh[];
  private readonly data = new Float32Array(MAX_FIELDS * PER_FIELD * STRIDE);
  private readonly amount = new Uint8Array(MAX_FIELDS);
  private readonly serials = new Int32Array(MAX_FIELDS).fill(-1);
  private spin = 0;

  private readonly pos = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly euler = new THREE.Euler();
  private readonly quat = new THREE.Quaternion();
  private readonly matrix = new THREE.Matrix4();

  constructor() {
    const rock = new THREE.MeshStandardMaterial({ color: ROCK_COLOR, metalness: 0.2, roughness: 0.95, flatShading: true });
    const ice = new THREE.MeshStandardMaterial({
      color: ICE_COLOR,
      metalness: 0.1,
      roughness: 0.3,
      emissive: ICE_COLOR,
      emissiveIntensity: 0.3,
      flatShading: true,
      transparent: true,
      opacity: 0.85,
    });
    const metal = new THREE.MeshStandardMaterial({ color: DEBRIS_COLOR, metalness: 0.8, roughness: 0.68, flatShading: true });
    const max = MAX_FIELDS * PER_FIELD;
    this.meshes = [
      new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), rock, max),
      new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), ice, max),
      new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), metal, max),
      new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1.6, 8), metal, max),
    ];
    for (const m of this.meshes) {
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(m);
    }
  }

  update(dt: number, fields: readonly Field[], layout: Layout): void {
    this.spin += dt;
    for (const m of this.meshes) m.count = 0;

    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      if (!f.active) continue;
      if (this.serials[i] !== f.serial) this.scatter(i, f, layout);
      let k = i * PER_FIELD * STRIDE;
      for (let n = 0; n < this.amount[i]; n++, k += STRIDE) {
        const d = this.data;
        this.pos.set(d[k + 1], d[k + 2], d[k + 3] + f.z);
        this.scale.set(d[k + 4], d[k + 5], d[k + 6]);
        this.euler.set(d[k + 7] + d[k + 10] * this.spin, d[k + 8] + d[k + 11] * this.spin, d[k + 9] + d[k + 12] * this.spin);
        this.matrix.compose(this.pos, this.quat.setFromEuler(this.euler), this.scale);
        const mesh = this.meshes[d[k]];
        mesh.setMatrixAt(mesh.count++, this.matrix);
      }
    }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
  }

  /** Reparte los objetos en una grilla movida, dejando libre el carril. */
  private scatter(slot: number, f: Field, layout: Layout): void {
    this.serials[slot] = f.serial;
    const edgeX = layout.halfW + DEBRIS_CELL * 0.5;
    const edgeY = layout.halfH + DEBRIS_CELL * 0.5;
    let n = 0;
    for (let gx = -edgeX; gx <= edgeX + 0.001; gx += DEBRIS_CELL) {
      for (let gy = -edgeY; gy <= edgeY + 0.001; gy += DEBRIS_CELL) {
        if (n >= PER_FIELD) break;
        const x = gx + rand(-1, 1) * DEBRIS_CELL * 0.32;
        const y = gy + rand(-1, 1) * DEBRIS_CELL * 0.32;
        const r = rand(DEBRIS_OBJ_MIN_RADIUS, DEBRIS_OBJ_MAX_RADIUS);
        // Nada asoma adentro del marco (el hielo es 1.5 veces mas largo que su radio).
        const reach = f.debris === "ice" ? r * 1.5 : r * 1.15;
        if (Math.abs(x - f.x) < f.halfW + reach && Math.abs(y - f.y) < f.halfH + reach) continue;
        if (Math.random() > DEBRIS_KEEP_CHANCE) continue;
        this.write(slot, n++, f, x, y, r);
      }
    }
    this.amount[slot] = n;
  }

  private write(slot: number, n: number, f: Field, x: number, y: number, r: number): void {
    const d = this.data;
    const k = (slot * PER_FIELD + n) * STRIDE;
    let shape = ROCK;
    let sx = r * rand(0.8, 1.2);
    let sy = r * rand(0.8, 1.2);
    let sz = r * rand(0.8, 1.2);
    if (f.debris === "ice") {
      shape = ICE;
      sx = sz = r * 0.7;
      sy = r * 1.5;
    } else if (f.debris === "debris") {
      if (Math.random() < 0.5) {
        shape = BOX;
        sx = r * rand(0.7, 1.7);
        sy = r * rand(0.7, 1.7);
        sz = r * rand(0.7, 1.7);
      } else {
        shape = CYLINDER;
        sx = sz = r * 0.8;
        sy = r;
      }
    }
    d[k] = shape;
    d[k + 1] = x;
    d[k + 2] = y;
    d[k + 3] = rand(-0.9, 0.9);
    d[k + 4] = sx;
    d[k + 5] = sy;
    d[k + 6] = sz;
    for (let a = 0; a < 3; a++) {
      d[k + 7 + a] = Math.random() * Math.PI;
      d[k + 10 + a] = rand(-0.5, 0.5);
    }
  }
}
