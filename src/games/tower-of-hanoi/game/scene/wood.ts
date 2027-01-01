import * as THREE from "three";

/**
 * Madera maciza procedural: los anillos y la fibra se calculan en el espacio del objeto,
 * así la veta atraviesa la pieza y coincide entre la cara, el canto y el agujero. El eje
 * del tronco corre a lo largo de X.
 */
export interface WoodOptions {
  light: string;
  dark: string;
  /** Color de la laca transparente, y cuánto tiñe (0 = madera cruda). */
  lacquer?: string;
  coat?: number;
  scale?: number;
  rings?: number;
  seed?: number;
  roughness?: number;
  /** Tablones del banco: ancho de cada uno (0 = pieza entera). */
  planks?: number;
  /** Paños de luz de la ventana sobre la superficie (solo el banco). */
  sunlit?: boolean;
}

const NOISE = /* glsl */ `
varying vec3 vWood;
uniform vec3 uLight, uDark, uLacquer;
uniform float uCoat, uScale, uRings, uSeed, uPlanks, uSun;
float wHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float wNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(wHash(i), wHash(i + vec3(1, 0, 0)), f.x), mix(wHash(i + vec3(0, 1, 0)), wHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(wHash(i + vec3(0, 0, 1)), wHash(i + vec3(1, 0, 1)), f.x), mix(wHash(i + vec3(0, 1, 1)), wHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
`;

const GRAIN = /* glsl */ `
{
  float board = uPlanks > 0.0 ? floor(vWood.z / uPlanks) : 0.0;
  vec3 q = vWood * uScale + vec3(uSeed * 7.3 + board * 11.7, uSeed * 1.9 + board * 3.1, uSeed * 2.7);
  float warp = wNoise(q * vec3(0.45, 1.1, 1.1)) + 0.5 * wNoise(q * vec3(1.1, 2.6, 2.6));
  float r = length(vec2(vWood.y * uScale + 1.3, mod(vWood.z, uPlanks > 0.0 ? uPlanks : 1e4) * uScale + 0.35)) + warp * 0.34;
  float ring = fract(r * uRings);
  ring = smoothstep(0.0, 0.72, ring) * (1.0 - smoothstep(0.84, 1.0, ring));
  // La fibra es más fina que un píxel cuando la pieza está lejos: ahí se apaga.
  float fine = clamp(1.3 - fwidth(q.y + q.z) * 26.0, 0.0, 1.0);
  float fibre = mix(0.5, wNoise(q * vec3(1.5, 30.0, 30.0)), fine);
  float pore = smoothstep(0.7, 0.95, wNoise(q * vec3(2.6, 52.0, 52.0))) * fine;
  vec3 wood = mix(uLight, uDark, ring * 0.8) * (0.8 + 0.4 * fibre) * (1.0 - 0.4 * pore);
  float tone = dot(wood, vec3(0.333)) / max(0.001, dot(uLight, vec3(0.333)));
  wood = mix(wood, uLacquer * (0.38 + 0.78 * tone), uCoat);
  if (uPlanks > 0.0) {
    float z = mod(vWood.z, uPlanks);
    float seam = smoothstep(0.0, 0.05, z) * smoothstep(0.0, 0.05, uPlanks - z);
    wood *= mix(0.22, 1.0, seam) * (0.86 + 0.28 * wHash(vec3(board, 3.0, 1.0)));
  }
  if (uSun > 0.0) {
    vec2 w = vec2(vWood.x + vWood.z * 0.55 + 1.2, vWood.z - 0.6);
    vec2 pane = vec2(3.3, 3.6);
    vec2 cell = abs(mod(w, pane) - pane * 0.5);
    float bars = smoothstep(0.0, 0.42, pane.x * 0.5 - 0.1 - cell.x) * smoothstep(0.0, 0.42, pane.y * 0.5 - 0.1 - cell.y);
    float area = smoothstep(7.4, 6.2, abs(w.x)) * smoothstep(8.0, 6.6, abs(w.y));
    wood *= mix(0.5, 1.24, bars * area);
  }
  diffuseColor.rgb = wood;
}
`;

export function woodMaterial(o: WoodOptions): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ roughness: o.roughness ?? 0.55, metalness: 0 });
  const uniforms = {
    uLight: { value: new THREE.Color(o.light) },
    uDark: { value: new THREE.Color(o.dark) },
    uLacquer: { value: new THREE.Color(o.lacquer ?? "#ffffff") },
    uCoat: { value: o.coat ?? 0 },
    uScale: { value: o.scale ?? 1 },
    uRings: { value: o.rings ?? 3 },
    uSeed: { value: o.seed ?? 0 },
    uPlanks: { value: o.planks ?? 0 },
    uSun: { value: o.sunlit ? 1 : 0 },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWood;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWood = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${GRAIN}`);
  };
  // Mismo programa para todas las maderas: lo que cambia son los uniforms.
  mat.customProgramCacheKey = () => "hanoi-wood";
  return mat;
}
