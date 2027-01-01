import * as THREE from "three";
import {
  BALL_DISTANCE,
  CELL,
  FLOORS_AHEAD,
  FLOOR_SPACING,
  PILLAR_RADIUS,
} from "../constants";
import { dangerCenter, distanceToGap, ringOffset, type FloorSpec } from "../sim/floor";
import { floorTop } from "../sim/Simulation";
import type { TowerGenerator } from "../sim/TowerGenerator";
import { ArcLibrary } from "./geometry";
import { Splats } from "./Splats";
import { THEMES, themeOf } from "./themes";

const PILLAR_HEIGHT = 48;
/** Altura de una vuelta de las rayas del pilar: la malla se corre de a multiplos. */
const STRIPE_PERIOD = 4;
const RETRACT_TIME = 0.3;
/** Con este ancho el anillo entero queda escondido adentro del pilar. */
const RETRACTED_SCALE = 0.34;

interface FloorView {
  spec: FloorSpec;
  ring: THREE.Group;
  dangers: THREE.Mesh[];
  /** Segundos desde que la pelota lo paso (-1 = todavia no). */
  retract: number;
}

/** Dibuja la torre: pilar sin fin, pisos que aparecen abajo y se guardan al pasarlos. */
export class TowerView {
  readonly object = new THREE.Group();
  private readonly arcs = new ArcLibrary();
  private readonly splats = new Splats();
  private readonly pillar: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly views = new Map<number, FloorView>();
  private readonly floorMaterials = new Map<number, THREE.MeshStandardMaterial>();
  private readonly dangerMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.38,
  });
  private highest = 0;

  constructor() {
    for (const theme of THEMES) {
      for (const color of theme.floors) {
        this.floorMaterials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.27 }));
      }
    }
    const pillarGeometry = new THREE.CylinderGeometry(PILLAR_RADIUS, PILLAR_RADIUS, PILLAR_HEIGHT, 48, 1, true);
    this.pillar = new THREE.Mesh(
      pillarGeometry,
      new THREE.MeshStandardMaterial({ map: stripeTexture(), roughness: 0.34 }),
    );
    this.pillar.receiveShadow = true;
    this.object.add(this.pillar);
  }

  clear(): void {
    this.splats.clear();
    for (const view of this.views.values()) this.object.remove(view.ring);
    this.views.clear();
    this.highest = 0;
  }

  ringColor(index: number): number {
    return themeOf(index).floors[index % 2];
  }

  /** La pelota paso por el hueco: el piso se guarda adentro del pilar. */
  retract(index: number): void {
    const view = this.views.get(index);
    if (view) view.retract = 0;
  }

  /** El piso se rompio: desaparece en el acto (los pedazos los pone `Debris`). */
  remove(index: number): void {
    const view = this.views.get(index);
    if (!view) return;
    this.object.remove(view.ring);
    this.views.delete(index);
  }

  addSplat(index: number, ringAngle: number, size: number, color: number): void {
    const view = this.views.get(index);
    if (!view) return;
    // Cerca de un hueco la mancha se achica: no puede quedar pintura en el aire.
    const room = distanceToGap(view.spec, ringAngle) * BALL_DISTANCE;
    const fit = Math.max(0.34, Math.min(size, room * 2 + 0.3));
    this.splats.add(view.ring, ringAngle, BALL_DISTANCE, fit, color);
  }

  /** `next`: proximo piso que va a tocar la pelota. */
  update(dt: number, tower: TowerGenerator, next: number, rotation: number, time: number): void {
    this.object.rotation.y = rotation;
    for (let i = Math.max(this.highest, next); i <= next + FLOORS_AHEAD; i++) {
      if (!this.views.has(i)) this.build(tower.get(i));
      this.highest = i + 1;
    }

    for (const view of this.views.values()) {
      view.ring.rotation.y = ringOffset(view.spec, time);
      const { dangers } = view.spec;
      for (let i = 0; i < dangers.length; i++) {
        if (dangers[i].amp !== 0) view.dangers[i].rotation.y = dangerCenter(dangers[i], time);
      }
      if (view.retract >= 0) {
        view.retract += dt;
        const t = Math.min(1, view.retract / RETRACT_TIME);
        const s = 1 - (1 - RETRACTED_SCALE) * t * t;
        view.ring.scale.set(s, 1, s);
        if (t >= 1) this.remove(view.spec.index);
      }
    }
    this.splats.update(dt);

    const around = floorTop(next) - FLOOR_SPACING;
    this.pillar.position.y = Math.round(around / STRIPE_PERIOD) * STRIPE_PERIOD;
  }

  setPillarColor(color: THREE.Color): void {
    this.pillar.material.color.copy(color);
  }

  private build(spec: FloorSpec): void {
    const ring = new THREE.Group();
    ring.position.y = floorTop(spec.index);
    const material = this.floorMaterials.get(this.ringColor(spec.index))!;

    // Los macizos son lo que queda entre hueco y hueco.
    const gaps = [...spec.gaps].sort((a, b) => a.center - b.center);
    gaps.forEach((gap, i) => {
      const from = gap.center + gap.half;
      const to = gaps[(i + 1) % gaps.length];
      let end = to.center - to.half;
      while (end <= from) end += Math.PI * 2;
      const mesh = new THREE.Mesh(this.arcs.ring((end - from) / 2), material);
      mesh.rotation.y = (from + end) / 2;
      mesh.castShadow = mesh.receiveShadow = true;
      ring.add(mesh);
    });

    const dangers = spec.dangers.map((danger) => {
      const mesh = new THREE.Mesh(this.arcs.danger(danger.half), this.dangerMaterial);
      mesh.rotation.y = danger.center;
      mesh.castShadow = mesh.receiveShadow = true;
      ring.add(mesh);
      return mesh;
    });

    this.object.add(ring);
    this.views.set(spec.index, { spec, ring, dangers, retract: -1 });
  }
}

/** Angulos (sistema del anillo) de los pedazos macizos en que se parte un piso. */
export function solidCells(spec: FloorSpec, cellsPerShard: number): number[] {
  const angles: number[] = [];
  for (let a = -Math.PI; a < Math.PI - 1e-6; a += CELL * cellsPerShard) {
    const mid = a + (CELL * cellsPerShard) / 2;
    if (distanceToGap(spec, mid) > 0) angles.push(mid);
  }
  return angles;
}

/** Rayas de caramelo, muy suaves: sirven para leer cuanto gira la torre. */
function stripeTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#e6dfea";
  ctx.lineWidth = size * 0.19;
  // Una raya en diagonal que empalma con sus copias por los cuatro lados.
  for (let k = -1; k <= 2; k++) {
    for (const shift of [0, 0.5]) {
      const x = (k + shift) * size;
      ctx.beginPath();
      ctx.moveTo(x - size * 1.5, -size * 0.5);
      ctx.lineTo(x + size * 0.5, size * 1.5);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, PILLAR_HEIGHT / STRIPE_PERIOD);
  texture.anisotropy = 8;
  return texture;
}
