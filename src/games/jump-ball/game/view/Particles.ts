import * as THREE from "three";

const MAX = 220;
const GRAVITY = 15;

/** Polvo, pasto, chispas y nubes de la caida: un solo lote de puntos. */
export class Particles {
  readonly points: THREE.Points;
  /** Por particula: x, y, metros, vx, vy, vz, vida, vida total, caida. */
  private readonly s = new Float32Array(MAX * 9);
  private readonly pos: THREE.BufferAttribute;
  private readonly look: THREE.BufferAttribute;
  private readonly tint: THREE.BufferAttribute;
  private readonly color = new THREE.Color();
  private next = 0;

  constructor() {
    const geo = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3);
    this.look = new THREE.BufferAttribute(new Float32Array(MAX * 2), 2);
    this.tint = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3);
    geo.setAttribute("position", this.pos);
    geo.setAttribute("look", this.look);
    geo.setAttribute("tint", this.tint);
    this.points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uScale: { value: 500 } },
        vertexShader: /* glsl */ `
          attribute vec2 look;
          attribute vec3 tint;
          uniform float uScale;
          varying vec4 vC;
          void main() {
            vC = vec4(tint, look.y);
            vec4 c = viewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * c;
            gl_PointSize = look.x * uScale / -c.z;
          }`,
        fragmentShader: /* glsl */ `
          varying vec4 vC;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1.0, 0.55, d));
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 7;
  }

  /** Alto del lienzo en pixeles reales: el tamano de un punto depende de eso. */
  resize(pixelHeight: number, fov: number): void {
    (this.points.material as THREE.ShaderMaterial).uniforms.uScale.value =
      pixelHeight / (2 * Math.tan((fov * Math.PI) / 360));
  }

  burst(n: number, x: number, y: number, metres: number, o: { speed: number; up: number; size: number; life: number; hex: number; fall?: number; flat?: boolean }): void {
    this.color.set(o.hex);
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % MAX;
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.8;
      const v = o.speed * (o.flat ? 0.85 + Math.random() * 0.3 : 0.35 + Math.random() * 0.9);
      const life = o.life * (0.65 + Math.random() * 0.6);
      this.s.set([x, y, metres, Math.cos(a) * v, o.up * (0.5 + Math.random() * 0.8), Math.sin(a) * v, life, life, o.fall ?? 1], i * 9);
      const shade = 0.85 + Math.random() * 0.25;
      this.tint.setXYZ(i, this.color.r * shade, this.color.g * shade, this.color.b * shade);
      this.look.setX(i, o.size * (0.7 + Math.random() * 0.6));
    }
    this.tint.needsUpdate = true;
  }

  clear(): void {
    for (let i = 0; i < MAX; i++) this.s[i * 9 + 6] = 0;
  }

  update(dt: number, distance: number): void {
    for (let i = 0; i < MAX; i++) {
      const o = i * 9;
      const s = this.s;
      if (s[o + 6] <= 0) {
        this.look.setY(i, 0);
        this.pos.setXYZ(i, 0, -999, 0);
        continue;
      }
      s[o + 6] -= dt;
      const drag = Math.exp(-dt * 2.2);
      s[o + 3] *= drag;
      s[o + 5] *= drag;
      s[o + 4] -= GRAVITY * s[o + 8] * dt;
      s[o] += s[o + 3] * dt;
      s[o + 1] += s[o + 4] * dt;
      s[o + 2] += s[o + 5] * dt;
      this.pos.setXYZ(i, s[o], s[o + 1], distance - s[o + 2]);
      const k = Math.max(0, s[o + 6] / s[o + 7]);
      this.look.setY(i, Math.min(1, k * 1.8));
    }
    this.pos.needsUpdate = true;
    this.look.needsUpdate = true;
  }
}
