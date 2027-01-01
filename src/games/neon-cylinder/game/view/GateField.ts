import * as THREE from "three";
import { HUB_RADIUS, VIEW_AHEAD, VIEW_BEHIND } from "../constants";
import type { Run } from "../course/Run";
import { normalizeAngle, TWO_PI } from "../mathUtils";
import type { Atmosphere } from "./Atmosphere";
import { COMMON, SKY } from "./glsl";

const MAX_SECTORS = 96;
const ARC_STEPS = 40;
const THICKNESS = 0.9;
/** Mas ancho que cualquier pared: lo que sobra queda del otro lado y no se ve. */
const OUTER_RADIUS = 7.3;

const VERTEX = /* glsl */ `
${COMMON}
attribute float aFace;
attribute vec4 aSector; // arranque, tamano, z, distancia
attribute vec2 aKind;   // giro, disco fatal
varying vec3 vPos;
varying float vFace;
flat varying float vStart;
flat varying float vSize;
flat varying vec2 vKind;
flat varying float vS;
void main() {
  float th = aSector.x + position.x * aSector.y;
  float r = mix(${HUB_RADIUS.toFixed(2)}, ${OUTER_RADIUS.toFixed(2)}, position.y);
  vPos = vec3(r * sin(th), -r * cos(th), aSector.z - position.z * ${THICKNESS.toFixed(2)});
  vFace = aFace;
  vStart = aSector.x;
  vSize = aSector.y;
  vKind = aKind;
  vS = aSector.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
${COMMON}
${SKY}
varying vec3 vPos;
varying float vFace;
flat varying float vStart;
flat varying float vSize;
flat varying vec2 vKind;
flat varying float vS;
void main() {
  int zone = vS < uBoundary ? 0 : 1;
  vec3 ink = uInk[zone];
  vec3 lip = uLip[zone];
  vec3 glow = uGlow[zone];
  float r = length(vPos.xy);
  float px = length(fwidth(vPos.xy)) * 0.7;
  float depth = uCameraZ - vPos.z;
  vec3 col;
  float shine = 0.0;
  if (vFace < 0.5) {
    float th = atan(vPos.x, -vPos.y);
    // Arco desde el arranque del gajo; el medio radian evita el salto justo en el borde.
    float arc = mod(th - vStart + 0.5, TAU) - 0.5;
    float end = min(arc, vSize - arc) * r;
    float hub = r - ${HUB_RADIUS.toFixed(2)};
    float wall = wallRadius(th, uSides[zone]) - r;
    // Cuerpo de tinta: surcos de vinilo y un brillo que le llega del fondo por el ojo.
    float groove = stripe(r * 2.6, 0.12, px * 2.6);
    col = ink + glow * (0.008 + 0.03 * exp(-hub * 1.3)) - ink * groove * 0.5 + glow * groove * 0.012;
    if (abs(vKind.x) > 0.01) {
      // Palas talladas en diagonal: este disco gira.
      float blade = stripe((arc * 9.0) / PI - sign(vKind.x) * hub * 0.42, 0.2, px * 0.7);
      col = mix(col, glow * 0.3, blade * smoothstep(0.25, 0.5, end) * smoothstep(0.2, 0.45, hub) * smoothstep(0.1, 0.3, wall));
    }
    float gapLip = 1.0 - smoothstep(max(0.2, px * 2.0) - px, max(0.2, px * 2.0) + px, end);
    float hubLip = 1.0 - smoothstep(max(0.09, px) - px, max(0.09, px) + px, hub);
    float seat = 1.0 - smoothstep(0.0, 0.5, wall);
    col += glow * seat * 0.08;
    col += glow * exp(-end * 2.2) * 0.1;
    col = mix(col, lip, max(gapLip, hubLip * 0.7));
    shine = gapLip;
  } else if (vFace < 1.5) {
    // Espesor visto por el ojo.
    col = mix(ink, glow, 0.3);
  } else {
    // Canto de la abertura: le pega la luz que pasa.
    col = mix(ink, glow, 0.62);
  }
  col = mix(col, vec3(1.0, 0.2, 0.16) * (0.75 + 0.25 * sin(uTime * 18.0)), vKind.y * (0.22 + 0.78 * shine));
  col = mix(col, sky(), haze(depth * 0.58));
  // Apenas pasa a la esfera el cuerpo se va; el filo dura un poco mas.
  float gone = mix(smoothstep(0.3, 2.2, vPos.z), smoothstep(0.6, 3.6, vPos.z), shine);
  float alpha = 1.0 - gone * (1.0 - vKind.y);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(safe(col), alpha >= 0.0 ? alpha : 0.0);
}
`;

/** Un gajo macizo de tamano 1: x = avance del arco, y = del ojo a la pared, z = espesor. */
function createSector(): THREE.InstancedBufferGeometry {
  const position: number[] = [];
  const face: number[] = [];
  const index: number[] = [];
  const quad = (corners: number[][], kind: number): void => {
    const base = face.length;
    for (const c of corners) {
      position.push(...c);
      face.push(kind);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let i = 0; i < ARC_STEPS; i++) {
    const a = i / ARC_STEPS;
    const b = (i + 1) / ARC_STEPS;
    quad([[a, 0, 1], [b, 0, 1], [b, 0, 0], [a, 0, 0]], 1);
    quad([[a, 0, 0], [b, 0, 0], [b, 1, 0], [a, 1, 0]], 0);
  }
  for (const e of [0, 1]) quad([[e, 0, 0], [e, 1, 0], [e, 1, 1], [e, 0, 1]], 2);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aFace", new THREE.Float32BufferAttribute(face, 1));
  geometry.setIndex(index);
  return geometry;
}

/**
 * Todos los discos en un solo dibujo: cada gajo macizo es una instancia y el shader curva
 * la malla al tamano que le toca. No se crea ni se libera geometria durante la partida.
 */
export class GateField {
  readonly mesh: THREE.Mesh;
  /** Disco contra el que se choco: queda encendido. */
  fatal = -1;
  private readonly geometry = createSector();
  private readonly sector = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SECTORS * 4), 4);
  private readonly kind = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SECTORS * 2), 2);

  constructor(atmosphere: Atmosphere) {
    this.sector.setUsage(THREE.DynamicDrawUsage);
    this.kind.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute("aSector", this.sector);
    this.geometry.setAttribute("aKind", this.kind);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: atmosphere.uniforms,
      side: THREE.DoubleSide,
      transparent: true,
    });
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  update(run: Run): void {
    let n = 0;
    const gates = run.course.gates;
    // De atras para adelante: el que se esta yendo (transparente) se dibuja ultimo.
    for (let g = gates.length - 1; g >= 0; g--) {
      const gate = gates[g];
      const z = run.travel - gate.s;
      if (z < -VIEW_AHEAD || z > VIEW_BEHIND) continue;
      const shift = gate.spin * (run.time - gate.time);
      const open = gate.openings;
      for (let i = 0; i < open.length && n < MAX_SECTORS; i++) {
        const start = open[i].center + open[i].half;
        // El gajo llega hasta la abertura siguiente en el sentido del giro.
        let size = TWO_PI - open[i].half * 2;
        for (let j = 0; j < open.length; j++) {
          if (j !== i) size = Math.min(size, normalizeAngle(open[j].center - open[j].half - start));
        }
        this.sector.setXYZW(n, start + shift, size, z, gate.s);
        this.kind.setXY(n, gate.spin, gate.index === this.fatal ? 1 : 0);
        n++;
      }
    }
    this.geometry.instanceCount = n;
    this.sector.needsUpdate = true;
    this.kind.needsUpdate = true;
  }
}
