/** GLSL del vitral. Todo trabaja en unidades de cancha (y hacia abajo). */
import { CELL_GAP, CELL_H, CELL_W, COLS, GRID_TOP, ROWS } from "../constants";

const f = (n: number): string => n.toFixed(3);

const HEAD = /* glsl */ `
precision highp float;
precision highp int;
#define COLS ${COLS}
#define ROWS ${ROWS}
const vec2 CELL = vec2(${f(CELL_W)}, ${f(CELL_H)});
const vec2 GRID = vec2(0.0, ${f(GRID_TOP)});
`;

const VIEW = /* glsl */ `
uniform vec4 uView; // escala x/y y desplazamiento en coordenadas de recorte
vec4 toClip(vec2 p) { return vec4(p.x * uView.x + uView.z, uView.w - p.y * uView.y, 0.0, 1.0); }
`;

const NOISE = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
`;

export const FULL_VERT = /* glsl */ `${HEAD}
in vec3 position;
uniform vec4 uRect; // cancha visible: origen y tamano
out vec2 vUv; out vec2 vP;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  vP = uRect.xy + vec2(vUv.x, 1.0 - vUv.y) * uRect.zw;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/**
 * Cuanta luz, y de que color, le llega a cada punto del muro. Por cada pelota camina la
 * grilla celda por celda (DDA exacto, sin muestras perdidas) y multiplica por el vidrio
 * que cruza. Se dibuja a menos de la mitad de resolucion: los bordes quedan blandos.
 */
export const LIGHT_FRAG = /* glsl */ `${HEAD}
in vec2 vUv; in vec2 vP; out vec4 o;
uniform sampler2D uGrid; uniform sampler2D uGridSoft;
uniform vec4 uLights[4]; // x, y, intensidad, calidez
uniform vec4 uFlash[2];  // x, y, intensidad, radio
uniform float uSun; uniform float uFlood;
vec3 through(vec2 a, vec2 b) {
  vec2 ga = (a - GRID) / CELL, gb = (b - GRID) / CELL;
  vec2 d = gb - ga; d += vec2(lessThan(abs(d), vec2(1e-4))) * 1e-4;
  vec2 st = sign(d), dt = abs(1.0 / d);
  vec2 c = floor(ga);
  vec2 tm = mix(ga - c, c + 1.0 - ga, step(0.0, st)) * dt;
  vec3 T = vec3(1.0);
  for (int i = 0; i < 26; i++) {
    float t;
    if (tm.x < tm.y) { t = tm.x; tm.x += dt.x; c.x += st.x; } else { t = tm.y; tm.y += dt.y; c.y += st.y; }
    if (t >= 1.0) break;
    if (c.x < 0.0 || c.y < 0.0 || c.x >= float(COLS) || c.y >= float(ROWS)) {
      if ((c.y < 0.0 && st.y < 0.0) || (c.y >= float(ROWS) && st.y > 0.0)) break;
      continue;
    }
    vec4 g = texelFetch(uGrid, ivec2(c), 0);
    if (g.a > 0.3) T *= g.rgb * g.rgb * 1.25 + 0.03;
  }
  return T;
}
void main() {
  vec3 L = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec4 l = uLights[i];
    if (l.z <= 0.0) continue;
    float r = distance(vP, l.xy);
    float att = l.z * (1.0 / (1.0 + r * r / 9000.0) + 0.16 * exp(-r / 420.0));
    vec3 tone = mix(vec3(0.86, 0.93, 1.0), vec3(1.0, 0.72, 0.38), l.w);
    L += tone * att * through(l.xy, vP);
  }
  for (int i = 0; i < 2; i++) {
    vec4 l = uFlash[i];
    if (l.z > 0.0) { float r = distance(vP, l.xy) / l.w; L += vec3(1.0, 0.55, 0.22) * l.z / (1.0 + r * r * 4.0); }
  }
  // El vitral proyectado en el muro, estirado y corrido, como lo tira el sol de afuera.
  float y = (vP.y - 330.0) / 330.0;
  if (y > -0.2 && y < 1.4) {
    vec2 q = vec2((vP.x - 70.0 - y * 90.0) / (CELL.x * float(COLS)) + 0.02, y * 0.82 + 0.03);
    vec4 s = texture(uGridSoft, q) + 0.6 * texture(uGridSoft, q + vec2(0.03, 0.03)) + 0.6 * texture(uGridSoft, q - vec2(0.03, 0.03));
    float inside = smoothstep(-0.06, 0.14, q.x) * smoothstep(1.06, 0.86, q.x) * smoothstep(-0.05, 0.1, y) * smoothstep(1.25, 0.5, y);
    L += s.rgb * s.rgb * inside * uSun * 0.5;
  }
  vec2 fl = (vP - vec2(270.0, 200.0)) / vec2(430.0, 560.0);
  L += vec3(1.0, 0.94, 0.8) * uFlood / (0.35 + dot(fl, fl) * 1.6);
  o = vec4(L, 1.0);
}`;

export const WALL_FRAG = /* glsl */ `${HEAD}${NOISE}
in vec2 vUv; in vec2 vP; out vec4 o;
uniform sampler2D uWall; uniform sampler2D uLight; uniform vec2 uPx; uniform vec3 uStone; uniform float uDim;
void main() {
  vec3 w = texture(uWall, vUv).rgb; w *= w;
  vec3 L = texture(uLight, vUv).rgb * 0.36;
  L += (texture(uLight, vUv + vec2(uPx.x, uPx.y)).rgb + texture(uLight, vUv + vec2(-uPx.x, uPx.y)).rgb
      + texture(uLight, vUv + vec2(uPx.x, -uPx.y)).rgb + texture(uLight, vUv - vec2(uPx.x, uPx.y)).rgb) * 0.16;
  vec3 c = w * (uStone * uDim + L * 7.5) + L * 0.03;
  vec2 v = vUv - 0.5; c *= 1.0 - dot(v, v) * 0.75;
  c = c / (1.0 + c * 0.45);
  c = sqrt(c) + (hash(gl_FragCoord.xy) - 0.5) / 160.0;
  o = vec4(c, 1.0);
}`;

export const BLOCK_VERT = /* glsl */ `${HEAD}${VIEW}
in vec3 position;
in vec3 iCell;  // centro y tipo
in vec3 iTint;
in vec4 iData;  // semilla, rajaduras, momento del ultimo golpe, capas
uniform float uTime; uniform float uAssemble;
out vec2 vL; out vec2 vP; flat out vec3 vTint; flat out vec4 vData; flat out int vKind; out float vIn;
void main() {
  vec2 half_ = CELL * 0.5;
  float delay = (iCell.y - GRID.y) / (CELL.y * float(ROWS)) * 0.45 + abs(iCell.x - 270.0) / 270.0 * 0.25;
  float k = clamp((uAssemble - delay) / 0.3, 0.0, 1.0); k = 1.0 - pow(1.0 - k, 3.0);
  float hit = max(0.0, 1.0 - (uTime - iData.z) * 7.0);
  vL = position.xy * half_;
  vP = iCell.xy + vL * (0.7 + 0.3 * k) + vec2(sin(uTime * 90.0) * hit * 1.6, -14.0 * (1.0 - k));
  vTint = iTint; vData = iData; vKind = int(iCell.z + 0.5); vIn = k;
  gl_Position = toClip(vP);
}`;

export const BLOCK_FRAG = /* glsl */ `${HEAD}${NOISE}
in vec2 vL; in vec2 vP; flat in vec3 vTint; flat in vec4 vData; flat in int vKind; in float vIn; out vec4 o;
uniform vec4 uLights[4]; uniform float uTime; uniform float uPxSize; uniform float uDim;
const vec2 H = CELL * 0.5 - ${f(CELL_GAP)};
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float line(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
// Distancia al corte de plomo de la pieza y que pedazo toca.
vec2 cut(vec2 p, float s) {
  float v = floor(s * 5.99), k = fract(s * 47.0) * 2.0 - 1.0;
  if (v < 1.0) { float d = p.x * 0.42 + p.y * sign(k + 0.01) + k * 3.0; return vec2(abs(d) * 0.92, step(0.0, d)); }
  if (v < 2.0) { float d = length(p - vec2(k * 6.0, 34.0)) - 34.0; return vec2(abs(d), step(0.0, d)); }
  if (v < 3.0) { float d = abs(p.x) * 0.5 + abs(p.y) - 9.0; return vec2(abs(d) * 0.9, step(0.0, d) * (1.0 + step(0.0, p.x))); }
  if (v < 4.0) { float d = p.x + p.y * 0.35 + k * 9.0; return vec2(abs(d) * 0.94, step(0.0, d)); }
  if (v < 5.0) { float d = abs(p.x + p.y * 0.3 * sign(k)) - 9.0; return vec2(abs(d) * 0.95, step(0.0, d) * (1.0 + step(0.0, p.x))); }
  float d = length(p - vec2(-34.0 * sign(k), 0.0)) - 30.0 - k * k * 8.0; return vec2(abs(d), step(0.0, d));
}
void main() {
  float aa = uPxSize;
  float edge = box(vL, H, 2.0);
  float mask = smoothstep(aa, -aa, edge);
  if (mask <= 0.0) discard;
  float k = 0.0; vec2 dir = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec4 l = uLights[i]; if (l.z <= 0.0) continue;
    vec2 d = l.xy - vP; float a = l.z / (1.0 + dot(d, d) / 5200.0);
    k += a; dir += normalize(d + 0.01) * a;
  }
  float seed = vData.x;
  vec3 tint = vTint * vTint;
  float lead = 1.0; // 1 = vidrio, 0 = plomo
  vec3 c; float alpha = 1.0;
  float tex = noise(vP * vec2(0.09, 0.3) + seed * 40.0) * 0.55 + noise(vP * 0.55 + seed * 9.0) * 0.3;

  if (vKind == 3) {
    // Reja: barrotes negros remachados, sin nada de luz propia.
    float bars = min(abs(mod(vL.x + 6.0, 12.0) - 6.0) - 2.2, abs(vL.y) - 2.4);
    float frame = -(box(vL, H - 4.0, 1.0));
    float m = min(bars, frame);
    float solid = smoothstep(aa, -aa, m);
    float rim = smoothstep(2.4, 0.0, abs(m + 1.0)) * 0.5;
    float rv = length(vec2(mod(vL.x + 6.0, 12.0) - 6.0, vL.y));
    vec3 iron = vec3(0.020, 0.021, 0.028) + vec3(0.10, 0.10, 0.12) * rim * (0.35 + k * 2.2);
    iron += vec3(0.16, 0.15, 0.15) * smoothstep(3.0, 1.0, rv) * (0.4 + k * 2.0);
    c = mix(vec3(0.003), iron, solid);
    o = vec4(sqrt(c * uDim), 1.0) * mask * vIn; o.a = mask * vIn * mix(0.82, 1.0, solid); return;
  }

  vec2 piece = vec2(99.0, 0.0);
  float shade = 1.0; float glow = 0.0;
  if (vKind == 0) {
    piece = cut(vL, seed);
    shade = 0.84 + 0.2 * hash(vec2(piece.y * 7.0 + 1.0, seed * 91.0));
    tint = mix(tint, tint.gbr, (hash(vec2(seed, piece.y + 3.0)) - 0.3) * 0.13);
    lead = smoothstep(0.9 - aa, 0.9 + aa, piece.x);
  } else if (vKind == 1) {
    // Biselado: marco doble con ingletes; cada faceta agarra la luz distinto.
    float inner = box(vL, H - 7.5, 0.5);
    vec2 q = abs(vL) - (H - 7.5);
    float facet = q.x > q.y ? (vL.x < 0.0 ? 0.95 : 0.62) : (vL.y < 0.0 ? 1.55 : 0.42);
    float mitre = abs(q.x - q.y) * 0.707;
    if (inner > 0.0) { shade = facet; lead = smoothstep(0.35, 0.35 + aa, mitre); }
    else { shade = 1.12; glow = 0.12; if (vData.w > 2.5) { float d = abs(vL.x) * 0.62 + abs(vL.y) - 6.6; lead = smoothstep(0.6, 0.6 + aa, abs(d)); shade += step(d, 0.0) * 0.35; } }
    lead *= smoothstep(0.9 - aa, 0.9 + aa, abs(inner));
  } else {
    // Ojo de fuego: medallon redondo con llama.
    float r = length(vL);
    lead = smoothstep(0.9 - aa, 0.9 + aa, abs(r - 12.2)) * (r > 12.2 ? smoothstep(0.5, 0.5 + aa, abs(vL.y)) : 1.0);
    if (r < 12.2) {
      float t = uTime * 3.0 + seed * 20.0;
      vec2 fp = vec2(vL.x + sin(vL.y * 0.45 + t) * 1.3 * smoothstep(6.0, -9.0, vL.y), vL.y - 2.0);
      float fl = length(vec2(fp.x * (1.0 + smoothstep(3.0, -10.0, fp.y) * 1.8), fp.y * 0.72)) - 5.6;
      float beat = 0.75 + 0.25 * sin(t * 1.4);
      c = mix(vec3(0.34, 0.012, 0.006), vec3(1.0, 0.16, 0.01), smoothstep(5.0, -1.0, fl));
      c = mix(c, vec3(1.0, 0.78, 0.25), smoothstep(0.2, -2.6, fl));
      c *= 0.75 * beat + 0.35 + k * 1.2;
    } else { shade = 0.55; }
  }

  if (!(vKind == 2 && length(vL) < 12.2)) {
    float body = 0.66 + tex * 0.8;
    float back = 1.22 - 0.42 * dot(vL / H, vL / H);
    c = tint * shade * body * back * (1.05 + k * 2.6);
    c += sqrt(tint) * (k * k * 0.55 + glow * 0.5) * (0.5 + tex * 0.5);
    // Brillo del canto de arriba: le da espesor.
    c += (tint * 0.6 + 0.05) * smoothstep(5.0, 2.6, H.y + vL.y) * smoothstep(1.6, 2.6, H.y + vL.y) * 0.7;
  }

  // Rajaduras: quebradas claras que salen de un punto.
  if (vData.y > 0.5) {
    vec2 o0 = (vec2(hash(vec2(seed, 1.0)), hash(vec2(seed, 2.0))) - 0.5) * vec2(20.0, 8.0);
    float d = 99.0;
    for (int i = 0; i < 7; i++) {
      if (float(i) >= 3.0 + vData.y * 2.0) break;
      float a = (float(i) + hash(vec2(seed, float(i) + 5.0)) * 0.7) * (vData.y > 1.5 ? 0.9 : 1.25);
      vec2 m = o0 + vec2(cos(a), sin(a) * 0.7) * 9.0;
      vec2 e = m + vec2(cos(a + 0.7 * sin(a * 5.0)), sin(a + 0.7 * sin(a * 5.0)) * 0.7) * 24.0;
      d = min(d, min(line(vL, o0, m), line(vL, m, e)));
    }
    c = mix(c, vec3(0.0), smoothstep(1.9, 0.6, d) * 0.55);
    c += (vec3(0.75) + tint) * smoothstep(0.75 + aa, 0.3, d) * (0.55 + k);
  }

  // Plomo: canto redondeado con un filo de luz.
  float came = 2.5 + edge; // >0 dentro del marco
  float border = smoothstep(-aa, aa, came);
  float prof = vKind == 0 ? clamp(piece.x / 0.9, 0.0, 1.0) : 0.5;
  vec3 pb = vec3(0.016, 0.016, 0.021) + vec3(0.055, 0.055, 0.065) * (1.0 - prof) + vec3(0.14, 0.13, 0.12) * k * 0.55;
  vec3 pbEdge = vec3(0.014) + vec3(0.10, 0.10, 0.115) * smoothstep(1.0, 0.0, abs(came - 1.3)) * (0.45 + k * 1.6) * (0.75 - 0.5 * vL.y / H.y);
  c = mix(pb, c, lead);
  c = mix(c, pbEdge, border);
  float hit = max(0.0, 1.0 - (uTime - vData.z) * 6.0);
  c += tint * hit * 1.2 + hit * 0.12;
  c = c / (1.0 + c * 0.35) * uDim;
  o = vec4(sqrt(max(c, 0.0)), 1.0) * mask * vIn;
}`;

export const PADDLE_VERT = /* glsl */ `${HEAD}${VIEW}
in vec3 position; uniform vec4 uPaddle; out vec2 vL;
void main() { vL = position.xy * (uPaddle.zw * 0.5 + 14.0); gl_Position = toClip(uPaddle.xy + vL); }`;

export const PADDLE_FRAG = /* glsl */ `${HEAD}${NOISE}
in vec2 vL; out vec4 o;
uniform vec4 uPaddle; uniform float uTime; uniform float uPxSize; uniform float uPulse; uniform float uMagnet; uniform float uBlink; uniform float uDim;
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  float aa = uPxSize; vec2 h = uPaddle.zw * 0.5;
  float d = box(vL, h, 6.5);
  float m = smoothstep(aa, -aa, d);
  float cap = smoothstep(-aa, aa, abs(vL.x) - (h.x - 13.0));
  float y = vL.y / h.y;
  // Vidrio lechoso con luz adentro.
  float n = max(1.0, floor((h.x - 13.0) / 11.0));
  float w = (h.x - 13.0) / n;
  float seam = abs(mod(vL.x + w * 0.5, w) - w * 0.5);
  vec3 milk = mix(vec3(0.95, 0.84, 0.60), vec3(0.62, 0.44, 0.24), smoothstep(-0.9, 1.0, y));
  milk *= 0.72 + 0.35 * noise(vL * vec2(0.16, 0.3)) + uPulse * 0.9;
  milk *= mix(1.0, 0.45, uBlink);
  milk = mix(milk, vec3(0.05, 0.04, 0.04), smoothstep(0.9 + aa, 0.5, seam));
  // Bronce en las puntas.
  vec3 bronze = mix(vec3(0.72, 0.42, 0.14), vec3(0.10, 0.045, 0.014), smoothstep(-0.8, 0.9, y));
  bronze += vec3(0.5, 0.35, 0.16) * smoothstep(0.35, 0.0, abs(y + 0.45));
  bronze *= 1.0 - 0.6 * smoothstep(1.4, 0.3, abs(abs(vL.x) - (h.x - 12.0)));
  // Con iman las puntas se ponen rojas: polos.
  bronze = mix(bronze, vec3(0.9, 0.09, 0.07) * (1.1 - 0.55 * y), uMagnet * 0.85);
  vec3 c = mix(milk, bronze, cap);
  c = mix(c, vec3(0.03, 0.022, 0.02), smoothstep(-2.0 - aa, -1.2, d) * 0.9);
  c += vec3(1.0, 0.92, 0.7) * smoothstep(1.0, 0.0, abs(d + 2.4)) * step(vL.y, -h.y + 5.0) * 0.5;
  float halo = exp(-max(d, 0.0) * 0.28) * (0.10 + uPulse * 0.35) * (1.0 - m);
  float arcs = uMagnet * smoothstep(0.35, 0.0, abs(fract(max(d, 0.0) * 0.16 - uTime * 1.1) - 0.5) - 0.06) * step(vL.y, 0.0) * smoothstep(14.0, 2.0, d) * (1.0 - m) * 0.45;
  vec3 g = vec3(1.0, 0.78, 0.45) * halo + vec3(1.0, 0.35, 0.3) * arcs;
  o = vec4((sqrt(c) * m + g) * uDim, m);
}`;

export const SPRITE_VERT = /* glsl */ `${HEAD}${VIEW}
in vec3 position; in vec4 iBox; in vec4 iUv; in vec4 iColor; in vec2 iMix; // giro, aditivo
out vec2 vUv; out vec4 vColor; out float vAdd;
void main() {
  float c = cos(iMix.x), s = sin(iMix.x); vec2 q = position.xy * 0.5 * iBox.zw;
  vUv = iUv.xy + (position.xy * 0.5 + 0.5) * iUv.zw;
  vColor = iColor; vAdd = iMix.y;
  gl_Position = toClip(iBox.xy + vec2(q.x * c - q.y * s, q.x * s + q.y * c));
}`;

export const SPRITE_FRAG = /* glsl */ `${HEAD}
in vec2 vUv; in vec4 vColor; in float vAdd; out vec4 o; uniform sampler2D uAtlas;
void main() {
  vec4 t = texture(uAtlas, vUv); // premultiplicado
  o = vec4(t.rgb * vColor.rgb, t.a * (1.0 - vAdd)) * vColor.a;
}`;
