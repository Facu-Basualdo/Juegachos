import * as THREE from "three";
import { rayTriangles } from "./Body";
import { lightmapUv, type BuiltMap, type Patch, type Prop } from "./MapBuilder";
import { MATERIALS } from "./materials";
import { CollisionWorld } from "./Physics";
import { skyDome } from "./Sky";
import { texture } from "./textures";

/**
 * Un escenario listo para dibujar. Todo va sin luz en tiempo real: textura x tinte x luz
 * horneada, y nada cambia con el angulo, asi que el color que se ve es el que hay que
 * pintar (DESIGN.md). Las piezas se juntan por material: unas 35 mallas por mapa.
 */

/** La luz horneada llega comprimida a [0, 1]; esto la devuelve a su rango. */
const LIGHT_RANGE = 1.5;

export interface WorldHit {
  dist: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

export class World {
  readonly group = new THREE.Group();
  readonly map: BuiltMap;
  readonly collision: CollisionWorld;
  private readonly roof = new THREE.Group();
  private readonly sky = skyDome();
  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly lightmap: THREE.Texture | null;
  /** Triangulos del escenario, techos incluidos (para los tiros y los manchones). */
  private readonly tris: Float32Array;

  constructor(map: BuiltMap, lightmap: THREE.Texture | null, anisotropy: number) {
    this.map = map;
    this.lightmap = lightmap;
    this.collision = new CollisionWorld(map.solids);
    this.group.add(this.roof, this.sky);

    const byMat = new Map<string, Patch[]>();
    for (const p of map.patches) {
      const key = `${p.mat}|${p.roof ? 1 : 0}`;
      const list = byMat.get(key);
      if (list) list.push(p);
      else byMat.set(key, [p]);
    }
    const tris: number[] = [];
    for (const [key, patches] of byMat) {
      const [mat, roof] = key.split("|");
      const geometry = this.merge(patches, tris);
      const glow = MATERIALS[mat].glow !== undefined;
      const material = new THREE.MeshBasicMaterial({ map: texture(mat, anisotropy), vertexColors: true });
      if (lightmap && !glow) {
        material.lightMap = lightmap;
        // El material divide la luz por PI: se compensa aca.
        material.lightMapIntensity = Math.PI * LIGHT_RANGE;
      }
      const mesh = new THREE.Mesh(geometry, material);
      mesh.matrixAutoUpdate = false;
      (roof === "1" ? this.roof : this.group).add(mesh);
      this.materials.push(material);
      this.geometries.push(geometry);
    }
    this.tris = new Float32Array(tris);
  }

  private merge(patches: Patch[], tris: number[]): THREE.BufferGeometry {
    const pos: number[] = [];
    const uv: number[] = [];
    const uv1: number[] = [];
    const color: number[] = [];
    const index: number[] = [];
    const tint = new THREE.Color();
    for (const p of patches) {
      const base = pos.length / 3;
      const row = p.nu + 1;
      tint.set(p.tint);
      for (let j = 0; j <= p.nv; j++) {
        for (let i = 0; i <= p.nu; i++) {
          const k = j * row + i;
          pos.push(p.pos[k * 3], p.pos[k * 3 + 1], p.pos[k * 3 + 2]);
          uv.push(p.uv[k * 2], p.uv[k * 2 + 1]);
          uv1.push(...lightmapUv(p, i, j));
          // Sin luz horneada, un sombreado por orientacion para poder trabajar.
          const n = this.lightmap ? 1 : 0.72 + 0.2 * p.nor[k * 3 + 1] + 0.08 * p.nor[k * 3];
          color.push(tint.r * n, tint.g * n, tint.b * n);
        }
      }
      for (let j = 0; j < p.nv; j++) {
        for (let i = 0; i < p.nu; i++) {
          const a = base + j * row + i;
          for (const v of [a, a + 1, a + row, a + 1, a + row + 1, a + row]) {
            index.push(v);
            tris.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
          }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("uv1", new THREE.Float32BufferAttribute(uv1, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
    g.setIndex(index);
    g.computeBoundingSphere();
    return g;
  }

  /** En las vistas desde arriba los techos se sacan. */
  showRoof(on: boolean): void {
    this.roof.visible = on;
  }

  /** Rayo exacto contra lo que se ve (los tiros). Null si se fue por el cielo del patio. */
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, max = 60): WorldHit | null {
    const normal = new THREE.Vector3();
    const t = rayTriangles(this.tris, origin, dir, max, normal);
    if (t >= max) return null;
    return { dist: t, point: origin.clone().addScaledVector(dir, t), normal };
  }

  /** "al lado de la heladera", "arriba del ropero", "abajo de la cama". */
  placeName(x: number, y: number, z: number, height: number): string {
    let best: Prop | null = null;
    let score = Infinity;
    for (const p of this.map.props) {
      const dx = Math.max(p.minX - x, 0, x - p.maxX);
      const dz = Math.max(p.minZ - z, 0, z - p.maxZ);
      const d = Math.hypot(dx, dz);
      // Entre dos que lo rodean gana el mas chico: dice mejor donde esta.
      const s = d + Math.hypot(p.maxX - p.minX, p.maxZ - p.minZ) * 0.08;
      if (s < score) {
        score = s;
        best = p;
      }
    }
    if (!best || score > 1.8) {
      const room = this.map.rooms.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
      return room ? `en ${room.name}` : "por ahí";
    }
    const inside = x > best.minX && x < best.maxX && z > best.minZ && z < best.maxZ;
    if (inside && y > best.maxY - 0.35 && y > 0.25) return `arriba ${de(best.label)}`;
    if (inside && y + height < best.maxY && best.minY > 0.2) return `abajo ${de(best.label)}`;
    return `al lado ${de(best.label)}`;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.lightmap?.dispose();
    this.sky.geometry.dispose();
    (this.sky.material as THREE.MeshBasicMaterial).map?.dispose();
    (this.sky.material as THREE.MeshBasicMaterial).dispose();
  }
}

/** "de" + "el ropero" = "del ropero". */
function de(label: string): string {
  return label.startsWith("el ") ? `del ${label.slice(3)}` : `de ${label}`;
}
