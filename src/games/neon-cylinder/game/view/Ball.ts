import * as THREE from "three";
import { BALL_RADIUS } from "../constants";
import type { Run } from "../course/Run";
import { damp } from "../mathUtils";

const VERTEX = /* glsl */ `
varying vec3 vObject;
varying vec3 vWorldNormal;
void main() {
  vObject = normalize(position);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform vec3 uGlow;
uniform vec3 uInk;
varying vec3 vObject;
varying vec3 vWorldNormal;
void main() {
  // Bola de ruta: marfil con una banda oscura y dos tapas; al rodar cuenta la velocidad.
  float band = smoothstep(0.3, 0.26, abs(vObject.x));
  float line = smoothstep(0.08, 0.05, abs(vObject.x));
  float notch = smoothstep(0.5, 0.56, abs(fract(atan(vObject.y, vObject.z) * 0.9549) - 0.5) + 0.25);
  vec3 col = vec3(1.0, 0.95, 0.86);
  col = mix(col, uInk, band);
  col = mix(col, uGlow, line * notch);
  float top = clamp(dot(vWorldNormal, normalize(vec3(-0.35, 0.75, 0.55))), 0.0, 1.0);
  float facing = clamp(vWorldNormal.z, 0.0, 1.0);
  col *= 0.5 + 0.62 * top;
  col += uGlow * pow(1.0 - facing, 2.0) * 0.55;
  col += vec3(1.0) * pow(top, 24.0) * 0.5;
  gl_FragColor = vec4(col, 1.0);
}
`;

const HALO_FRAGMENT = /* glsl */ `
uniform vec3 uGlow;
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.35, r);
  gl_FragColor = vec4(uGlow, a * a * 0.5);
}
`;

/** La esfera: rueda segun la velocidad, se recuesta al girar y se estira al saltar. */
export class Ball {
  readonly object = new THREE.Group();
  private readonly roller: THREE.Mesh;
  private readonly tilt = new THREE.Group();
  private readonly glow = new THREE.Color();
  private readonly ink = new THREE.Color();
  private lean = 0;

  constructor() {
    const uniforms = { uGlow: { value: this.glow }, uInk: { value: this.ink } };
    this.roller = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS, 32, 24),
      new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms }),
    );
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(BALL_RADIUS * 4.6, BALL_RADIUS * 4.6),
      new THREE.ShaderMaterial({
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: HALO_FRAGMENT,
        uniforms,
        transparent: true,
        depthWrite: false,
      }),
    );
    halo.position.z = -0.3;
    halo.renderOrder = 2;
    this.roller.renderOrder = 4;
    this.tilt.add(this.roller);
    this.object.add(halo, this.tilt);
  }

  setColors(glow: string, ink: string): void {
    this.glow.set(glow);
    this.ink.set(ink);
  }

  update(run: Run, steer: number, dt: number): void {
    const r = run.radial;
    this.object.position.set(r * Math.sin(run.angle), -r * Math.cos(run.angle), 0);
    this.object.rotation.z = run.angle;
    this.lean = damp(this.lean, steer, 16, dt);
    this.tilt.rotation.z = -this.lean * 0.5;
    this.tilt.rotation.y = -this.lean * 0.45;
    this.roller.rotation.x -= (run.speed / BALL_RADIUS) * 0.35 * dt;
    // En el salto se estira a lo largo de la cuerda que cruza.
    const stretch = run.jump < 0 ? 0 : Math.sin(Math.PI * run.jump);
    this.tilt.scale.set(1 - stretch * 0.28, 1 + stretch * 0.9, 1 - stretch * 0.28);
  }
}
