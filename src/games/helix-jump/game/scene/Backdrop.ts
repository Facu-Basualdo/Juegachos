import * as THREE from "three";
import { expEase } from "../ease";
import type { Theme } from "./themes";

/**
 * Cielo de papel: degrade vertical con lunares grandes que se corren con la altura.
 * Es un triangulo que tapa la pantalla (siempre la llena, en cualquier proporcion).
 */
const FRAGMENT = `
  uniform vec3 uTop;
  uniform vec3 uBottom;
  uniform vec3 uDots;
  uniform float uScroll;
  uniform float uAspect;
  varying vec2 vUv;

  float dots(vec2 p, float size) {
    p.x += step(1.0, mod(p.y, 2.0)) * 0.5;
    vec2 cell = fract(p) - 0.5;
    return 1.0 - smoothstep(size - 0.012, size + 0.012, length(cell));
  }

  void main() {
    vec3 color = mix(uBottom, uTop, smoothstep(0.0, 1.0, vUv.y));
    vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y);
    // Dos capas de lunares a distinta velocidad.
    color = mix(color, uDots, 0.20 * dots(p * 3.2 + vec2(0.0, -uScroll * 0.5), 0.34));
    color = mix(color, uDots, 0.24 * dots(p * 7.0 + vec2(0.3, -uScroll * 0.9), 0.15));
    // Claro atras de la torre: separa la silueta del fondo.
    float halo = 1.0 - smoothstep(0.0, 0.75, length((p - vec2(0.0, 0.5)) * vec2(1.0, 0.7)));
    color = mix(color, vec3(1.0), halo * 0.35);
    gl_FragColor = vec4(color, 1.0);
  }
`;

const VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

/** Color tal cual se ve en pantalla (el shader escribe sin convertir). */
function screenColor(hex: number, target: THREE.Color): THREE.Color {
  return target.setHex(hex, THREE.LinearSRGBColorSpace);
}

export class Backdrop {
  readonly object: THREE.Mesh;
  /** Niebla del mismo papel: los pisos lejanos se van al color del cielo. */
  readonly fog = new THREE.Fog(0xffffff, 1, 10);

  private readonly uniforms = {
    uTop: { value: new THREE.Color() },
    uBottom: { value: new THREE.Color() },
    uDots: { value: new THREE.Color() },
    uScroll: { value: 0 },
    uAspect: { value: 1 },
  };
  private readonly top = new THREE.Color();
  private readonly bottom = new THREE.Color();
  private readonly dots = new THREE.Color();
  private readonly fogColor = new THREE.Color();
  private readonly tmp = new THREE.Color();

  constructor(theme: Theme) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    );
    this.object = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.object.frustumCulled = false;
    this.object.renderOrder = -10;
    this.setTheme(theme, true);
  }

  setTheme(theme: Theme, instant = false): void {
    screenColor(theme.skyTop, this.top);
    screenColor(theme.skyBottom, this.bottom);
    screenColor(theme.dots, this.dots);
    this.fogColor.setHex(theme.skyBottom).lerp(this.tmp.setHex(theme.skyTop), 0.35);
    if (instant) this.update(Infinity, 0, this.uniforms.uAspect.value);
  }

  update(dt: number, cameraY: number, aspect: number): void {
    const k = expEase(2.6, dt);
    this.uniforms.uTop.value.lerp(this.top, k);
    this.uniforms.uBottom.value.lerp(this.bottom, k);
    this.uniforms.uDots.value.lerp(this.dots, k);
    this.fog.color.lerp(this.fogColor, k);
    this.uniforms.uScroll.value = (-cameraY * 0.05) % 1000;
    this.uniforms.uAspect.value = aspect;
  }
}
