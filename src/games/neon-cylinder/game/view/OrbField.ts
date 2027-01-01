import * as THREE from "three";
import { VIEW_AHEAD } from "../constants";
import type { Run } from "../course/Run";
import type { Atmosphere } from "./Atmosphere";
import { COMMON, SKY } from "./glsl";

const MAX_ORBS = 24;
const ORB_RADIUS = 4.8;

const VERTEX = /* glsl */ `
${COMMON}
uniform float uGrow;
varying vec3 vNormal2;
flat varying float vDepth;
void main() {
  vec4 world = instanceMatrix * vec4(position * uGrow, 1.0);
  vNormal2 = normalize(mat3(instanceMatrix) * normal);
  vDepth = uCameraZ - instanceMatrix[3].z;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT = /* glsl */ `
${COMMON}
${SKY}
uniform float uOutline;
varying vec3 vNormal2;
flat varying float vDepth;
void main() {
  float light = clamp(dot(vNormal2, normalize(vec3(-0.4, 0.7, 0.75))) * 0.6 + 0.5, 0.0, 1.0);
  vec3 lime = mix(vec3(0.22, 0.5, 0.0), vec3(0.86, 1.0, 0.24), light);
  vec3 col = mix(lime, vec3(0.01, 0.02, 0.01), uOutline);
  gl_FragColor = vec4(safe(mix(col, sky(), haze(vDepth) * 0.75)), 1.0);
}
`;

/** Los nucleos: rombos lima que giran, con contorno oscuro para leerse sobre cualquier zona. */
export class OrbField {
  readonly group = new THREE.Group();
  private readonly body: THREE.InstancedMesh;
  private readonly outline: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();

  constructor(atmosphere: Atmosphere) {
    const geometry = new THREE.OctahedronGeometry(0.72);
    geometry.scale(0.85, 1.25, 0.85);
    const make = (outline: boolean): THREE.InstancedMesh => {
      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { ...atmosphere.uniforms, uGrow: { value: outline ? 1.28 : 1 }, uOutline: { value: outline ? 1 : 0 } },
        side: outline ? THREE.BackSide : THREE.FrontSide,
      });
      const mesh = new THREE.InstancedMesh(geometry, material, MAX_ORBS);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(mesh);
      return mesh;
    };
    this.outline = make(true);
    this.body = make(false);
  }

  update(run: Run, time: number): void {
    let n = 0;
    for (const orb of run.course.orbs) {
      const z = run.travel - orb.s;
      if (orb.taken || z < -VIEW_AHEAD || z > 4 || n >= MAX_ORBS) continue;
      this.dummy.position.set(ORB_RADIUS * Math.sin(orb.angle), -ORB_RADIUS * Math.cos(orb.angle), z);
      this.dummy.rotation.set(0, 0, orb.angle);
      this.dummy.rotateY(time * 3.2 + orb.s);
      this.dummy.scale.setScalar(z > 0 ? Math.max(0.01, 1 - z / 4) : 1);
      this.dummy.updateMatrix();
      this.body.setMatrixAt(n, this.dummy.matrix);
      this.outline.setMatrixAt(n, this.dummy.matrix);
      n++;
    }
    this.body.count = n;
    this.outline.count = n;
    this.body.instanceMatrix.needsUpdate = true;
    this.outline.instanceMatrix.needsUpdate = true;
  }
}
