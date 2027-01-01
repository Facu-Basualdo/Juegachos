import * as THREE from "three";
import { Rng } from "../sim/rng";
import type { Theme } from "./themes";

const PER_KIND = 9;
/** Alto de la franja que se repite: un juguete que sale por arriba vuelve por abajo. */
const WRAP = 44;
/** Menos que 1: se mueven mas lento que la torre, o sea estan lejos. */
const PARALLAX = 0.45;

interface Toy {
  x: number;
  y: number;
  z: number;
  scale: number;
  spin: number;
  tilt: number;
}

/** Juguetes palidos que flotan a los costados y le dan profundidad al fondo. */
export class Toys {
  readonly object = new THREE.Group();
  private readonly kinds: { mesh: THREE.InstancedMesh; material: THREE.MeshStandardMaterial; toys: Toy[] }[] = [];
  private readonly dummy = new THREE.Object3D();
  private time = 0;

  constructor() {
    const rng = new Rng(20260703);
    const shapes = [
      new THREE.TorusGeometry(0.72, 0.3, 10, 24),
      new THREE.SphereGeometry(0.8, 18, 12),
      new THREE.CapsuleGeometry(0.42, 0.9, 4, 12),
    ];
    for (const shape of shapes) {
      const material = new THREE.MeshStandardMaterial({ roughness: 0.55 });
      const mesh = new THREE.InstancedMesh(shape, material, PER_KIND);
      mesh.frustumCulled = false;
      const toys: Toy[] = [];
      for (let i = 0; i < PER_KIND; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const z = rng.range(-15, -3);
        toys.push({
          x: side * (rng.range(4.6, 10.5) - z * 0.35),
          y: (i / PER_KIND) * WRAP + rng.range(0, 4),
          z,
          scale: rng.range(0.7, 1.5),
          spin: rng.sign() * rng.range(0.15, 0.4),
          tilt: rng.range(0, Math.PI),
        });
      }
      this.kinds.push({ mesh, material, toys });
      this.object.add(mesh);
    }
  }

  setTheme(theme: Theme): void {
    this.kinds.forEach((kind, i) => kind.material.color.setHex(theme.toys[i]));
  }

  update(dt: number, cameraY: number): void {
    this.time += dt;
    const base = cameraY * (1 - PARALLAX);
    for (const { mesh, toys } of this.kinds) {
      toys.forEach((toy, i) => {
        // La posicion mas cercana a la camara de todas sus repeticiones.
        let y = toy.y + base;
        y -= Math.round((y - cameraY) / WRAP) * WRAP;
        this.dummy.position.set(toy.x, y + Math.sin(this.time * 0.7 + toy.tilt) * 0.25, toy.z);
        this.dummy.rotation.set(toy.tilt, this.time * toy.spin, this.time * toy.spin * 0.6);
        this.dummy.scale.setScalar(toy.scale);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(i, this.dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
