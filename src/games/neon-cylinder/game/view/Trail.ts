import * as THREE from "three";
import { BALL_RADIUS } from "../constants";
import type { Run } from "../course/Run";

const SAMPLES = 44;
/** Distancia recorrida entre dos muestras: la cinta mide lo mismo a cualquier fps. */
const STEP = 0.24;

const VERTEX = /* glsl */ `
attribute vec2 aAge; // edad 0..1, lado -1..1
varying vec2 vAge;
void main() {
  vAge = aAge;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uGlow;
varying vec2 vAge;
void main() {
  float side = abs(vAge.y);
  // Con MSAA la edad puede pasarse de 1, y pow de un negativo es NaN (ver safe en glsl.ts).
  float fresh = clamp(1.0 - vAge.x, 0.0, 1.0);
  float core = smoothstep(0.55, 0.1, side) * fresh;
  float a = smoothstep(1.0, 0.4, side) * pow(fresh, 1.3) * 0.75;
  gl_FragColor = vec4(mix(uGlow, vec3(1.0, 0.97, 0.9), core * 0.8), a);
}
`;

/** La cinta: guarda por donde paso la esfera. Un giro deja una espiral; un salto, una cuerda. */
export class Trail {
  readonly mesh: THREE.Mesh;
  private readonly glow = new THREE.Color();
  private readonly x = new Float32Array(SAMPLES);
  private readonly y = new Float32Array(SAMPLES);
  private readonly tx = new Float32Array(SAMPLES);
  private readonly ty = new Float32Array(SAMPLES);
  private readonly s = new Float64Array(SAMPLES);
  private readonly position = new THREE.BufferAttribute(new Float32Array(SAMPLES * 6), 3);
  private count = 0;

  constructor() {
    const geometry = new THREE.BufferGeometry();
    const age = new Float32Array(SAMPLES * 4);
    const index: number[] = [];
    for (let i = 0; i < SAMPLES; i++) {
      age.set([i / (SAMPLES - 1), -1, i / (SAMPLES - 1), 1], i * 4);
      if (i < SAMPLES - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    this.position.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", this.position);
    geometry.setAttribute("aAge", new THREE.BufferAttribute(age, 2));
    geometry.setIndex(index);
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { uGlow: { value: this.glow } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }

  setColor(glow: string): void {
    this.glow.set(glow);
  }

  reset(): void {
    this.count = 0;
  }

  update(run: Run): void {
    // La muestra 0 es siempre la esfera; se empuja una nueva cada STEP de avance.
    if (this.count === 0 || run.travel - this.s[1] >= STEP) this.push();
    this.write(0, run);
    for (let i = 0; i < SAMPLES; i++) {
      const k = Math.min(i, this.count - 1);
      const z = run.travel - this.s[k];
      const w = BALL_RADIUS * 0.85 * (1 - (i / SAMPLES) * 0.7);
      this.position.setXYZ(i * 2, this.x[k] - this.tx[k] * w, this.y[k] - this.ty[k] * w, z);
      this.position.setXYZ(i * 2 + 1, this.x[k] + this.tx[k] * w, this.y[k] + this.ty[k] * w, z);
    }
    this.position.needsUpdate = true;
  }

  private push(): void {
    for (const list of [this.x, this.y, this.tx, this.ty]) list.copyWithin(1, 0, SAMPLES - 1);
    this.s.copyWithin(1, 0, SAMPLES - 1);
    this.count = Math.min(SAMPLES, this.count + 1);
  }

  private write(i: number, run: Run): void {
    const r = run.radial;
    this.x[i] = r * Math.sin(run.angle);
    this.y[i] = -r * Math.cos(run.angle);
    // Al saltar el angulo da media vuelta: sin esto la cinta se retuerce en el despegue.
    const flip = this.count > 1 && Math.cos(run.angle) * this.tx[i + 1] + Math.sin(run.angle) * this.ty[i + 1] < 0 ? -1 : 1;
    this.tx[i] = Math.cos(run.angle) * flip;
    this.ty[i] = Math.sin(run.angle) * flip;
    this.s[i] = run.travel;
  }
}
