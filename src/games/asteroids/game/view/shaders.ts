/** Shaders del tubo. Ver `BeamRenderer.ts` para el orden de las pasadas. */

/**
 * Un trazo del haz = un quad instanciado. El perfil es gaussiano (nucleo angosto mas
 * un faldon), asi que no hace falta antialias ni shadowBlur.
 */
export const LINE_VS = `#version 300 es
layout(location=0) in vec2 aCorner;   // x: 0..1 a lo largo, y: -1..1 de costado
layout(location=1) in vec4 aEnds;     // x0 y0 x1 y1 en unidades del campo
layout(location=2) in vec4 aColor;    // rgb ya multiplicado por intensidad, w = ancho (negativo: sin nudos)
uniform vec2 uField;
uniform float uPx;                    // unidades del campo por pixel del buffer
out vec2 vPos;
flat out float vLen;
flat out float vWidth;
flat out vec3 vColor;
flat out float vDwell;
void main() {
  vec2 a = aEnds.xy;
  vec2 b = aEnds.zw;
  vec2 d = b - a;
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(1.0, 0.0);
  vec2 nor = vec2(-dir.y, dir.x);
  float width = max(abs(aColor.w), uPx * 0.85);
  vDwell = aColor.w < 0.0 ? 0.0 : 0.75;
  float pad = width * 3.2;
  float along = mix(-pad, len + pad, aCorner.x);
  float across = aCorner.y * pad;
  vec2 p = a + dir * along + nor * across;
  vPos = vec2(along, across);
  vLen = len;
  vWidth = width;
  vColor = aColor.rgb;
  gl_Position = vec4(p.x / uField.x * 2.0 - 1.0, 1.0 - p.y / uField.y * 2.0, 0.0, 1.0);
}`;

export const LINE_FS = `#version 300 es
precision mediump float;
in highp vec2 vPos;
flat in highp float vLen;
flat in highp float vWidth;
flat in vec3 vColor;
flat in float vDwell;
out vec4 o;
void main() {
  highp float past = max(max(-vPos.x, vPos.x - vLen), 0.0);
  highp float d = length(vec2(past, vPos.y)) / vWidth;
  float beam = exp(-d * d * 1.6) + 0.10 * exp(-d * d * 0.28);
  // El haz frena en las puntas: ahi quema mas. En un tramo corto no llega a acelerar.
  highp float e = min(abs(vPos.x), abs(vLen - vPos.x)) / (vWidth * 2.2);
  float dwell = 1.0 + vDwell * exp(-e * e);
  float speed = 0.72 + 0.5 * exp(-vLen / (vWidth * 26.0));
  o = vec4(vColor * beam * dwell * speed, 1.0);
}`;

export const QUAD_VS = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Persistencia: se queda con lo mas brillante entre lo que habia (apagandose) y lo nuevo. */
export const DECAY_FS = `#version 300 es
precision mediump float;
in highp vec2 vUv;
uniform sampler2D uPrev;
uniform sampler2D uNew;
uniform vec3 uKeep;
uniform float uCut;
out vec4 o;
void main() {
  vec3 prev = max(texture(uPrev, vUv).rgb * uKeep - uCut, 0.0);
  o = vec4(max(prev, texture(uNew, vUv).rgb), 1.0);
}`;

/** Achicar promediando (4 lecturas de 2x2): sin esto el halo de la letra sale a rayas. */
export const DOWN_FS = `#version 300 es
precision mediump float;
in highp vec2 vUv;
uniform sampler2D uTex;
uniform highp vec2 uStep;
out vec4 o;
void main() {
  vec3 c = texture(uTex, vUv + uStep).rgb + texture(uTex, vUv - uStep).rgb;
  c += texture(uTex, vUv + vec2(uStep.x, -uStep.y)).rgb + texture(uTex, vUv + vec2(-uStep.x, uStep.y)).rgb;
  o = vec4(c * 0.25, 1.0);
}`;

/** Gaussiano separable de 9 muestras (5 lecturas con filtro lineal). */
export const BLUR_FS = `#version 300 es
precision mediump float;
in highp vec2 vUv;
uniform sampler2D uTex;
uniform highp vec2 uStep;
out vec4 o;
void main() {
  vec3 c = texture(uTex, vUv).rgb * 0.227027;
  highp vec2 a = uStep * 1.384615;
  highp vec2 b = uStep * 3.230769;
  c += (texture(uTex, vUv + a).rgb + texture(uTex, vUv - a).rgb) * 0.316216;
  c += (texture(uTex, vUv + b).rgb + texture(uTex, vUv - b).rgb) * 0.070270;
  o = vec4(c, 1.0);
}`;

/** Nebulosa repetible: se hornea una sola vez. R = bruma, G = curvas de nivel, B = otra bruma. */
export const NEBULA_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform float uSeed;
out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21) + uSeed); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p, float period) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 m = vec2(period);
  float a = hash(mod(i, m)), b = hash(mod(i + vec2(1, 0), m));
  float c = hash(mod(i + vec2(0, 1), m)), d = hash(mod(i + vec2(1, 1), m));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 uv, float base) {
  float v = 0.0, a = 0.5, p = base;
  for (int i = 0; i < 5; i++) { v += a * noise(uv * p, p); p *= 2.0; a *= 0.5; }
  return v;
}
void main() {
  float warp = fbm(vUv + 0.31, 3.0);
  float n = fbm(vUv + vec2(warp, 1.0 - warp) * 0.22, 3.0);
  float haze = smoothstep(0.42, 0.78, n);
  float other = smoothstep(0.45, 0.8, fbm(vUv + 0.57, 2.0));
  float smoothN = noise(vUv * 3.0 + 0.0, 3.0) * 0.62 + noise(vUv * 6.0, 6.0) * 0.28 + noise(vUv * 12.0, 12.0) * 0.1;
  float lv = smoothN * 15.0;
  float line = abs(fract(lv) - 0.5) / max(fwidth(lv), 1e-4);
  float iso = (1.0 - smoothstep(0.3, 1.5, line)) * smoothstep(0.35, 0.62, smoothN);
  o = vec4(haze, iso, other, 1.0);
}`;

/** Lo que se ve: trazo + estela + halo + fondo, atras de un vidrio apenas curvo. */
export const SCREEN_FS = `#version 300 es
precision mediump float;
in highp vec2 vUv;
uniform sampler2D uBeam;
uniform sampler2D uTrail;
uniform sampler2D uGlowA;
uniform sampler2D uGlowB;
uniform sampler2D uNebula;
uniform highp vec2 uDrift;    // corrimiento del fondo por el movimiento de la nave
uniform highp vec2 uAspect;   // campo / lado mas corto
uniform highp vec2 uShake;
uniform vec3 uFlash;
uniform float uCurve;
uniform float uPower;         // 0 apagado, 1 prendido
uniform highp vec2 uRes;
out vec4 o;
float hash(highp vec2 p) { highp vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  highp vec2 c = vUv - 0.5;
  highp vec2 uv = 0.5 + c * (1.0 + uCurve * c.yx * c.yx);
  uv.y = 0.5 + (uv.y - 0.5) / max(uPower, 0.004);
  highp vec2 e = abs(uv - 0.5);
  highp vec2 px = e * uRes;
  // Esquinas redondeadas del tubo, medidas en pixeles.
  highp float rad = min(uRes.x, uRes.y) * 0.045;
  highp vec2 k = max(px - (uRes * 0.5 - rad), 0.0);
  float tube = 1.0 - smoothstep(rad - 2.0, rad + 1.0, length(k));
  uv += uShake;

  vec3 beam = texture(uBeam, uv).rgb;
  vec3 trail = texture(uTrail, uv).rgb;
  vec3 glowA = texture(uGlowA, uv).rgb;
  vec3 glowB = texture(uGlowB, uv).rgb;
  vec3 light = beam + max(trail - beam, 0.0) * 0.34 + glowA * 0.62 + glowB * 0.85;

  highp vec2 nuv = (uv - 0.5) * uAspect;
  vec3 far = texture(uNebula, nuv * 0.42 + uDrift * 0.35).rgb;
  vec3 near = texture(uNebula, nuv * 0.62 + vec2(0.37, 0.61) + uDrift * 0.6).rgb;
  vec3 back = vec3(0.006, 0.013, 0.017);
  back += vec3(0.010, 0.050, 0.052) * far.r + vec3(0.030, 0.020, 0.058) * far.b;
  back += vec3(0.018, 0.062, 0.052) * near.g * (0.25 + far.r);

  float vig = 1.0 - smoothstep(0.35, 0.95, length(c) * 1.25);
  vec3 col = (light + back * (0.35 + 0.65 * vig)) * (0.72 + 0.28 * vig);
  col += uFlash * (0.5 + 0.5 * vig);

  // El nucleo satura hacia el blanco, como el fosforo de verdad.
  float hot = max(max(col.r, max(col.g, col.b)) - 0.85, 0.0);
  col += hot * 0.34;
  col = 1.0 - exp(-col * 1.35);

  // Reflejo del vidrio: una banda ancha y apenas visible arriba.
  highp vec2 g = vec2(c.x * 0.9 + 0.1, c.y - 0.62);
  col += vec3(0.020, 0.026, 0.030) * smoothstep(0.5, 0.1, length(g)) ;
  col += (hash(gl_FragCoord.xy) - 0.5) / 190.0;
  o = vec4(col * tube, 1.0);
}`;
