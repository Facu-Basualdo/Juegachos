import * as THREE from "three";
import { BARRIER_COLOR, LANE_COLOR, MAX_FIELDS } from "./constants";
import type { Field } from "./FieldTrack";
import type { Layout } from "./layout";

/** Barras por campo: 4 del marco; el proximo suma 8 de las esquinas. */
const MAX_BARS = MAX_FIELDS * 4 + 8;
/** Grosor de la linea: crece con la distancia para no perderse a lo lejos. */
const THICK_MIN = 0.07;
const THICK_PER_UNIT = 0.0034;
const THICK_MAX = 0.42;
/** El rayado de la pared aparece de a poco en los ultimos metros. */
const BARRIER_FADE_FROM = 75;
const BARRIER_OPACITY = 0.3;
/** Metros de mundo por repeticion del rayado. */
const HATCH_SIZE = 1.5;

/** Rayado en diagonal: la señal de "por aca no" que se entiende sin el color. */
function makeHatchTexture(): THREE.CanvasTexture {
  const s = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = s;
  const ctx = canvas.getContext("2d")!;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 9;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * s - 8, s + 8);
    ctx.lineTo(i * s + s + 8, -8);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Los carriles libres: un marco ambar por campo, mas brillante, grueso y con
 * esquinas el PROXIMO, y la pared de ese campo rayada alrededor del hueco. Todo el
 * marco va sobre una barra oscura para que se lea tambien encima de los anillos
 * blancos de Saturno.
 */
export class LaneView {
  readonly group = new THREE.Group();

  private readonly bars: THREE.InstancedMesh;
  private readonly backs: THREE.InstancedMesh;
  private readonly barrier: THREE.Mesh;
  private readonly barrierMat: THREE.MeshBasicMaterial;
  private readonly barrierPos: THREE.BufferAttribute;
  private readonly barrierUv: THREE.BufferAttribute;
  private barrierSerial = -1;
  private count = 0;

  private readonly matrix = new THREE.Matrix4();
  private readonly nextColor = new THREE.Color(LANE_COLOR).multiplyScalar(1.35);
  private readonly farColor = new THREE.Color(LANE_COLOR).multiplyScalar(0.78);
  private readonly hitColor = new THREE.Color(BARRIER_COLOR).multiplyScalar(1.15);

  constructor() {
    const box = new THREE.PlaneGeometry(1, 1);
    this.backs = new THREE.InstancedMesh(
      box,
      new THREE.MeshBasicMaterial({ color: 0x04060e, transparent: true, opacity: 0.6, depthWrite: false }),
      MAX_BARS,
    );
    this.bars = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), MAX_BARS);
    this.bars.setColorAt(0, this.nextColor); // crea el atributo de color por instancia
    for (const m of [this.backs, this.bars]) {
      m.frustumCulled = false;
      m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    this.backs.renderOrder = 2;
    this.bars.renderOrder = 3;

    // Pared: cuatro rectangulos alrededor del hueco.
    const geom = new THREE.BufferGeometry();
    this.barrierPos = new THREE.BufferAttribute(new Float32Array(16 * 3), 3);
    this.barrierUv = new THREE.BufferAttribute(new Float32Array(16 * 2), 2);
    geom.setAttribute("position", this.barrierPos);
    geom.setAttribute("uv", this.barrierUv);
    const index: number[] = [];
    for (let q = 0; q < 4; q++) index.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
    geom.setIndex(index);
    this.barrierMat = new THREE.MeshBasicMaterial({
      map: makeHatchTexture(),
      color: BARRIER_COLOR,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.barrier = new THREE.Mesh(geom, this.barrierMat);
    this.barrier.frustumCulled = false;
    this.barrier.renderOrder = 1;
    this.group.add(this.barrier, this.backs, this.bars);
  }

  /** `crashed`: el proximo es el que mato, se pinta de rojo y con la pared entera. */
  update(fields: readonly Field[], next: Field | null, layout: Layout, crashed: boolean): void {
    this.count = 0;
    for (const f of fields) {
      if (!f.active || f.passed) continue;
      const isNext = f === next;
      const color = isNext ? (crashed ? this.hitColor : this.nextColor) : this.farColor;
      let t = Math.min(THICK_MAX, Math.max(THICK_MIN, (layout.cameraZ - f.z) * THICK_PER_UNIT));
      if (isNext) t *= 1.35;
      const w = f.halfW;
      const h = f.halfH;
      // La linea va por AFUERA del hueco: el borde de adentro es el limite real.
      const o = t / 2;
      this.bar(f.x, f.y + h + o, f.z, w * 2 + t * 2, t, color);
      this.bar(f.x, f.y - h - o, f.z, w * 2 + t * 2, t, color);
      this.bar(f.x + w + o, f.y, f.z, t, h * 2, color);
      this.bar(f.x - w - o, f.y, f.z, t, h * 2, color);
      if (isNext) this.corners(f, t, color);
    }
    for (const m of [this.bars, this.backs]) {
      m.count = this.count;
      m.instanceMatrix.needsUpdate = true;
    }
    this.bars.instanceColor!.needsUpdate = true;
    this.updateBarrier(next, layout, crashed);
  }

  private corners(f: Field, t: number, color: THREE.Color): void {
    const len = Math.min(f.halfW, f.halfH) * 0.55;
    const gap = t * 3.2;
    const x = f.halfW + gap;
    const y = f.halfH + gap;
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sy = -1; sy <= 1; sy += 2) {
        this.bar(f.x + sx * (x - len / 2), f.y + sy * y, f.z, len, t, color);
        this.bar(f.x + sx * x, f.y + sy * (y - len / 2), f.z, t, len, color);
      }
    }
  }

  private bar(x: number, y: number, z: number, w: number, h: number, color: THREE.Color): void {
    if (this.count >= MAX_BARS) return;
    const pad = Math.min(w, h) * 1.3;
    this.matrix.makeScale(w, h, 1).setPosition(x, y, z);
    this.bars.setMatrixAt(this.count, this.matrix);
    this.bars.setColorAt(this.count, color);
    this.matrix.makeScale(w + pad, h + pad, 1).setPosition(x, y, z - 0.02);
    this.backs.setMatrixAt(this.count, this.matrix);
    this.count++;
  }

  private updateBarrier(next: Field | null, layout: Layout, crashed: boolean): void {
    this.barrier.visible = next !== null;
    if (!next) return;
    if (this.barrierSerial !== next.serial) {
      this.barrierSerial = next.serial;
      const { halfW: W, halfH: H } = layout;
      const l = next.x - next.halfW;
      const r = next.x + next.halfW;
      const b = next.y - next.halfH;
      const t = next.y + next.halfH;
      this.quad(0, -W, t, W, H);
      this.quad(1, -W, -H, W, b);
      this.quad(2, -W, b, l, t);
      this.quad(3, r, b, W, t);
      this.barrierPos.needsUpdate = true;
      this.barrierUv.needsUpdate = true;
    }
    this.barrier.position.z = next.z;
    const near = Math.min(1, Math.max(0, 1 + next.z / BARRIER_FADE_FROM));
    this.barrierMat.opacity = crashed ? 0.55 : near * near * BARRIER_OPACITY;
  }

  private quad(q: number, x0: number, y0: number, x1: number, y1: number): void {
    const i = q * 4;
    this.corner(i, x0, y0);
    this.corner(i + 1, x1, y0);
    this.corner(i + 2, x1, y1);
    this.corner(i + 3, x0, y1);
  }

  private corner(i: number, x: number, y: number): void {
    this.barrierPos.setXYZ(i, x, y, 0);
    this.barrierUv.setXY(i, x / HATCH_SIZE, y / HATCH_SIZE);
  }
}
