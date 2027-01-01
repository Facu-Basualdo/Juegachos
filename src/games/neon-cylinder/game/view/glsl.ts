import { TUNNEL_RADIUS } from "../constants";

/**
 * GLSL compartido por la pared, los discos y los nucleos.
 *
 * La idea central: el cielo es una funcion de la PANTALLA (`sky`), no un objeto de la
 * escena. Lo que esta lejos se funde con el cielo de ese mismo pixel y los huecos de la
 * pared lo muestran directo, asi nada es transparente y no hay nada que ordenar.
 *
 * Los uniforms de zona vienen de a dos: [0] la zona actual y [1] la que se acerca. La
 * frontera es `uBoundary`, en distancia recorrida: el frente se ve venir por el tunel.
 */
export const COMMON = /* glsl */ `
uniform vec2 uCenter;
uniform float uUnit;
uniform float uTime;
uniform float uTravel;
uniform float uCameraZ;
uniform float uBoundary;
uniform float uSkyMix;
uniform vec3 uSkyLow[2];
uniform vec3 uSkyHigh[2];
uniform vec3 uGlow[2];
uniform vec3 uWallA[2];
uniform vec3 uWallB[2];
uniform vec3 uLine[2];
uniform vec3 uLip[2];
uniform vec3 uInk[2];
uniform float uMode[2];
uniform float uSides[2];

const float PI = 3.14159265;
const float TAU = 6.2831853;

float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

/** Linea centrada en los enteros de x, de medio ancho w; aa = cuanto mide un pixel en x. */
float stripe(float x, float w, float aa) {
  float d = 0.5 - abs(fract(x) - 0.5);
  float v = 1.0 - smoothstep(w - aa, w + aa, d);
  return mix(v, min(1.0, 2.0 * w), smoothstep(0.25, 0.7, aa));
}

/** Radio de la pared en el angulo th para un tubo de n lados (0 = redondo). */
float wallRadius(float th, float n) {
  if (n < 1.0) return ${TUNNEL_RADIUS.toFixed(1)};
  float a = TAU / n;
  return ${TUNNEL_RADIUS.toFixed(1)} / cos(mod(th + a * 0.5, a) - a * 0.5);
}

/**
 * Salida a prueba de NaN. Con MSAA los triangulos chicos evaluan el centro del pixel AFUERA
 * de si mismos y un varying extrapolado puede dar NaN: un solo pixel asi, desparramado por
 * el bloom, deja la pantalla entera en negro.
 */
vec3 safe(vec3 c) {
  return vec3(c.r >= 0.0 ? min(c.r, 3.0) : 0.0, c.g >= 0.0 ? min(c.g, 3.0) : 0.0, c.b >= 0.0 ? min(c.b, 3.0) : 0.0);
}

/** Cuanto se fundio con el cielo lo que esta a d unidades de la camara. */
float haze(float d) { return 1.0 - exp(-pow(max(d, 0.0) / 82.0, 2.0)); }
`;

/** Solo para fragmentos: el cielo lee la posicion del pixel. */
export const SKY = /* glsl */ `
float stars(vec2 p, float density) {
  vec2 g = p * 26.0;
  vec2 id = floor(g);
  float h = hash2(id);
  vec2 c = vec2(hash2(id + 3.1), hash2(id + 7.7)) * 0.7 + 0.15;
  float d = length(fract(g) - c);
  return step(1.0 - density, h) * smoothstep(0.1, 0.02, d) * (0.6 + 0.4 * sin(uTime * 2.0 + h * 90.0));
}

vec3 skyOf(int i, vec2 p) {
  float r = length(p);
  float m = uMode[i];
  vec3 col = mix(uSkyLow[i], uSkyHigh[i], smoothstep(-0.45, 0.75, p.y));
  vec3 glow = uGlow[i];
  if (m < 0.5) {
    // Ocaso: el sol a rayas.
    float sun = smoothstep(0.262, 0.255, r);
    vec3 face = mix(vec3(1.0, 0.06, 0.28), vec3(1.0, 0.72, 0.2), smoothstep(-0.2, 0.22, p.y));
    float cut = stripe(p.y * 17.0 + uTime * 0.12, clamp(0.28 - p.y * 1.5, 0.0, 0.42), 0.05);
    face = mix(face, uSkyLow[i] * 0.55, cut * step(p.y, 0.07) * 0.85);
    col = mix(col + glow * exp(-r * 3.4) * 0.5, face, sun);
  } else if (m < 1.5) {
    // Medianoche: luna llena y estrellas.
    col += stars(p, 0.3) * 0.7;
    col += glow * (0.55 * exp(-r * 5.0) + 0.12 * exp(-r * 1.6));
    float moon = smoothstep(0.176, 0.168, r);
    float crater = smoothstep(0.05, 0.03, length(p - vec2(-0.06, 0.05))) + smoothstep(0.035, 0.02, length(p - vec2(0.06, -0.05))) + smoothstep(0.025, 0.012, length(p - vec2(0.03, 0.09)));
    col = mix(col, mix(vec3(0.72, 0.84, 1.0), vec3(0.45, 0.6, 0.92), min(1.0, crater * 0.6)) * (0.82 + p.y), moon);
  } else if (m < 2.5) {
    // Damero: anillos que se abren desde el fondo.
    float ring = stripe(log(r + 0.02) * 1.5 - uTime * 0.35, 0.2, 0.06);
    col = mix(col, uLine[i], ring * 0.35 * smoothstep(1.3, 0.1, r));
    col += glow * exp(-r * 6.0) * 0.95;
  } else if (m < 3.5) {
    // Eclipse: disco negro con corona.
    float a = atan(p.y, p.x);
    float rays = 0.72 + 0.16 * sin(a * 7.0 + uTime * 0.2) + 0.12 * sin(a * 17.0 - uTime * 0.3);
    col += glow * exp(-max(0.0, r - 0.17) * 6.5 / rays) * 1.15;
    col = mix(col, vec3(1.0, 0.86, 0.7), smoothstep(0.012, 0.002, abs(r - 0.174)));
    col = mix(col, vec3(0.012, 0.002, 0.004), smoothstep(0.172, 0.166, r));
  } else if (m < 4.5) {
    // Aurora: cortinas sobre la noche.
    col += stars(p, 0.35) * 0.8;
    float fold = sin(p.x * 5.0 + sin(p.x * 11.0 + uTime * 0.4) * 0.7 + uTime * 0.15);
    float veil = exp(-pow((p.y - 0.12 - 0.16 * fold) * 3.4, 2.0)) * (0.75 + 0.25 * sin(p.x * 70.0 + fold * 6.0));
    col += mix(glow, uLine[i], smoothstep(-0.1, 0.45, p.y)) * veil * 0.5;
    col += glow * exp(-r * 6.5) * 0.9;
  } else {
    // Cenit: abanico de rayos.
    float a = atan(p.x, p.y) + uTime * 0.05;
    float ray = stripe(a * 16.0 / TAU, 0.25, 0.02 + 0.02 / (r * 4.0 + 0.05));
    col = mix(col, uLine[i], ray * 0.55 * smoothstep(1.5, 0.1, r));
    col += glow * exp(-r * 5.5) * 0.9;
    col = mix(col, vec3(1.0, 0.93, 0.74), smoothstep(0.15, 0.14, r));
  }
  return col;
}

vec3 sky() {
  vec2 p = (gl_FragCoord.xy - uCenter) / uUnit;
  if (uSkyMix <= 0.0) return skyOf(0, p);
  if (uSkyMix >= 1.0) return skyOf(1, p);
  return mix(skyOf(0, p), skyOf(1, p), uSkyMix);
}
`;
