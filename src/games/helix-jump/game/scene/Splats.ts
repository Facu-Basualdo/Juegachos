import * as THREE from "three";
import { Rng } from "../sim/rng";

const POOL = 28;
const VARIANTS = 4;
const SIZE = 128;

/** Mancha de pintura blanca sobre transparente: el color lo pone el material. */
function splatTexture(seed: number): THREE.CanvasTexture {
  const rng = new Rng(seed);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;
  const c = SIZE / 2;
  ctx.fillStyle = "#fff";

  const blob = (x: number, y: number, r: number): void => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  blob(c, c, SIZE * 0.29);
  const arms = rng.int(6, 8);
  for (let i = 0; i < arms; i++) {
    const a = ((i + rng.range(-0.3, 0.3)) / arms) * Math.PI * 2;
    const len = SIZE * rng.range(0.27, 0.37);
    const r = SIZE * rng.range(0.06, 0.1);
    const x = c + Math.cos(a) * len;
    const y = c + Math.sin(a) * len;
    // Cuello que une la gota con el centro.
    ctx.lineWidth = r * 1.8;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.lineTo(x, y);
    ctx.stroke();
    blob(x, y, r);
    if (rng.chance(0.35)) blob(c + Math.cos(a) * SIZE * 0.465, c + Math.sin(a) * SIZE * 0.465, SIZE * 0.026);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

interface Splat {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  age: number;
  size: number;
}

/** Manchas que deja la pelota. Se cuelgan del anillo que pico, asi giran con el. */
export class Splats {
  private readonly splats: Splat[] = [];
  private cursor = 0;

  constructor() {
    const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const textures = Array.from({ length: VARIANTS }, (_, i) => splatTexture(97 + i * 31));
    for (let i = 0; i < POOL; i++) {
      const material = new THREE.MeshStandardMaterial({
        map: textures[i % VARIANTS],
        transparent: true,
        alphaTest: 0.02,
        depthWrite: false,
        roughness: 0.22,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.receiveShadow = true;
      mesh.renderOrder = 1;
      this.splats.push({ mesh, age: 1, size: 1 });
    }
  }

  /** `angle` y `radius` en el sistema de `parent` (el anillo). */
  add(parent: THREE.Object3D, angle: number, radius: number, size: number, color: number): void {
    const splat = this.splats[this.cursor];
    this.cursor = (this.cursor + 1) % POOL;
    splat.age = 0;
    splat.size = size;
    splat.mesh.material.color.setHex(color);
    // Cada mancha nueva un pelo mas arriba que la anterior: sin parpadeo entre ellas.
    splat.mesh.position.set(radius * Math.sin(angle), 0.004 + this.cursor * 0.0004, radius * Math.cos(angle));
    splat.mesh.rotation.y = this.cursor * 2.4;
    splat.mesh.scale.setScalar(size * 0.3);
    parent.add(splat.mesh);
  }

  clear(): void {
    for (const splat of this.splats) splat.mesh.removeFromParent();
  }

  update(dt: number): void {
    for (const splat of this.splats) {
      if (splat.age >= 1) continue;
      splat.age += dt;
      // Se abre de golpe y se pasa apenas.
      const t = Math.min(1, splat.age / 0.2);
      const grow = 1 - (1 - t) ** 3 + Math.sin(t * Math.PI) * 0.12;
      splat.mesh.scale.setScalar(splat.size * (0.3 + 0.7 * grow));
    }
  }
}
