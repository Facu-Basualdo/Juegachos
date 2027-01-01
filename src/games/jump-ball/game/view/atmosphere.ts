import * as THREE from "three";
import { FOG_FAR, FOG_NEAR } from "../constants";

/** El cielo en un momento del dia. Colores en hex; el resto, cantidades. */
interface Mood {
  name: string;
  /** Metros a los que esta en su punto. */
  at: number;
  top: number;
  mid: number;
  low: number;
  glow: number;
  glowAmt: number;
  cloudLight: number;
  cloudShade: number;
  ambTop: number;
  ambBottom: number;
  light: number;
  lightAmt: number;
  sunY: number;
  sunAmt: number;
  moonAmt: number;
  night: number;
}

const DUSK: Mood = {
  name: "Atardecer", at: 0,
  top: 0x4a5fae, mid: 0xf08f78, low: 0xffcf86, glow: 0xffa348, glowAmt: 0.85,
  cloudLight: 0xffd2a6, cloudShade: 0xa8648c, ambTop: 0xffd9c4, ambBottom: 0x8a5788,
  light: 0xffc27a, lightAmt: 1.15, sunY: 0.055, sunAmt: 1, moonAmt: 0, night: 0,
};
const TWILIGHT: Mood = {
  name: "Crepúsculo", at: 480,
  top: 0x2b2f7c, mid: 0xa04d97, low: 0xff8a66, glow: 0xff5f4a, glowAmt: 0.7,
  cloudLight: 0xf08f92, cloudShade: 0x55407f, ambTop: 0xd9b4dc, ambBottom: 0x553f85,
  light: 0xff8f6e, lightAmt: 0.85, sunY: -0.005, sunAmt: 0.9, moonAmt: 0, night: 0.45,
};
const NIGHT: Mood = {
  name: "Noche", at: 1000,
  top: 0x080d2e, mid: 0x1b2c6e, low: 0x4a69b0, glow: 0x2c4a9a, glowAmt: 0.25,
  cloudLight: 0x7d9bdc, cloudShade: 0x1b2558, ambTop: 0x8fa6e6, ambBottom: 0x2c3470,
  light: 0xb9d0ff, lightAmt: 0.75, sunY: -0.16, sunAmt: 0, moonAmt: 1, night: 1,
};
const DAWN: Mood = {
  name: "Amanecer", at: 1650,
  top: 0x4463ad, mid: 0xd596c4, low: 0xffd6b8, glow: 0xff9d8a, glowAmt: 0.6,
  cloudLight: 0xffe2d4, cloudShade: 0x8c83bf, ambTop: 0xf2d8e6, ambBottom: 0x7a6fa8,
  light: 0xffd0ae, lightAmt: 1, sunY: 0.03, sunAmt: 0.9, moonAmt: 0, night: 0.15,
};
const MORNING: Mood = {
  name: "Mañana", at: 2250,
  top: 0x2f86cf, mid: 0x8fd3ea, low: 0xfff0cc, glow: 0xffe29a, glowAmt: 0.5,
  cloudLight: 0xfffaf0, cloudShade: 0x9ab7dc, ambTop: 0xe6f2ff, ambBottom: 0x7f93bf,
  light: 0xfff0cc, lightAmt: 1.15, sunY: 0.17, sunAmt: 1, moonAmt: 0, night: 0,
};
const MOODS = [DUSK, TWILIGHT, NIGHT, DAWN, MORNING];
/** Metros de un dia entero: despues vuelve a atardecer. */
const DAY = 2900;

const COLOR_KEYS = ["top", "mid", "low", "glow", "cloudLight", "cloudShade", "ambTop", "ambBottom", "light"] as const;
type ColorKey = (typeof COLOR_KEYS)[number];
const palettes = MOODS.map(
  (m) => Object.fromEntries(COLOR_KEYS.map((k) => [k, new THREE.Color(m[k])])) as Record<ColorKey, THREE.Color>,
);

/** Uniforms compartidos por TODOS los materiales: un solo cielo para toda la escena. */
export const env = {
  uTime: { value: 0 },
  uScroll: { value: 0 },
  uTop: { value: new THREE.Color() },
  uMid: { value: new THREE.Color() },
  uLow: { value: new THREE.Color() },
  uGlow: { value: new THREE.Color() },
  uCloudLight: { value: new THREE.Color() },
  uCloudShade: { value: new THREE.Color() },
  uAmbTop: { value: new THREE.Color() },
  uAmbBottom: { value: new THREE.Color() },
  uLight: { value: new THREE.Color() },
  uLightDir: { value: new THREE.Vector3(0.45, 0.62, -0.64).normalize() },
  uSunDir: { value: new THREE.Vector3(0.2, 0.1, -1).normalize() },
  uMoonDir: { value: new THREE.Vector3(-0.3, 0.2, -1).normalize() },
  uSunAmt: { value: 1 },
  uMoonAmt: { value: 0 },
  uNight: { value: 0 },
  uFog: { value: new THREE.Vector2(FOG_NEAR, FOG_FAR) },
};

/** Cielo y niebla: la niebla toma el color del cielo que tiene detras. */
export const SKY_GLSL = /* glsl */ `
uniform vec3 uTop, uMid, uLow, uGlow, uSunDir;
uniform vec2 uFog;
vec3 skyColor(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.17, h));
  c = mix(c, uTop, smoothstep(0.07, 0.5, h));
  float s = max(dot(d, uSunDir), 0.0);
  return c + uGlow * (pow(s, 5.0) * 0.22 + pow(s, 60.0) * 0.45);
}
vec3 addFog(vec3 c, vec3 toPoint) {
  float dist = length(toPoint);
  float f = 1.0 - exp(-pow(max(dist - uFog.x, 0.0) / uFog.y, 1.25) * 2.6);
  vec3 d = toPoint / dist;
  return mix(c, skyColor(normalize(vec3(d.x, 0.015 + max(d.y, 0.0), d.z))), clamp(f, 0.0, 1.0));
}
`;

const smooth = (x: number): number => x * x * (3 - 2 * x);

/** Lleva el cielo al momento del dia que corresponde a `metres`. */
export function setMood(metres: number): void {
  const m = metres % DAY;
  let i = MOODS.length - 1;
  while (MOODS[i].at > m) i--;
  const j = (i + 1) % MOODS.length;
  const end = j === 0 ? DAY : MOODS[j].at;
  const k = smooth((m - MOODS[i].at) / (end - MOODS[i].at));
  const a = MOODS[i];
  const b = MOODS[j];
  const pa = palettes[i];
  const pb = palettes[j];
  const num = (key: "glowAmt" | "lightAmt" | "sunY" | "sunAmt" | "moonAmt" | "night"): number =>
    a[key] + (b[key] - a[key]) * k;

  env.uTop.value.lerpColors(pa.top, pb.top, k);
  env.uMid.value.lerpColors(pa.mid, pb.mid, k);
  env.uLow.value.lerpColors(pa.low, pb.low, k);
  env.uGlow.value.lerpColors(pa.glow, pb.glow, k).multiplyScalar(num("glowAmt"));
  env.uCloudLight.value.lerpColors(pa.cloudLight, pb.cloudLight, k);
  env.uCloudShade.value.lerpColors(pa.cloudShade, pb.cloudShade, k);
  env.uAmbTop.value.lerpColors(pa.ambTop, pb.ambTop, k);
  env.uAmbBottom.value.lerpColors(pa.ambBottom, pb.ambBottom, k);
  env.uLight.value.lerpColors(pa.light, pb.light, k).multiplyScalar(num("lightAmt"));
  env.uSunDir.value.set(0.2, num("sunY"), -1).normalize();
  env.uSunAmt.value = num("sunAmt");
  env.uMoonAmt.value = num("moonAmt");
  env.uNight.value = num("night");
}

/** Nombre del momento que empieza en el tramo (from, to], para anunciarlo. */
export function moodStarting(from: number, to: number): string | null {
  for (const m of MOODS) {
    // Se anuncia cuando ya se nota, un poco antes de su punto justo.
    const at = m.at === 0 ? DAY - 150 : m.at - 120;
    const turns = Math.floor((to - at) / DAY);
    if (to % DAY >= at && from < at + turns * DAY) return m.name;
  }
  return null;
}
