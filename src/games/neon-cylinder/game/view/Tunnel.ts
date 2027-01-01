import * as THREE from "three";
import type { Gate } from "../course/types";
import type { Run } from "../course/Run";
import { damp } from "../mathUtils";
import type { Atmosphere } from "./Atmosphere";
import { COMMON, SKY } from "./glsl";

const AROUND = 96; // multiplo de 6, 8 y 12: las aristas de cada seccion caen en un vertice
const ALONG = 70;
const NEAR_Z = 16;
const FAR_Z = -210;

const VERTEX = /* glsl */ `
${COMMON}
varying vec3 vPos;
void main() {
  float th = position.x;
  float z = position.y;
  float s = uTravel - z;
  float r = wallRadius(th, s < uBoundary ? uSides[0] : uSides[1]) * position.z;
  vPos = vec3(r * sin(th), -r * cos(th), z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
${COMMON}
${SKY}
varying vec3 vPos;
uniform vec2 uSpill[3];
uniform int uSpillCount;
uniform float uSpillZ;
uniform float uSpillOn;
uniform vec3 uBall; // angulo, apoyo (0..1), luz

/** Trama de la pared. u: vuelta (0..1), s: distancia. Devuelve color y cuanto cielo deja ver. */
vec4 pattern(int i, float u, float s, float au, float as_) {
  float m = uMode[i];
  vec3 a = uWallA[i];
  vec3 b = uWallB[i];
  vec3 line = uLine[i];
  if (m < 0.5) {
    // Ocaso: listones y cielo.
    float x = s / 4.6;
    float slat = stripe(x, 0.24, as_ / 4.6);
    float edge = stripe(x, 0.255, as_ / 4.6) - stripe(x, 0.215, as_ / 4.6);
    float rail = stripe(u * 8.0 + 0.5, 0.05, au * 8.0);
    float rim = stripe(u * 8.0 + 0.5, 0.058, au * 8.0) - stripe(u * 8.0 + 0.5, 0.042, au * 8.0);
    vec3 col = mix(a, b, 0.25 + 0.6 * abs(fract(x + 0.5) - 0.5) * 2.0);
    col = mix(col, a, rail);
    col += line * (clamp(edge, 0.0, 1.0) * 0.75 + clamp(rim, 0.0, 1.0) * 0.5 * (1.0 - slat));
    return vec4(col, (1.0 - max(slat, rail)));
  }
  if (m < 1.5) {
    // Medianoche: estelas de autos en carriles.
    float lane = floor(u * 36.0);
    float h = hash(lane + 1.7);
    float dir = h > 0.5 ? 1.0 : -1.0;
    float x = s / (26.0 + 18.0 * h) + dir * uTime * (0.25 + 0.3 * h) + h * 17.0;
    float tail = fract(x * dir);
    float body = smoothstep(0.62, 1.0, tail) * smoothstep(1.0, 0.985, tail);
    float mid = 1.0 - smoothstep(0.02, 0.02 + au * 36.0 + 0.05, abs(fract(u * 36.0) - 0.5));
    vec3 lamp = dir > 0.0 ? line : uGlow[i] * 0.8;
    float seam = stripe(s / 9.0, 0.012, as_ / 9.0) + stripe(u * 36.0, 0.03, au * 36.0) * 0.5;
    float corner = stripe(u * 6.0 + 0.5, 0.03, au * 6.0);
    vec3 col = mix(a, b, 0.35 + 0.35 * cos(u * TAU * 6.0));
    col = mix(col, a * 0.5, min(1.0, seam));
    col += lamp * body * mid * 0.6;
    col += uGlow[i] * corner * 0.5;
    return vec4(col, 0.0);
  }
  if (m < 2.5) {
    // Damero: baldosas que laten.
    vec2 g = vec2(u * 16.0, s / 2.6);
    vec2 id = floor(g);
    float check = mod(id.x + id.y, 2.0);
    float blur = smoothstep(0.25, 0.9, max(au * 16.0, as_ / 2.6));
    check = mix(check, 0.5, blur);
    float h = hash2(vec2(mod(id.x, 16.0), id.y));
    float beat = pow(0.5 + 0.5 * sin(uTime * 3.0 + h * TAU), 4.0) * step(0.72, h) * (1.0 - blur);
    vec3 col = mix(a, b, check * 0.85);
    col = mix(col, line, beat * 0.6);
    vec2 f = abs(fract(g) - 0.5);
    col *= 1.0 - 0.45 * smoothstep(0.4, 0.5, max(f.x, f.y)) * (1.0 - blur);
    return vec4(col, 0.0);
  }
  if (m < 3.5) {
    // Eclipse: tramos de telescopio, cada uno se enciende hacia el encastre.
    float x = s / 8.0;
    float f = fract(x);
    vec3 col = mix(a, b, pow(f, 2.2) * 0.9);
    col *= 0.82 + 0.18 * cos(u * TAU * 40.0) * (1.0 - smoothstep(0.1, 0.4, au * 40.0));
    col += line * stripe(x, 0.022, as_ / 8.0) * 1.1;
    float bolt = stripe(u * 20.0, 0.09, au * 20.0) * stripe(x + 0.12, 0.035, as_ / 8.0);
    col = mix(col, uGlow[i], bolt * 0.7);
    return vec4(col, 0.0);
  }
  if (m < 4.5) {
    // Aurora: cortinas que ondulan a lo largo.
    float t = uTime * 0.35;
    float w1 = sin(u * TAU * 3.0 + s * 0.055 + sin(s * 0.09 + t) * 1.1);
    float w2 = sin(u * TAU * 5.0 - s * 0.08 + sin(s * 0.05 - t * 1.3) * 1.4);
    float threads = 0.72 + 0.28 * sin(u * TAU * 64.0 + w1 * 5.0) * (1.0 - smoothstep(0.1, 0.4, au * 64.0));
    float c1 = pow(0.5 + 0.5 * w1, 3.0) * threads;
    float c2 = pow(0.5 + 0.5 * w2, 4.0) * threads;
    vec3 col = mix(a, b, 0.5 + 0.5 * w1 * 0.6);
    col += uGlow[i] * c1 * 0.32 + line * c2 * 0.5;
    col += uGlow[i] * stripe(s / 12.0, 0.01, as_ / 12.0) * 0.45;
    return vec4(col, 0.25 * (1.0 - c1));
  }
  // Cenit: cheurones de ambar entre pilastras.
  float fold = abs(fract(u * 12.0) - 0.5) * 2.0;
  float x = s / 5.0 - fold * 0.55;
  float aa = as_ / 5.0 + au * 13.0;
  vec3 col = mix(a, b, fract(x));
  col = mix(col, line * 0.85, stripe(x, 0.07, aa));
  col = mix(col, line * 0.5, stripe(x - 0.22, 0.025, aa));
  col = mix(col, uGlow[i] * 0.75, stripe(u * 12.0, 0.035, au * 12.0));
  return vec4(col, 0.0);
}

float ring(float a, float b) { return abs(mod(a - b + PI, TAU) - PI); }

void main() {
  float th = atan(vPos.x, -vPos.y);
  float s = uTravel - vPos.z;
  float u = th / TAU + 0.5;
  // La costura de atan no puede entrar en la derivada: el pixel se mide en XY.
  float au = length(fwidth(vPos.xy)) / (6.0 * TAU);
  float as_ = fwidth(s);
  int zone = s < uBoundary ? 0 : 1;
  vec3 back = sky();

  vec4 wall = pattern(zone, u, s, au, as_);
  vec3 col = mix(wall.rgb, back * 0.9, wall.a);

  // La luz que deja pasar el proximo disco, y la sombra del resto.
  float dz = vPos.z - uSpillZ;
  if (dz > 0.0 && dz < 18.0) {
    float inside = 0.0;
    for (int k = 0; k < 3; k++) {
      if (k >= uSpillCount) break;
      inside = max(inside, smoothstep(uSpill[k].y + 0.025, uSpill[k].y - 0.025, ring(th, uSpill[k].x)));
    }
    float reach = (1.0 - dz / 18.0) * uSpillOn;
    col *= 1.0 - 0.5 * reach * (1.0 - inside);
    col += uGlow[zone] * inside * reach * (0.14 + 0.28 * reach * reach);
  }

  // La esfera ilumina la pared y le hace sombra justo abajo.
  vec2 near = vec2(ring(th, uBall.x) * 6.0, vPos.z);
  float q = dot(near, near);
  col += uGlow[zone] * exp(-q * 0.55) * 0.4 * uBall.y * uBall.z;
  col *= 1.0 - 0.6 * exp(-q * 9.0) * uBall.y * uBall.z;

  // Aro de luz en la frontera entre zonas.
  float front = abs(s - uBoundary);
  col += uGlow[1] * (exp(-front * 0.9) * 0.9 + smoothstep(0.5, 0.2, front) * 0.8);

  float d = uCameraZ - vPos.z;
  // Los bordes de la pantalla se apagan: el ojo va al centro.
  col *= mix(0.5, 1.0, smoothstep(2.5, 15.0, d));
  col = mix(col, back, haze(d));
  gl_FragColor = vec4(safe(col), 1.0);
}
`;

function createTube(): THREE.BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= ALONG; j++) {
    // Tramos mas cortos cerca de la camara.
    const k = j / ALONG;
    const z = NEAR_Z + (FAR_Z - NEAR_Z) * (0.45 * k + 0.55 * k * k);
    for (let i = 0; i <= AROUND; i++) {
      // x = angulo, y = z, z = escala del radio: el ultimo anillo cierra el fondo.
      positions.push((i / AROUND) * Math.PI * 2, z, j === ALONG ? 0 : 1);
      if (i < AROUND && j < ALONG) {
        const a = j * (AROUND + 1) + i;
        const b = a + AROUND + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return geometry;
}

/** El tubo: una sola malla quieta; el avance, la seccion y la trama salen de los uniforms. */
export class Tunnel {
  readonly mesh: THREE.Mesh;
  private readonly spill = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
  private readonly ball = new THREE.Vector3();
  private readonly own: Record<string, THREE.IUniform>;
  private spillGate = -1;

  constructor(atmosphere: Atmosphere) {
    this.own = {
      uSpill: { value: this.spill },
      uSpillCount: { value: 0 },
      uSpillZ: { value: -1e6 },
      uSpillOn: { value: 0 },
      uBall: { value: this.ball },
    };
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { ...atmosphere.uniforms, ...this.own },
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(createTube(), material);
    this.mesh.frustumCulled = false;
  }

  update(run: Run, ballVisible: boolean, dt: number): void {
    this.ball.set(run.angle, run.jump < 0 ? 1 : Math.abs(2 * run.jump - 1), ballVisible ? 1 : 0);
    const gate = nextGate(run);
    if (!gate) return;
    if (gate.index !== this.spillGate) {
      this.spillGate = gate.index;
      this.own.uSpillOn.value = 0;
    }
    this.own.uSpillOn.value = damp(this.own.uSpillOn.value as number, 1, 14, dt);
    this.own.uSpillZ.value = run.travel - gate.s;
    this.own.uSpillCount.value = gate.openings.length;
    const shift = gate.spin * (run.time - gate.time);
    gate.openings.forEach((o, i) => this.spill[i].set(o.center + shift, o.half));
  }
}

function nextGate(run: Run): Gate | undefined {
  for (const gate of run.course.gates) if (gate.s > run.travel) return gate;
  return undefined;
}
