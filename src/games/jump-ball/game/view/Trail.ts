import * as THREE from "three";

const N = 26;
/** Segundos entre muestras: el largo de la estela no depende de los fps. */
const EVERY = 0.014;

/** Cinta que deja la bola por el aire: crema, coral y se afina hasta desaparecer. */
export class Trail {
  readonly mesh: THREE.Mesh;
  /** x, y, metros de mundo de cada muestra; la mas nueva primero. */
  private readonly points = new Float32Array(N * 3);
  private readonly pos: THREE.BufferAttribute;
  private count = 0;
  private clock = 0;

  constructor() {
    const geo = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3);
    this.pos.setUsage(THREE.DynamicDrawUsage);
    const k = new Float32Array(N * 2 * 2);
    const index: number[] = [];
    for (let i = 0; i < N; i++) {
      k.set([i / (N - 1), -1, i / (N - 1), 1], i * 4);
      if (i < N - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    geo.setAttribute("position", this.pos);
    geo.setAttribute("k", new THREE.BufferAttribute(k, 2));
    geo.setIndex(index);
    this.mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
          attribute vec2 k;
          varying vec2 vK;
          void main() {
            vK = k;
            gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vK;
          void main() {
            vec3 c = mix(vec3(1.0, 0.88, 0.62), vec3(1.0, 0.3, 0.16), smoothstep(0.0, 0.6, vK.x));
            float a = (1.0 - vK.x) * (1.0 - vK.x) * (1.0 - vK.y * vK.y * 0.7) * smoothstep(0.06, 0.34, vK.x);
            gl_FragColor = vec4(c, a);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  clear(): void {
    this.count = 0;
    this.mesh.visible = false;
  }

  update(x: number, y: number, distance: number, dt: number): void {
    this.clock += dt;
    if (this.count === 0 || this.clock >= EVERY) {
      this.clock = this.clock > EVERY * 3 ? 0 : this.clock - EVERY * (this.count ? 1 : 0);
      this.points.copyWithin(3, 0, (N - 1) * 3);
      if (this.count < N) this.count++;
    }
    this.points[0] = x;
    this.points[1] = y;
    this.points[2] = distance;
    this.mesh.visible = this.count > 2;
    for (let i = 0; i < N; i++) {
      const o = Math.min(i, this.count - 1) * 3;
      const w = 0.3 * Math.pow(1 - i / (N - 1), 0.8);
      const z = distance - this.points[o + 2];
      this.pos.setXYZ(i * 2, this.points[o] - w, this.points[o + 1], z);
      this.pos.setXYZ(i * 2 + 1, this.points[o] + w, this.points[o + 1], z);
    }
    this.pos.needsUpdate = true;
  }
}
