import * as THREE from "three";
import { CLOUD_SEA_Y } from "../constants";
import { Rng } from "../rng";
import { env, SKY_GLSL } from "./atmosphere";

/** Ruido de nubes que se repite sin costura: r = altura, g / b = pendiente. */
function cloudNoise(size = 256): THREE.DataTexture {
  const rng = new Rng(2024);
  const h = new Float32Array(size * size);
  let amp = 0.5;
  for (let cells = 5; cells <= 80; cells *= 2) {
    const grid = Float32Array.from({ length: cells * cells }, () => rng.next());
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = (x / size) * cells;
        const v = (y / size) * cells;
        const x0 = Math.floor(u), y0 = Math.floor(v);
        const fx = u - x0, fy = v - y0;
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        const g = (a: number, b: number): number => grid[((b + cells) % cells) * cells + ((a + cells) % cells)];
        const top = g(x0, y0) + (g(x0 + 1, y0) - g(x0, y0)) * sx;
        const bot = g(x0, y0 + 1) + (g(x0 + 1, y0 + 1) - g(x0, y0 + 1)) * sx;
        // Valor absoluto doblado: da copetes redondos en vez de manchas.
        h[y * size + x] += amp * (1 - Math.abs((top + (bot - top) * sy) * 2 - 1));
      }
    }
    amp *= 0.5;
  }
  const data = new Uint8Array(size * size * 4);
  const at = (x: number, y: number): number => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      data[i] = Math.min(255, at(x, y) * 255);
      data[i + 1] = Math.max(0, Math.min(255, 128 + (at(x + 2, y) - at(x - 2, y)) * 420));
      data[i + 2] = Math.max(0, Math.min(255, 128 + (at(x, y + 2) - at(x, y - 2)) * 420));
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Cupula del cielo (sol, luna, estrellas, cirros) y mar de nubes. */
export class Sky {
  readonly object = new THREE.Group();

  constructor() {
    const noise = { value: cloudNoise() };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(500, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms: { ...env, uNoise: noise },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${SKY_GLSL}
          uniform vec3 uMoonDir, uCloudLight;
          uniform float uTime, uSunAmt, uMoonAmt, uNight;
          uniform sampler2D uNoise;
          varying vec3 vDir;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
          void main() {
            vec3 d = normalize(vDir);
            vec3 c = skyColor(d);
            if (uNight > 0.02 && d.y > 0.0) {
              vec2 g = vec2(atan(d.x, -d.z) * 46.0, d.y * 52.0);
              vec2 id = floor(g);
              float r = hash(id);
              vec2 o = vec2(hash(id + 7.0), hash(id + 13.0)) * 0.7 + 0.15;
              float tw = 0.65 + 0.35 * sin(uTime * (1.0 + r * 3.0) + r * 60.0);
              float star = step(0.72, r) * smoothstep(0.11 * r, 0.0, length(fract(g) - o));
              c += vec3(0.85, 0.92, 1.0) * star * tw * uNight * uNight * smoothstep(0.03, 0.2, d.y);
            }
            float sun = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
            float disc = smoothstep(0.082, 0.078, sun) * uSunAmt;
            float low = clamp((uSunDir.y + 0.08 - d.y) / 0.16, 0.0, 1.0);
            c += uGlow * exp(-sun * 7.0) * 0.55 * uSunAmt;
            c = mix(c, mix(vec3(1.0, 0.93, 0.66), vec3(1.0, 0.62, 0.3), low * low), disc);
            vec3 m = d - uMoonDir;
            float moon = smoothstep(0.058, 0.055, length(m));
            float mark = texture2D(uNoise, m.xy * 2.2 + 0.3).r;
            c += vec3(0.35, 0.5, 0.95) * exp(-length(m) * 9.0) * uMoonAmt * 0.5;
            c = mix(c, mix(vec3(0.97, 0.97, 0.88), vec3(0.72, 0.77, 0.9), smoothstep(0.45, 0.75, mark)), moon * uMoonAmt);
            // Cirros finos, estirados hacia el horizonte.
            float e = max(d.y, 0.0);
            vec2 cu = vec2(atan(d.x, -d.z) * 0.55 + uTime * 0.0012, e * 3.4);
            float cir = texture2D(uNoise, cu).r * 0.6 + texture2D(uNoise, cu * vec2(2.3, 3.1) + 0.37).r * 0.4;
            float band = smoothstep(0.03, 0.1, e) * smoothstep(0.55, 0.16, e);
            c = mix(c, uCloudLight, smoothstep(0.6, 0.86, cir) * band * 0.62);
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    dome.renderOrder = -10;
    dome.frustumCulled = false;

    const seaGeo = new THREE.PlaneGeometry(1100, 620);
    seaGeo.rotateX(-Math.PI / 2);
    seaGeo.translate(0, CLOUD_SEA_Y, -260);
    const sea = new THREE.Mesh(
      seaGeo,
      new THREE.ShaderMaterial({
        depthWrite: false,
        uniforms: { ...env, uNoise: noise },
        vertexShader: /* glsl */ `
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${SKY_GLSL}
          uniform vec3 uCloudLight, uCloudShade;
          uniform float uTime, uScroll;
          uniform sampler2D uNoise;
          varying vec3 vPos;
          void main() {
            vec2 p = vec2(vPos.x, vPos.z - uScroll * 0.85);
            vec3 a = texture2D(uNoise, p * 0.0125 + uTime * vec2(0.0016, 0.0)).rgb;
            vec3 b = texture2D(uNoise, p * 0.034 + 0.31 - uTime * vec2(0.0022, 0.001)).rgb;
            float h = a.r * 0.68 + b.r * 0.32;
            vec2 slope = (a.gb - 0.5) * 1.5 + (b.gb - 0.5) * 0.8;
            // El sol esta adelante (-z): se encienden las caras que miran hacia alla.
            float lit = clamp(0.5 + slope.y * 1.15 - slope.x * 0.35, 0.0, 1.0);
            float k = smoothstep(0.15, 0.95, h * 0.62 + lit * 0.5);
            vec3 c = mix(uCloudShade, uCloudLight, k);
            c *= 0.8 + 0.3 * smoothstep(0.3, 0.8, h);
            vec3 toPoint = vPos - cameraPosition;
            vec3 v = normalize(toPoint);
            float towards = pow(max(dot(normalize(vec3(v.x, 0.0, v.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0), 8.0);
            c += uGlow * towards * k * 0.35;
            gl_FragColor = vec4(addFog(c, toPoint), 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    sea.renderOrder = -9;
    sea.frustumCulled = false;
    this.object.add(dome, sea);
  }
}
