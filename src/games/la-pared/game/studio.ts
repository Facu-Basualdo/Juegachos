import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { WALL_H, WALL_START } from "./constants";
import { at, merge, noise3, paint, rnd, smooth } from "./geo";
import type { Materials } from "./models";
import { holeOutlines, type Pose } from "./poses";

/** Frente de la tarima (hacia la camara): de ahi para adelante es pileta. */
export const EDGE = 1.25;
export const WATER_Y = -0.62;

const PINK = "#ff5fa2";
const PINK_L = "#ff9cc6";
const CREAM = "#e9d8bd";
const YELLOW = "#ffc21f";

/**
 * La pared: un bloque de goma espuma con un agujero por concursante, todos con la misma
 * silueta. `xs` son las posiciones; el agujero es el cuerpo engordado (`poses.ts`).
 */
export function buildWall(pose: Pose, xs: number[], width: number, index: number): THREE.BufferGeometry {
  const w = width / 2;
  const s = new THREE.Shape();
  const r = 0.22;
  s.moveTo(-w + r, 0);
  s.lineTo(w - r, 0);
  s.quadraticCurveTo(w, 0, w, r);
  s.lineTo(w, WALL_H - r);
  s.quadraticCurveTo(w, WALL_H, w - r, WALL_H);
  s.lineTo(-w + r, WALL_H);
  s.quadraticCurveTo(-w, WALL_H, -w, WALL_H - r);
  s.lineTo(-w, r);
  s.quadraticCurveTo(-w, 0, -w + r, 0);
  for (const out of holeOutlines(pose, xs, 0.13, xs.length > 3 ? 0.06 : 0.045)) {
    const h = new THREE.Path();
    // El borde de abajo se corta un pelo arriba del piso para que la goma sea una sola.
    out.forEach(([px, py], i) => {
      const y = Math.max(0.03, py);
      if (i) h.lineTo(px, y);
      else h.moveTo(px, y);
    });
    h.closePath();
    s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.62, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, -0.62);
  // Rayas de circo en diagonal, y el canto del agujero en turquesa: es "por aca".
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const col = new Float32Array(p.count * 3);
  const a = new THREE.Color(PINK);
  const b = new THREE.Color(index % 2 ? PINK_L : "#ff7db4");
  const rim = new THREE.Color("#17d8cf");
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const side = Math.abs(n.getZ(i)) < 0.72;
    const outer = Math.abs(x) > w - 0.08 || y > WALL_H - 0.08 || y < 0.02;
    if (side && !outer) c.copy(rim);
    else c.copy(Math.sin((x + y) * 2.6) > 0 ? a : b);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * 0.6, (p.getY(i) + p.getZ(i)) * 0.6);
  return g;
}

/** Marco de la pared: burlete crema, para que el borde se lea contra el decorado. */
export function buildFrame(width: number): THREE.BufferGeometry {
  const w = width / 2 + 0.09;
  const h = WALL_H + 0.09;
  return merge([
    paint(at(new RoundedBoxGeometry(width + 0.42, 0.24, 0.78, 3, 0.1), 0, h, -0.31), CREAM),
    paint(at(new RoundedBoxGeometry(0.24, WALL_H + 0.3, 0.78, 3, 0.1), -w, h / 2, -0.31), CREAM),
    paint(at(new RoundedBoxGeometry(0.24, WALL_H + 0.3, 0.78, 3, 0.1), w, h / 2, -0.31), CREAM),
  ]);
}

/** Piso de television: damero brilloso con pasillos de luz. */
function floorTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#56267f";
  x.fillRect(0, 0, 256, 256);
  x.fillStyle = "#7a3aa6";
  x.fillRect(0, 0, 128, 128);
  x.fillRect(128, 128, 128, 128);
  x.strokeStyle = "rgba(255,160,220,0.5)";
  x.lineWidth = 4;
  x.strokeRect(0, 0, 128, 128);
  x.strokeRect(128, 128, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Una letra o cartel plano con borde. */
export function signTexture(text: string, w: number, h: number, size: number, fill: string, edge: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")!;
  x.font = `400 ${size}px 'Lilita One', 'Arial Black', sans-serif`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.lineJoin = "round";
  x.lineWidth = size * 0.3;
  x.strokeStyle = "#2b1048";
  x.strokeText(text, w / 2, h / 2 + size * 0.1);
  x.lineWidth = size * 0.17;
  x.strokeStyle = edge;
  x.strokeText(text, w / 2, h / 2 + size * 0.04);
  const g = x.createLinearGradient(0, h / 2 - size / 2, 0, h / 2 + size / 2);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.5, fill);
  g.addColorStop(1, fill);
  x.fillStyle = g;
  x.fillText(text, w / 2, h / 2 + size * 0.04);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export interface Studio {
  root: THREE.Group;
  /** Bloques de publico que saltan alternados. */
  crowd: THREE.Object3D[];
  /** Lamparitas de los marcos, en dos grupos que titilan. */
  bulbs: THREE.InstancedMesh[];
  /** Conos de los reflectores. */
  beams: THREE.Mesh[];
  water: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  screen: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  sign: THREE.Mesh;
}

export function buildStudio(mats: Materials, width: number): Studio {
  const root = new THREE.Group();
  const half = width / 2;
  const tunnel = Math.max(4.4, half + 1.4);

  // Tarima y piso.
  const ft = floorTexture();
  ft.repeat.set((tunnel * 2 + 1) / 2.6, 12);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(tunnel * 2 + 1, 31.2),
    new THREE.MeshStandardMaterial({ map: ft, roughness: 0.38, metalness: 0.1 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, EDGE - 15.6);
  floor.receiveShadow = true;
  root.add(floor);
  const lip = new THREE.Mesh(
    merge([
      paint(at(new RoundedBoxGeometry(tunnel * 2 + 1.1, 0.34, 0.42, 3, 0.12), 0, -0.15, EDGE), PINK),
      paint(at(new THREE.BoxGeometry(tunnel * 2 + 1, 2.4, 0.3), 0, -1.45, EDGE - 0.1), "#c93a7c"),
      ...Array.from({ length: Math.ceil(tunnel * 2) + 1 }, (_, i) => paint(at(new THREE.BoxGeometry(0.42, 2.4, 0.32), -tunnel - 0.4 + i * 1.0, -1.45, EDGE - 0.09), PINK_L)),
    ]),
    mats.shiny,
  );
  lip.receiveShadow = true;
  root.add(lip);
  // Rieles por donde viene la pared.
  root.add(
    new THREE.Mesh(
      merge([-1, 1].map((s) => paint(at(new RoundedBoxGeometry(0.2, 0.09, 30, 2, 0.04), s * (half + 0.12), 0.045, EDGE - 15.2), YELLOW))),
      mats.shiny,
    ),
  );

  // Fondo: boca del tunel, arco de lamparitas y pantalla gigante.
  const back = WALL_START - 1.2;
  const mouthH = WALL_H + 0.75;
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 + 1.4, mouthH), new THREE.MeshBasicMaterial({ color: "#0f9aa0" }));
  deep.position.set(0, mouthH / 2, back - 0.3);
  root.add(deep);
  const archW = half + 0.95;
  const wallShape = new THREE.Shape();
  wallShape.moveTo(-40, -1);
  wallShape.lineTo(40, -1);
  wallShape.lineTo(40, 30);
  wallShape.lineTo(-40, 30);
  wallShape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-archW + 0.3, -0.9);
  hole.lineTo(archW - 0.3, -0.9);
  hole.lineTo(archW - 0.3, mouthH);
  hole.lineTo(-archW + 0.3, mouthH);
  hole.closePath();
  wallShape.holes.push(hole);
  const backdrop = new THREE.Mesh(new THREE.ShapeGeometry(wallShape), new THREE.MeshStandardMaterial({ color: "#43206f", roughness: 0.9 }));
  backdrop.position.z = back;
  root.add(backdrop);
  // Rayos de decorado detras de la pantalla.
  const rays: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i += 2) {
    const a0 = (i / 26) * Math.PI * 2;
    const a1 = ((i + 1) / 26) * Math.PI * 2;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, Math.cos(a0) * 40, Math.sin(a0) * 40, 0, Math.cos(a1) * 40, Math.sin(a1) * 40, 0], 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    rays.push(paint(g, "#5e2f93"));
  }
  const ray = new THREE.Mesh(merge(rays), mats.matte);
  ray.position.set(0, 7.4, back + 0.02);
  root.add(ray);
  const frame = (w: number, h: number, cx: number, cy: number, z: number, t: number, color: string) =>
    [
      at(new RoundedBoxGeometry(w + t * 2, t, 0.6, 3, 0.14), cx, cy + h / 2 + t / 2, z),
      at(new RoundedBoxGeometry(w + t * 2, t, 0.6, 3, 0.14), cx, cy - h / 2 - t / 2, z),
      at(new RoundedBoxGeometry(t, h, 0.6, 3, 0.14), cx - w / 2 - t / 2, cy, z),
      at(new RoundedBoxGeometry(t, h, 0.6, 3, 0.14), cx + w / 2 + t / 2, cy, z),
    ].map((g) => paint(g, color));
  const screenH = 4.9;
  const screenW = 5.6;
  const sy = mouthH + 1.05 + screenH / 2;
  root.add(new THREE.Mesh(merge([...frame(archW * 2 - 0.6, mouthH + 1, 0, mouthH / 2 - 0.5, back + 0.2, 0.55, PINK), ...frame(screenW, screenH, 0, sy, back + 0.35, 0.42, PINK)]), mats.shiny));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(screenW, screenH), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  screen.position.set(0, sy, back + 0.4);
  root.add(screen);

  // Lamparitas en los marcos.
  const spots: [number, number, number][] = [];
  const ring = (w: number, h: number, cy: number, z: number, step: number) => {
    const nx = Math.round(w / step);
    const ny = Math.round(h / step);
    for (let i = 0; i <= nx; i++) spots.push([-w / 2 + (i / nx) * w, cy + h / 2, z], ...(cy > 5 ? ([[-w / 2 + (i / nx) * w, cy - h / 2, z]] as [number, number, number][]) : []));
    for (let i = 1; i < ny; i++) spots.push([-w / 2, cy - h / 2 + (i / ny) * h, z], [w / 2, cy - h / 2 + (i / ny) * h, z]);
  };
  ring(archW * 2 - 0.05, mouthH + 0.55, mouthH / 2, back + 0.55, 0.62);
  ring(screenW + 0.42, screenH + 0.42, sy, back + 0.7, 0.62);
  const bulbs = [0, 1].map((k) => {
    const list = spots.filter((_, i) => i % 2 === k);
    const m = new THREE.InstancedMesh(smooth(new THREE.IcosahedronGeometry(0.13, 1)), new THREE.MeshBasicMaterial({ color: YELLOW }), list.length);
    const m4 = new THREE.Matrix4();
    list.forEach(([x, y, z], i) => m.setMatrixAt(i, m4.makeTranslation(x, y, z)));
    m.frustumCulled = false;
    root.add(m);
    return m;
  });

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 2.23),
    new THREE.MeshBasicMaterial({ map: signTexture("LA PARED", 1024, 272, 184, YELLOW, PINK), transparent: true }),
  );
  sign.position.set(0, sy + screenH / 2 + 0.75, back + 0.95);
  root.add(sign);

  // Tribunas a los costados.
  const r = rnd(12);
  const crowd: THREE.Object3D[] = [];
  const person = merge([
    paint(at(new THREE.CapsuleGeometry(0.27, 0.42, 3, 9), 0, 0.42, 0), "#ffffff"),
    paint(at(new THREE.SphereGeometry(0.21, 10, 8), 0, 1.06, 0.02), "#ffd9bd"),
    paint(at(new THREE.SphereGeometry(0.225, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, 1.1, -0.02), "#5a3a30"),
  ]);
  const seats: [number, number, number, number][] = [];
  const steps: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      const x = side * (tunnel + 1.25 + row * 1.15);
      const y = -0.2 + row * 0.85;
      steps.push(paint(at(new RoundedBoxGeometry(1.2, 1.4 + row * 0.85, 21, 2, 0.06), x, y - 0.7 - row * 0.425, -13.5), row % 2 ? "#5a2c8a" : "#6d38a3"));
      steps.push(paint(at(new THREE.BoxGeometry(0.1, 0.1, 21), x - side * 0.58, y - 0.02, -13.5), PINK));
      for (let k = 0; k < 17; k++) if (r() < 0.93) seats.push([x + (r() - 0.5) * 0.25, y, -4 - k * 1.13 + (r() - 0.5) * 0.3, side]);
    }
  }
  const tiers = new THREE.Mesh(merge(steps), mats.matte);
  root.add(tiers);
  const tints = ["#ff8fc0", "#ffd23f", "#b58cff", "#ff9d5c", "#fff4df", "#ff6f91", "#8f7bff"];
  for (let k = 0; k < 4; k++) {
    const list = seats.filter((_, i) => i % 4 === k);
    const m = new THREE.InstancedMesh(person, mats.matte, list.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    list.forEach(([x, y, z, side], i) => {
      const s = 0.88 + r() * 0.24;
      q.setFromEuler(new THREE.Euler(0, -side * (0.9 + r() * 0.5), 0));
      m.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)));
      m.setColorAt(i, new THREE.Color(tints[Math.floor(r() * tints.length)]));
    });
    m.frustumCulled = false;
    crowd.push(m);
    root.add(m);
  }

  // Parrilla de luces y sus conos.
  const rig: THREE.BufferGeometry[] = [];
  const beams: THREE.Mesh[] = [];
  const beamGeo = new THREE.ConeGeometry(1.5, 13, 28, 1, true).translate(0, -6.5, 0);
  for (const z of [-5, -14]) {
    rig.push(paint(at(new THREE.CylinderGeometry(0.09, 0.09, tunnel * 2 + 10, 8), 0, 10.4, z, 0, 0, Math.PI / 2), "#8a7f9c"));
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * (tunnel * 0.62);
      rig.push(paint(at(new THREE.CylinderGeometry(0.2, 0.32, 0.6, 14), x, 10, z), "#2b1048"));
      const b = new THREE.Mesh(beamGeo, beamMaterial(i % 2 ? "#ff8fd0" : "#ffe08a"));
      b.position.set(x, 9.9, z);
      b.userData.phase = i * 1.7 + z;
      beams.push(b);
      root.add(b);
    }
  }
  root.add(new THREE.Mesh(merge(rig), mats.metal));

  // Pileta.
  const water = new THREE.Mesh(new THREE.PlaneGeometry(tunnel * 2 + 22, 44), waterMaterial());
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, WATER_Y, EDGE + 21.9);
  root.add(water);

  return { root, crowd, bulbs, beams, water, screen, sign };
}

function beamMaterial(color: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { c: { value: new THREE.Color(color) } },
    vertexShader: "varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = -position.y / 13.0; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }",
    fragmentShader: "varying float vY; varying vec3 vN; varying vec3 vV; uniform vec3 c; void main(){ float f = pow(abs(dot(vN, vV)), 1.6); gl_FragColor = vec4(c * f * (1.0 - vY) * 0.11, 1.0); }",
  });
}

/** Agua de pileta: red de luz que se mueve, sin reflejos caros. */
function waterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { t: { value: 0 }, hits: { value: Array.from({ length: 6 }, () => new THREE.Vector3(0, 0, -99)) } },
    vertexShader: "varying vec2 vP; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      varying vec2 vP; uniform float t; uniform vec3 hits[6];
      float cell(vec2 p){
        vec2 i = floor(p); vec2 f = fract(p); float d = 1.0; float d2 = 1.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(float(x), float(y));
          vec2 h = fract(sin(vec2(dot(i + g, vec2(127.1, 311.7)), dot(i + g, vec2(269.5, 183.3)))) * 43758.5453);
          vec2 r = g + 0.5 + 0.42 * sin(t * 1.1 + 6.28 * h) - f;
          float l = dot(r, r);
          if (l < d) { d2 = d; d = l; } else if (l < d2) d2 = l;
        }
        return d2 - d;
      }
      void main(){
        vec2 p = vP * 1.15;
        float w = 0.0;
        for (int i = 0; i < 6; i++) {
          float a = t - hits[i].z;
          if (a < 0.0 || a > 3.5) continue;
          float d = length(vP - hits[i].xy);
          w += sin(d * 7.0 - a * 13.0) * exp(-d * 0.55 - a * 1.1) * step(d, a * 2.6);
        }
        p += w * 0.35;
        float c = cell(p);
        float line = 1.0 - smoothstep(0.0, 0.16, c);
        vec3 col = mix(vec3(0.01, 0.42, 0.50), vec3(0.03, 0.62, 0.62), 0.5 + 0.5 * sin(vP.x * 0.4 + vP.y * 0.3));
        col += vec3(0.35, 0.75, 0.68) * line * 0.75 + vec3(0.5, 0.75, 0.72) * max(0.0, w) * 0.8;
        gl_FragColor = vec4(col, 0.93);
        #include <colorspace_fragment>
      }`,
  });
}

/** Manchones de espuma para las salpicaduras. */
export function dropTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(28, 26, 2, 32, 32, 30);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.55, "rgba(190,255,250,0.95)");
  g.addColorStop(0.85, "rgba(120,235,235,0.6)");
  g.addColorStop(1, "rgba(120,235,235,0)");
  x.fillStyle = g;
  x.beginPath();
  x.arc(32, 32, 30, 0, 7);
  x.fill();
  return new THREE.CanvasTexture(c);
}

/** Leve desparejo para que la goma no sea un plano perfecto. */
export function foamWobble(x: number, y: number): number {
  return (noise3(x * 1.3, y * 1.3, 4) - 0.5) * 0.05;
}
