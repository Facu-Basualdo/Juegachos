import * as THREE from "three";
import { CELL_COLOR, MAX_FIELDS } from "./constants";
import type { Field } from "./FieldTrack";

const CORE_RADIUS = 0.26;
const RING_RADIUS = 0.58;
/** Crece un poco con la distancia, para que se decida de lejos. */
const GROW_PER_UNIT = 0.006;

/**
 * Celdas de energia: nucleo redondo con dos aros que giran. Lo unico redondo y verde
 * del juego, y siempre adentro de un marco: no se confunde con el hielo.
 */
export class CellView {
  readonly group = new THREE.Group();

  private readonly cores: THREE.InstancedMesh;
  private readonly rings: THREE.InstancedMesh;
  private time = 0;
  private readonly pos = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly euler = new THREE.Euler();
  private readonly quat = new THREE.Quaternion();
  private readonly matrix = new THREE.Matrix4();

  constructor() {
    const core = new THREE.MeshBasicMaterial({ color: new THREE.Color(CELL_COLOR).lerp(new THREE.Color(0xffffff), 0.5) });
    const ring = new THREE.MeshBasicMaterial({ color: new THREE.Color(CELL_COLOR).multiplyScalar(1.3) });
    this.cores = new THREE.InstancedMesh(new THREE.SphereGeometry(CORE_RADIUS, 14, 10), core, MAX_FIELDS);
    this.rings = new THREE.InstancedMesh(new THREE.TorusGeometry(RING_RADIUS, 0.055, 6, 28), ring, MAX_FIELDS * 2);
    for (const m of [this.cores, this.rings]) {
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(m);
    }
  }

  update(dt: number, fields: readonly Field[]): void {
    this.time += dt;
    let n = 0;
    for (const f of fields) {
      if (!f.active || !f.hasCell || f.passed) continue;
      this.pos.set(f.cellX, f.cellY, f.z);
      this.scale.setScalar(1 + Math.max(0, -f.z) * GROW_PER_UNIT);
      this.matrix.compose(this.pos, this.quat.identity(), this.scale);
      this.cores.setMatrixAt(n, this.matrix);
      for (let r = 0; r < 2; r++) {
        this.euler.set(0.5 - r, this.time * 2.6 + r * 1.57, r * 1.2);
        this.matrix.compose(this.pos, this.quat.setFromEuler(this.euler), this.scale);
        this.rings.setMatrixAt(n * 2 + r, this.matrix);
      }
      n++;
    }
    this.cores.count = n;
    this.rings.count = n * 2;
    this.cores.instanceMatrix.needsUpdate = true;
    this.rings.instanceMatrix.needsUpdate = true;
  }
}
