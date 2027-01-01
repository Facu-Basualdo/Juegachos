import * as THREE from "three";

const MAX = 220;

const VERTEX = /* glsl */ `
attribute vec4 aLook; // rgb, vida 0..1
attribute float aSize;
uniform float uPixels;
varying vec4 vLook;
void main() {
  vLook = aLook;
  vec4 view = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = aSize * aLook.a * uPixels / max(1.0, -view.z);
}
`;

const FRAGMENT = /* glsl */ `
varying vec4 vLook;
void main() {
  // Esquirla en rombo, no un punto redondo.
  vec2 p = abs(gl_PointCoord - 0.5);
  if (p.x + p.y > 0.5) discard;
  gl_FragColor = vec4(vLook.rgb, min(1.0, vLook.a * 2.0));
}
`;

/** Esquirlas: un unico `Points` con lugares fijos que se reciclan. */
export class Sparks {
  readonly points: THREE.Points;
  private readonly position = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3);
  private readonly look = new THREE.BufferAttribute(new Float32Array(MAX * 4), 4);
  private readonly size = new THREE.BufferAttribute(new Float32Array(MAX), 1);
  private readonly velocity = new Float32Array(MAX * 3);
  private readonly decay = new Float32Array(MAX);
  private readonly pixels = { value: 400 };
  private readonly color = new THREE.Color();
  private cursor = 0;

  constructor() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", this.position);
    geometry.setAttribute("aLook", this.look);
    geometry.setAttribute("aSize", this.size);
    this.points = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { uPixels: this.pixels },
        transparent: true,
        depthWrite: false,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  /** Pixeles que mide una unidad a una unidad de la camara. */
  setPixels(value: number): void {
    this.pixels.value = value;
  }

  burst(x: number, y: number, z: number, color: string, count: number, speed: number, size: number, life: number): void {
    this.color.set(color);
    for (let n = 0; n < count; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % MAX;
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + 0.7 * Math.random());
      this.position.setXYZ(i, x, y, z);
      this.look.setXYZW(i, this.color.r, this.color.g, this.color.b, 1);
      this.size.setX(i, size * (0.5 + Math.random()));
      this.velocity.set([Math.cos(a) * v, Math.sin(a) * v, (Math.random() - 0.35) * v], i * 3);
      this.decay[i] = 1 / (life * (0.6 + 0.6 * Math.random()));
    }
  }

  update(dt: number): void {
    const drag = Math.exp(-2.2 * dt);
    for (let i = 0; i < MAX; i++) {
      const life = this.look.getW(i);
      if (life <= 0) continue;
      this.look.setW(i, Math.max(0, life - this.decay[i] * dt));
      for (let k = 0; k < 3; k++) {
        const v = (this.velocity[i * 3 + k] *= drag);
        this.position.array[i * 3 + k] += v * dt;
      }
    }
    this.position.needsUpdate = true;
    this.look.needsUpdate = true;
    this.size.needsUpdate = true;
  }
}
