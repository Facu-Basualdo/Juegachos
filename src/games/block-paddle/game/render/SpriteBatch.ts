import {
  DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type RawShaderMaterial,
} from "three";
import { quadGeometry } from "./quad";
import type { Uv } from "./atlas";

/** Junta los sprites del cuadro en un solo draw call. El orden de `add` es el de dibujo. */
export class SpriteBatch {
  readonly mesh: Mesh;
  private readonly geometry: InstancedBufferGeometry;
  private readonly attrs: InstancedBufferAttribute[];
  private readonly box: Float32Array;
  private readonly uv: Float32Array;
  private readonly color: Float32Array;
  private readonly mix: Float32Array;
  private readonly max: number;
  private n = 0;

  constructor(material: RawShaderMaterial, max: number) {
    this.max = max;
    this.box = new Float32Array(max * 4);
    this.uv = new Float32Array(max * 4);
    this.color = new Float32Array(max * 4);
    this.mix = new Float32Array(max * 2);
    this.geometry = quadGeometry();
    const list: [string, Float32Array, number][] = [["iBox", this.box, 4], ["iUv", this.uv, 4], ["iColor", this.color, 4], ["iMix", this.mix, 2]];
    this.attrs = list.map(([name, data, size]) => {
      const a = new InstancedBufferAttribute(data, size);
      a.setUsage(DynamicDrawUsage);
      this.geometry.setAttribute(name, a);
      return a;
    });
    this.mesh = new Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
  }

  begin(): void {
    this.n = 0;
  }

  /** `add` 0 = tapa lo de atras, 1 = suma luz. */
  add(uv: Uv, x: number, y: number, w: number, h: number, rot: number, r: number, g: number, b: number, a: number, add: number): void {
    if (this.n >= this.max || a <= 0) return;
    const i = this.n * 4;
    this.box[i] = x;
    this.box[i + 1] = y;
    this.box[i + 2] = w;
    this.box[i + 3] = h;
    this.uv[i] = uv[0];
    this.uv[i + 1] = uv[1];
    this.uv[i + 2] = uv[2];
    this.uv[i + 3] = uv[3];
    this.color[i] = r;
    this.color[i + 1] = g;
    this.color[i + 2] = b;
    this.color[i + 3] = a;
    this.mix[this.n * 2] = rot;
    this.mix[this.n * 2 + 1] = add;
    this.n++;
  }

  end(): void {
    this.geometry.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    for (const a of this.attrs) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
