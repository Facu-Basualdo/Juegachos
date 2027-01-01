import * as THREE from "three";
import { env, SKY_GLSL } from "./atmosphere";

/**
 * El material de todo lo solido (islas, hongos, paisaje, bola): color por vertice, luz
 * rasante de frente, ambiente cielo / nubes, borde encendido a contraluz y la niebla del
 * cielo. Sin mapas de sombras: la sombra que importa es la de aterrizaje y se dibuja
 * aparte (LandingMarker).
 *
 * Atributos por vertice (ver MeshBuilder):
 *  - `aux.x`: luz propia. 0..1 se prende de noche; lo que pase de 1 brilla siempre.
 *  - `aux.y`: cuanto lo mueve el viento.
 *  - `chunk`: hacia donde sale volando ese pedazo cuando la pieza se rompe.
 * Por instancia, `fx`: destello 0..1, segundos desde que se rompio (0 = entera), semilla.
 */
const VERTEX = /* glsl */ `
attribute vec2 aux;
attribute vec3 chunk;
#ifdef USE_INSTANCING
attribute vec3 fx;
#endif
uniform float uTime;
varying vec3 vCol;
varying vec3 vNor;
varying vec3 vPos;
varying vec2 vLit;
void main() {
  vec3 p = position;
  vec3 n = normal;
  float seed = 0.0;
  vLit = vec2(aux.x, 0.0);
  #ifdef USE_INSTANCING
  seed = fx.z;
  vLit.y = fx.x;
  #endif
  p.x += aux.y * sin(uTime * 1.9 + seed * 40.0 + p.z * 2.0 + p.y) * 0.07;
  #ifdef USE_INSTANCING
  float b = fx.y;
  if (b > 0.0) {
    p += vec3(chunk.x, 0.0, chunk.z) * b * 1.3;
    p.y += -b * b * (9.0 + chunk.y * 6.0);
  }
  p = (instanceMatrix * vec4(p, 1.0)).xyz;
  n = mat3(instanceMatrix) * n;
  #endif
  vec4 w = modelMatrix * vec4(p, 1.0);
  vPos = w.xyz;
  vNor = mat3(modelMatrix) * n;
  vCol = color;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAGMENT = /* glsl */ `
${SKY_GLSL}
uniform vec3 uAmbTop, uAmbBottom, uLight, uLightDir;
uniform float uNight, uGloss;
varying vec3 vCol;
varying vec3 vNor;
varying vec3 vPos;
varying vec2 vLit;
void main() {
  vec3 n = normalize(vNor);
  vec3 toPoint = vPos - cameraPosition;
  vec3 v = normalize(toPoint);
  float up = n.y * 0.5 + 0.5;
  vec3 light = mix(uAmbBottom, uAmbTop, up * up) * 0.82 + uLight * max(dot(n, uLightDir), 0.0);
  vec3 c = vCol * light;
  float rim = pow(1.0 - max(dot(n, -v), 0.0), 3.0);
  c += uLight * rim * (0.16 + 0.34 * up) * mix(0.5, 1.0, max(dot(v, uLightDir), 0.0));
  if (uGloss > 0.0) {
    vec3 h = normalize(uLightDir - v);
    c += uLight * pow(max(dot(n, h), 0.0), 40.0) * uGloss;
  }
  c += vCol * (min(vLit.x, 1.0) * uNight * 1.5 + max(vLit.x - 1.0, 0.0));
  c *= 1.0 + vLit.y * 0.55;
  gl_FragColor = vec4(addFog(c, toPoint), 1.0);
  #include <colorspace_fragment>
}
`;

export function createWorldMaterial(gloss = 0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    vertexColors: true,
    uniforms: { ...env, uGloss: { value: gloss } },
  });
}

const IDENTITY_Q = new THREE.Quaternion();
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();
const quat = new THREE.Quaternion();
const mat = new THREE.Matrix4();
const AXIS_Y = new THREE.Vector3(0, 1, 0);

/** InstancedMesh que se rellena de cero en cada cuadro: begin(), put()..., end(). */
export class Batch {
  readonly mesh: THREE.InstancedMesh;
  private readonly fx: THREE.InstancedBufferAttribute;
  private readonly max: number;
  private n = 0;

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, max: number) {
    this.max = max;
    this.fx = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.fx.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("fx", this.fx);
    this.mesh = new THREE.InstancedMesh(geometry, material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
  }

  begin(): void {
    this.n = 0;
  }

  put(x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw = 0, flash = 0, broken = 0, seed = 0): void {
    if (this.n >= this.max) return;
    pos.set(x, y, z);
    scl.set(sx, sy, sz);
    mat.compose(pos, yaw === 0 ? IDENTITY_Q : quat.setFromAxisAngle(AXIS_Y, yaw), scl);
    this.mesh.setMatrixAt(this.n, mat);
    this.fx.setXYZ(this.n, flash, broken, seed);
    this.n++;
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.fx.needsUpdate = true;
  }
}
