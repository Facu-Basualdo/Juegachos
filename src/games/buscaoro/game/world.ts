import * as THREE from "three";
import { at, fbm, grainNormals, merge, paint, pebble, rnd, smooth } from "./geo";

/** Nicho tallado en la pared para un rival de la sala (mundo: y hacia arriba). */
export interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Paletas de cada capa: de arriba a abajo. */
const LAYERS: string[][] = [
  ["#8f4d4a", "#73395a", "#5a2c5e", "#452458", "#371f50"],
  ["#5a4a90", "#483c80", "#3a316e", "#302a60", "#2a2554"],
  ["#3c5298", "#303f84", "#2a3272", "#3a2866", "#5a2450"],
];

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 1 adentro del rectangulo, 0 afuera, con borde irregular. */
function inside(x: number, y: number, x0: number, x1: number, y0: number, y1: number, soft: number): number {
  return smoothstep(x0 - soft, x0 + soft, x) * (1 - smoothstep(x1 - soft, x1 + soft, x)) * smoothstep(y0 - soft, y0 + soft, y) * (1 - smoothstep(y1 - soft, y1 + soft, y));
}

/**
 * Una capa de la mina: el corte del terreno, tallado. En el medio la excavacion se hunde
 * (ahi estan los objetos) y a los costados el bloque sale hacia la camara.
 */
export function buildWall(layer: number, width: number, depth: number, cells: Cell[], mineD: number, detail: number): THREE.BufferGeometry {
  const nx = Math.round(width * detail);
  const ny = Math.round(depth * detail);
  const g = new THREE.PlaneGeometry(width, depth, nx, ny);
  g.translate(0, -depth / 2, 0);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const pal = LAYERS[layer].map((c) => new THREE.Color(c));
  const c = new THREE.Color();
  const seed = 11 + layer * 37;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const warp = fbm(x * 0.32 + seed, y * 0.32, seed, 3) - 0.5;
    const rough = (fbm(x * 1.1, y * 1.1, seed + 5, 3) - 0.5) * 0.5;
    const hole = inside(x + rough, y + rough, -5.15, 5.15, -mineD - 0.25, 0.6, 0.28);
    let pocket = 0;
    let glow = 0;
    for (const k of cells) {
      pocket = Math.max(pocket, inside(x + rough * 0.3, y + rough * 0.3, k.x - k.w / 2, k.x + k.w / 2, k.y - k.h, k.y, 0.09));
      glow = Math.max(glow, pocket * Math.max(0, 1 - Math.hypot(x - k.x, (y - k.y + k.h * 0.3) * 0.8) / (k.h * 0.75)));
    }
    const cut = Math.max(hole, pocket);
    // Estratos: escalones suaves que siguen la ondulacion.
    const s = y + warp * 2.4;
    const ledge = Math.sin(s * 2.6) * 0.09 + Math.sin(s * 6.1 + 1) * 0.035;
    const stones = Math.max(pebble(x * 1.15, y * 1.15, seed) * 0.34, pebble(x * 2.6, y * 2.6, seed + 9) * 0.13);
    const fine = (fbm(x * 2.2, y * 2.2, seed + 2, 4) - 0.5) * 0.5;
    const z = 0.62 - cut * 1.2 + ledge + stones * (1 - cut * 0.35) + fine * (1 - cut * 0.3);
    p.setZ(i, z);
    // Color por estrato, mas claro en lo que sobresale y oscuro en los rincones.
    const f = Math.min(3.999, Math.max(0, ((-y - warp * 2.2) / mineD) * 3.7));
    const b = Math.floor(f);
    c.copy(pal[b]).lerp(pal[b + 1], smoothstep(0.55, 0.95, f - b));
    const edge = 4 * cut * (1 - cut);
    let k = 0.78 + (ledge + fine) * 0.9 + stones * 0.9 - edge * 0.18;
    k *= 1 - cut * 0.12;
    k = Math.max(0.32, k) * (1 + glow * 1.5);
    col[i * 3] = c.r * k * (1 + glow * 0.5);
    col[i * 3 + 1] = c.g * k;
    col[i * 3 + 2] = c.b * k * (1 - glow * 0.3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * 0.32, p.getY(i) * 0.32);
  g.computeVertexNormals();
  return g;
}

export function wallMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.94, normalMap: grainNormals(256, 26, 4.5), normalScale: new THREE.Vector2(0.5, 0.5),
  });
}

/** Borde de adelante del piso: se abre en el medio para que pase el gancho. */
function lipZ(x: number): number {
  return -0.42 + smoothstep(1.55, 2.15, Math.abs(x)) * 1.12 + (fbm(x * 0.9, 3, 1, 3) - 0.5) * 0.3;
}

/** La superficie: labio de pasto que cuelga sobre la mina y campo hasta los cerros. */
export function buildGround(width: number): { ground: THREE.BufferGeometry; blades: THREE.InstancedMesh } {
  const nx = Math.round(width * 3);
  const rows = [-0.5, -0.32, -0.12, -0.02, 0, 0.5, 1.1, 2, 3.5, 6, 10, 16, 26, 40];
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const soil = new THREE.Color("#8a4a3c");
  const grass = new THREE.Color("#6f8a34");
  const far = new THREE.Color("#a86a3c");
  const c = new THREE.Color();
  for (let r = 0; r < rows.length; r++) {
    for (let i = 0; i <= nx; i++) {
      const x = ((i / nx) * 2 - 1) * (width / 2) * (r > 6 ? 1 + (r - 6) * 0.35 : 1);
      const lip = lipZ(x);
      const drip = (fbm(x * 2.3, 9, 4, 2) - 0.5) * 0.3;
      let y = 0;
      let z = 0;
      if (r === 0) [y, z] = [-0.52 + drip, lip - 0.45];
      else if (r === 1) [y, z] = [-0.38 + drip, lip - 0.06];
      else if (r === 2) [y, z] = [-0.16, lip + 0.04];
      else if (r === 3) [y, z] = [-0.03, lip + 0.01];
      else {
        z = lip - 0.06 - rows[r];
        y = rows[r] > 2 ? (fbm(x * 0.25, z * 0.25, 2, 3) - 0.45) * 0.5 * Math.min(1, (rows[r] - 2) / 5) : 0;
      }
      pos.push(x, y, z);
      if (r <= 2) c.copy(soil).multiplyScalar(0.75 + drip);
      else c.copy(grass).lerp(far, Math.min(1, Math.max(0, rows[r]) / 12)).multiplyScalar(0.8 + fbm(x * 1.7, z * 1.7, 5, 2) * 0.4);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let r = 0; r < rows.length - 1; r++) {
    for (let i = 0; i < nx; i++) {
      const a = r * (nx + 1) + i;
      idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();

  // Matas de pasto en el borde.
  const n = Math.round(width * 34);
  const blade = new THREE.ConeGeometry(0.035, 0.24, 3);
  blade.translate(0, 0.1, 0);
  const blades = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ roughness: 0.9 }), n);
  const r = rnd(8);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * width;
    const back = r() ** 2.2 * 2.2;
    q.setFromEuler(new THREE.Euler((r() - 0.3) * 0.7, r() * 3, (r() - 0.5) * 0.8));
    const s = 0.55 + r() * 0.9;
    m.compose(new THREE.Vector3(x, -0.03, lipZ(x) - 0.02 - back), q, new THREE.Vector3(s, s * (0.8 + r() * 0.7), s));
    blades.setMatrixAt(i, m);
    blades.setColorAt(i, c.set(r() < 0.5 ? "#a4bf45" : "#7c9a34").multiplyScalar(0.75 + r() * 0.5));
  }
  return { ground: g, blades };
}

/** Cielo: degrade de atardecer con el sol y sus rayos, pintado en un plano lejano. */
export function skyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthWrite: false,
    fog: false,
    uniforms: { sun: { value: new THREE.Vector2(0.5, 0.2) }, aspect: { value: 1 }, time: { value: 0 }, low: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      varying vec2 vUv; uniform vec2 sun; uniform float aspect; uniform float time;
      void main(){
        vec3 low = vec3(0.95, 0.42, 0.13);
        vec3 mid = vec3(0.66, 0.14, 0.18);
        vec3 high = vec3(0.10, 0.045, 0.19);
        float h = vUv.y;
        vec3 c = mix(low, mid, smoothstep(0.0, 0.42, h));
        c = mix(c, high, smoothstep(0.3, 1.0, h));
        vec2 d = (vUv - sun) * vec2(aspect, 1.0);
        float r = length(d);
        float a = atan(d.y, d.x);
        float rays = 0.5 + 0.5 * sin(a * 16.0 + time * 0.07);
        c += vec3(1.0, 0.62, 0.25) * exp(-r * 6.0) * 0.4;
        c += vec3(1.0, 0.7, 0.35) * smoothstep(0.35, 0.65, rays) * exp(-r * 3.4) * 0.09;
        c = mix(c, vec3(1.0, 0.72, 0.26), smoothstep(0.075, 0.071, r));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** Cerros en tres planos: cada uno mas palido, como en una lamina vieja. */
export function buildHills(width: number): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const planes: [number, number, string, string, number][] = [
    [-13, 1.7, "#4a2444", "#8a4a48", 5],
    [-22, 3.2, "#5e2f54", "#b0604e", 9],
    [-34, 5, "#7c3f5e", "#d0785a", 14],
  ];
  for (const [z, h, shade, light, seed] of planes) {
    const r = rnd(seed);
    const parts: THREE.BufferGeometry[] = [];
    const span = width * (1 - z / 23) * 0.75;
    for (let x = -span; x < span; x += h * (0.55 + r() * 0.5)) {
      const k = h * (0.5 + r() * 0.75);
      const g = new THREE.ConeGeometry(k * 1.05, k, 6 + Math.floor(r() * 3), 4);
      const p = g.attributes.position;
      const col = new Float32Array(p.count * 3);
      const a = new THREE.Color(shade);
      const b = new THREE.Color(light);
      const c = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const n = (fbm(p.getX(i) * 1.3 + x, p.getY(i) * 1.3, p.getZ(i) * 1.3 + seed, 3) - 0.5) * k * 0.35;
        if (Math.abs(p.getY(i) - k / 2) > 0.01) p.setX(i, p.getX(i) + n);
        const t = Math.min(1, Math.max(0, (p.getY(i) / k + 0.5) * 0.9 - (p.getX(i) / k) * 0.3));
        c.copy(a).lerp(b, t);
        col.set([c.r, c.g, c.b], i * 3);
      }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      g.computeVertexNormals();
      at(g, x, k / 2 - 0.25, z + (r() - 0.5) * 3, 0, r() * 6);
      parts.push(g);
    }
    const m = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, fog: false }));
    out.push(m);
  }
  return out;
}

/** Nubes gorditas: racimos de esferas. */
export function buildCloud(seed: number): THREE.BufferGeometry {
  const r = rnd(seed);
  const parts: THREE.BufferGeometry[] = [];
  const n = 5 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1);
    const s = (0.45 + Math.sin(k * Math.PI) * 0.55) * (0.8 + r() * 0.35);
    parts.push(at(smooth(new THREE.IcosahedronGeometry(1, 3)), (k - 0.5) * 3.2, s * 0.42, (r() - 0.5) * 0.5, 0, 0, 0, s, s * 0.72, s * 0.7));
  }
  const g = merge(parts);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.25);
  g.computeVertexNormals();
  smooth(g);
  return paint(g, "#ffffff");
}

/** Fosiles que asoman de la tierra a los costados. */
export function buildFossils(kind: number): THREE.BufferGeometry {
  const bone = "#b99c86";
  switch (kind % 3) {
    case 0: {
      // Amonite: tubo en espiral que engorda.
      const parts: THREE.BufferGeometry[] = [];
      for (let a = 0.8; a < 17; a += 0.21) {
        const d = 0.052 * a;
        const s = 0.03 + a * 0.0155;
        parts.push(paint(at(new THREE.SphereGeometry(1, 8, 6), Math.cos(a) * d, Math.sin(a) * d, 0, 0, 0, a, s * 1.15, s * 0.42, s), bone, 0.4));
      }
      return merge(parts);
    }
    case 1: {
      // Espinazo de pez.
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 15; i++) {
        const x = -0.9 + i * 0.105;
        const l = 0.42 * Math.sin(((i + 1.5) / 16) * Math.PI);
        parts.push(paint(at(new THREE.SphereGeometry(0.052, 8, 6), x, 0, 0), bone, 0.3));
        for (const s of [-1, 1]) parts.push(paint(at(new THREE.CapsuleGeometry(0.017, l, 3, 6), x - l * 0.2, (s * l) / 2, 0, 0, 0, s * 0.42), bone, 0.3));
      }
      parts.push(paint(at(new THREE.SphereGeometry(0.26, 14, 10), 0.88, 0, 0, 0, 0, 0, 1.2, 0.85, 0.45), bone, 0.3));
      parts.push(paint(at(new THREE.SphereGeometry(0.06, 8, 6), 0.98, 0.06, 0.1), "#3a2030"));
      for (const s of [-1, 1]) parts.push(paint(at(new THREE.ConeGeometry(0.1, 0.5, 5), -1.08, s * 0.17, 0, 0, 0, s * 0.8 + (s > 0 ? 0 : Math.PI), 1, 1, 0.4), bone, 0.3));
      return merge(parts);
    }
    default: {
      // Trilobite.
      const parts: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 9; i++) {
        const y = 0.42 - i * 0.13;
        const w = 0.5 * Math.sqrt(Math.max(0.05, 1 - (y / 0.86) ** 2));
        parts.push(paint(at(new THREE.CapsuleGeometry(0.06, w * 2, 4, 8), 0, y, 0, 0, 0, Math.PI / 2, 1, 1, 0.7), bone, 0.3));
      }
      parts.push(paint(at(new THREE.SphereGeometry(0.44, 16, 10), 0, 0.6, 0, 0, 0, 0, 1.15, 0.5, 0.35), bone, 0.3));
      parts.push(paint(at(new THREE.CapsuleGeometry(0.09, 1, 4, 8), 0, 0, 0.05), bone, 0.3));
      return merge(parts);
    }
  }
}

/** Racimo de cristales. */
export function buildCrystals(seed: number): THREE.BufferGeometry {
  const r = rnd(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const h = 0.5 + r() * 0.9;
    const w = 0.1 + r() * 0.12;
    const g = merge([at(new THREE.CylinderGeometry(w, w * 0.8, h, 6), 0, h / 2, 0), at(new THREE.ConeGeometry(w, w * 1.6, 6), 0, h + w * 0.8, 0)]);
    parts.push(at(g, (r() - 0.5) * 0.35, 0, (r() - 0.5) * 0.2, 0.5 + r() * 0.5, r() * 3, (i / 5 - 0.5) * 2));
  }
  const g = merge(parts);
  g.computeVertexNormals();
  return g;
}
