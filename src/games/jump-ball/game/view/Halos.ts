import * as THREE from "three";

/** Resplandores redondos que miran a camara (gemas, particulas de luz). Aditivos. */
export class Halos {
  readonly mesh: THREE.InstancedMesh;
  private readonly tint: THREE.InstancedBufferAttribute;
  private readonly m = new THREE.Matrix4();
  private readonly max: number;
  private n = 0;

  constructor(max: number) {
    this.max = max;
    const geo = new THREE.PlaneGeometry(1, 1);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.tint.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("tint", this.tint);
    this.mesh = new THREE.InstancedMesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
          attribute vec4 tint;
          varying vec2 vUv;
          varying vec4 vTint;
          void main() {
            vUv = uv * 2.0 - 1.0;
            vTint = tint;
            vec4 c = viewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
            c.xy += position.xy * instanceMatrix[0][0];
            gl_Position = projectionMatrix * c;
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          varying vec4 vTint;
          void main() {
            float d = max(0.0, 1.0 - length(vUv));
            gl_FragColor = vec4(vTint.rgb * d * d * vTint.a, 1.0);
          }`,
      }),
      max,
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }

  begin(): void {
    this.n = 0;
  }

  put(x: number, y: number, z: number, size: number, r: number, g: number, b: number, a: number): void {
    if (this.n >= this.max) return;
    this.m.makeScale(size, size, size).setPosition(x, y, z);
    this.mesh.setMatrixAt(this.n, this.m);
    this.tint.setXYZW(this.n++, r, g, b, a);
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.tint.needsUpdate = true;
  }
}
