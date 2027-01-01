import * as THREE from "three";
import { LACQUER } from "../constants";
import { woodMaterial } from "./wood";

/** El taller: banco, pared fuera de foco, luz de ventana, aserrín, virutas y herramientas. */

function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Pared con herramientas y latas de laca, pintada nítida y desenfocada al achicarla. */
function wallTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 1024;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  const rand = rng(51);
  for (let i = 0; i < 12; i++) {
    const v = 0.85 + rand() * 0.3;
    x.fillStyle = `rgb(${104 * v},${70 * v},${42 * v})`;
    x.fillRect((i * W) / 12, 0, W / 12 - 3, H);
  }
  const shade = (dx: number, dy: number, blur: number): void => {
    x.shadowColor = "rgba(14,6,2,0.75)";
    x.shadowOffsetX = dx;
    x.shadowOffsetY = dy;
    x.shadowBlur = blur;
  };
  shade(12, 14, 12);
  const steel = "#b9b2a4";
  const handle = "#c98a45";
  const box = (px: number, py: number, w: number, h: number, color: string): void => {
    x.fillStyle = color;
    x.fillRect(px, py, w, h);
  };
  // Las herramientas cuelgan justo arriba del banco: es lo que se ve jugando.
  for (const ox of [-310, 220, 750]) {
    x.save();
    x.translate(ox, 372);
    x.scale(0.62, 0.62);
    // Serrucho.
    x.fillStyle = steel;
    x.beginPath();
    x.moveTo(130, 420);
    x.lineTo(330, 470);
    x.lineTo(330, 500);
    x.lineTo(130, 520);
    x.fill();
    x.fillStyle = handle;
    x.beginPath();
    x.ellipse(112, 470, 36, 54, 0.1, 0, 7);
    x.fill();
    // Martillos.
    for (const [px, k] of [[396, 1], [660, 0.9]]) {
      box(px, 420, 15 * k, 165 * k, handle);
      box(px - 34 * k, 404, 84 * k, 32 * k, "#77706a");
    }
    // Formones.
    for (let i = 0; i < 5; i++) {
      const px = 458 + i * 36;
      box(px, 420, 17, 62, ["#b5391f", "#d79a3a", "#b5391f", "#8a5a2a", "#d79a3a"][i]);
      box(px + 4, 480, 9, 66 - i * 6, steel);
    }
    // Escuadra y prensas.
    box(742, 410, 20, 170, steel);
    box(742, 560, 120, 20, handle);
    for (const px of [884, 938]) {
      box(px, 400, 11, 190, "#6e675f");
      box(px - 22, 410, 52, 22, "#b5391f");
      box(px - 20, 520, 48, 20, "#b5391f");
    }
    x.restore();
  }
  // Estantes con latas de laca: los siete colores del juguete.
  const tin = (px: number, py: number, w: number, h: number, color: string): void => {
    box(px, py, w, h, "#cfc6b4");
    x.shadowColor = "transparent";
    box(px, py + h * 0.26, w, h * 0.54, color);
    box(px + w * 0.14, py, w * 0.12, h, "rgba(255,255,255,0.35)");
    shade(12, 14, 12);
  };
  for (const [sy, shift] of [[545, 0], [360, 3], [175, 5]]) {
    for (let i = 0; i < 11; i++) {
      if (rand() < 0.12) continue;
      const w = 50 + rand() * 16;
      const h = 62 + rand() * 40;
      tin(60 + i * 86, sy - h, w, h, LACQUER[(i + shift) % 7]);
    }
    box(0, sy, W, 20, "#8f5f33");
  }
  x.shadowColor = "transparent";
  // Penumbra: la ventana está a la izquierda y el rincón derecho se pierde.
  const g = x.createLinearGradient(0, 0, W, H * 0.4);
  g.addColorStop(0, "rgba(120,70,30,0.16)");
  g.addColorStop(1, "rgba(30,14,6,0.34)");
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);

  const small = document.createElement("canvas");
  const sx = small.getContext("2d")!;
  if ((x as { filter?: string }).filter !== undefined) {
    small.width = W;
    small.height = H;
    sx.drawImage(c, 0, 0);
    x.filter = "blur(7px)";
    x.drawImage(small, 0, 0);
    x.filter = "none";
    return finish(c);
  }
  // Safari viejo no tiene `filter`: dos pasadas de achicar y agrandar.
  x.imageSmoothingQuality = "high";
  for (const k of [0.14, 0.2]) {
    small.width = W * k;
    small.height = H * k;
    sx.imageSmoothingEnabled = true;
    sx.imageSmoothingQuality = "high";
    sx.drawImage(c, 0, 0, small.width, small.height);
    x.drawImage(small, 0, 0, W, H);
  }
  return finish(c);
}

function finish(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.MirroredRepeatWrapping;
  t.repeat.set(3, 1);
  t.offset.set(-1, 0);
  return t;
}

/** Ambiente para los reflejos de la laca y el bronce: cuarto cálido con una ventana. */
function environment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const room = new THREE.Scene();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(20, 14, 20), new THREE.MeshBasicMaterial({ color: "#5b3c22", side: THREE.BackSide }));
  room.add(wall);
  const glow = (w: number, h: number, k: number, color: string, pos: [number, number, number]): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  for (const dx of [-1.7, 1.7]) for (const dy of [0, 3.1]) glow(3, 2.8, 9, "#ffe7bd", [-7.5, 2 + dy, 4 + dx]);
  glow(9, 3, 1.5, "#ffcf92", [4, 6.5, 4]);
  glow(12, 12, 0.7, "#c98a4c", [0, -6.5, 2]);
  // Lo que reflejan hacia la cámara las caras de arriba (laca y bronce).
  glow(14, 5, 1.1, "#ffd9a0", [0, 4.2, -9]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(room, 0.03).texture;
  pmrem.dispose();
  room.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  return tex;
}

/** Viruta: cinta enrollada en espiral que se abre. */
function shavingGeometry(turns: number, width: number, r0: number): THREE.BufferGeometry {
  const n = 64;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * Math.PI * 2;
    const r = r0 * (0.35 + 0.65 * t);
    // Hélice abierta: cada vuelta avanza un poco más que el ancho de la cinta.
    for (const s of [0, 1]) pos.push((t * turns * 1.25 + s) * width, Math.sin(a) * r, Math.cos(a) * r);
    if (i < n) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export class Workshop {
  readonly group = new THREE.Group();
  readonly sun = new THREE.DirectionalLight("#ffdca8", 3.3);
  private readonly motes: THREE.Points;
  private readonly moteSeed: Float32Array;
  private time = 0;

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer, lowPower: boolean) {
    scene.background = new THREE.Color("#2c1a0d");
    scene.environment = environment(renderer);
    scene.environmentIntensity = 0.62;

    this.sun.position.set(-6.5, 10.5, 6.5);
    this.sun.target.position.set(0.3, 0.8, 0);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(lowPower ? 1024 : 2048);
    const cam = this.sun.shadow.camera;
    cam.left = -7;
    cam.right = 7;
    cam.top = 6;
    cam.bottom = -5;
    cam.near = 2;
    cam.far = 26;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = 4;
    const fill = new THREE.HemisphereLight("#ffe2b8", "#5a3417", 0.5);

    const benchGeo = new THREE.PlaneGeometry(90, 60);
    benchGeo.rotateX(-Math.PI / 2);
    const bench = new THREE.Mesh(benchGeo, woodMaterial({ light: "#b98f62", dark: "#8d6540", scale: 0.55, rings: 2.1, seed: 1.4, roughness: 0.72, planks: 3.7, sunlit: true }));
    bench.position.z = 0;
    bench.receiveShadow = true;

    const wall = new THREE.Mesh(new THREE.PlaneGeometry(102, 34), new THREE.MeshBasicMaterial({ map: wallTexture() }));
    wall.position.set(0, 10.6, -9);
    // Luz de la ventana sobre la pared: cae de izquierda a derecha y se pierde hacia arriba.
    const wash = document.createElement("canvas");
    wash.width = 128;
    wash.height = 64;
    const wx = wash.getContext("2d")!;
    const wg = wx.createRadialGradient(44, 50, 2, 52, 44, 62);
    wg.addColorStop(0, "rgba(255,190,110,0.20)");
    wg.addColorStop(0.3, "rgba(60,28,8,0.18)");
    wg.addColorStop(1, "rgba(24,11,4,0.86)");
    wx.fillStyle = wg;
    wx.fillRect(0, 0, 128, 64);
    const washMap = new THREE.CanvasTexture(wash);
    washMap.colorSpace = THREE.SRGBColorSpace;
    const wide = new THREE.Mesh(new THREE.PlaneGeometry(102, 34), new THREE.MeshBasicMaterial({ map: washMap, transparent: true, depthWrite: false }));
    wide.position.set(0, 10.6, -8.9);

    // Sombra de contacto: lo que el mapa de sombras no llega a cerrar bajo la base.
    const ao = document.createElement("canvas");
    ao.width = 256;
    ao.height = 128;
    const ax = ao.getContext("2d")!;
    ax.shadowColor = "#000";
    ax.shadowBlur = 26;
    ax.shadowOffsetX = 300;
    ax.fillRect(-300 + 36, 34, 184, 60);
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(12.6, 6.6),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ao), transparent: true, opacity: 0.8, depthWrite: false }),
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(0.12, 0.006, 0.08);

    this.group.add(this.sun, this.sun.target, fill, bench, wall, wide, contact);
    this.addDust();
    this.addTools();

    const count = lowPower ? 40 : 80;
    const pos = new Float32Array(count * 3);
    this.moteSeed = new Float32Array(count * 3);
    const rand = rng(99);
    for (let i = 0; i < count * 3; i++) this.moteSeed[i] = rand();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.motes = new THREE.Points(geo, new THREE.PointsMaterial({ color: "#ffe3ae", size: 0.055, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.motes.frustumCulled = false;
    this.group.add(this.motes);
    this.update(0);
    scene.add(this.group);
  }

  private addDust(): void {
    const rand = rng(7);
    const grain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.014, 0.035), new THREE.MeshStandardMaterial({ color: "#efcd94", roughness: 1 }), 460);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i < grain.count; i++) {
      // Amontonado contra la base y en dos montoncitos.
      const k = i % 3;
      const a = rand() * Math.PI * 2;
      const spread = Math.pow(rand(), 1.7);
      if (k === 0) v.set((rand() - 0.5) * 10.5, 0.01, 1.75 + spread * 2.4);
      else if (k === 1) v.set(-3.4 + Math.cos(a) * spread * 1.8, 0.01 + (1 - spread) * 0.05, 3.1 + Math.sin(a) * spread * 1);
      else v.set(5.5 + Math.cos(a) * spread * 1.6, 0.01 + (1 - spread) * 0.05, 1.2 + Math.sin(a) * spread * 1.4);
      e.set((rand() - 0.5) * 0.6, rand() * 6.3, (rand() - 0.5) * 0.6);
      s.setScalar(0.4 + rand() * 0.9);
      grain.setMatrixAt(i, m.compose(v, q.setFromEuler(e), s));
    }
    grain.receiveShadow = true;
    this.group.add(grain);

    const curlMat = new THREE.MeshStandardMaterial({ color: "#f0cf98", roughness: 0.65, side: THREE.DoubleSide });
    const curls: [number, number, number, number, number, number][] = [
      // x, z, giro, vueltas, ancho, radio
      [-3.5, 2.8, 0.5, 3.4, 0.2, 0.25],
      [-2.3, 3.5, 2.3, 2.6, 0.15, 0.17],
      [5.3, 1.7, 1.2, 3.6, 0.19, 0.23],
      [0.5, 3.0, -0.5, 2.4, 0.14, 0.15],
      [-5.6, 0.3, 1.9, 3.2, 0.17, 0.22],
    ];
    for (const [cx, cz, turn, n, w, r] of curls) {
      const curl = new THREE.Mesh(shavingGeometry(n, w, r), curlMat);
      curl.position.set(cx, r * 0.96, cz);
      curl.rotation.y = turn;
      curl.castShadow = curl.receiveShadow = true;
      this.group.add(curl);
    }
  }

  /** Lápiz de carpintero y formón, apoyados delante del juguete. */
  private addTools(): void {
    const pencil = new THREE.Group();
    const lead = new THREE.MeshStandardMaterial({ color: "#2b2826", roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.5, 6), new THREE.MeshStandardMaterial({ color: "#b5301c", roughness: 0.38 }));
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.12, 0.34, 6), new THREE.MeshStandardMaterial({ color: "#e6be86", roughness: 0.8 }));
    tip.position.y = 1.42;
    const point = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.12, 6), lead);
    point.position.y = 1.65;
    pencil.add(body, tip, point);
    pencil.rotation.set(Math.PI / 2, 0, -1.25);
    pencil.position.set(2.6, 0.105, 3.35);

    const chisel = new THREE.Group();
    const grip = new THREE.Mesh(
      new THREE.LatheGeometry([[0, 0], [0.16, 0.02], [0.19, 0.12], [0.17, 0.5], [0.2, 0.9], [0.15, 1.2], [0.11, 1.3], [0, 1.3]].map(([a, b]) => new THREE.Vector2(a, b)), 24),
      woodMaterial({ light: "#d9a15c", dark: "#8f5a28", scale: 1.2, rings: 4, seed: 5, roughness: 0.35 }),
    );
    const steel = new THREE.MeshStandardMaterial({ color: "#c9c5bd", metalness: 1, roughness: 0.3 });
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.3, 14), steel);
    neck.position.y = 1.42;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.35, 0.06), steel);
    blade.position.y = 2.2;
    chisel.add(grip, neck, blade);
    chisel.rotation.set(Math.PI / 2, 0, 0.95);
    chisel.position.set(-5.9, 0.19, 2.1);

    for (const g of [pencil, chisel]) {
      g.traverse((o) => {
        o.castShadow = o.receiveShadow = true;
      });
      this.group.add(g);
    }
  }

  update(dt: number): void {
    this.time += dt;
    const attr = this.motes.geometry.getAttribute("position") as THREE.BufferAttribute;
    const p = attr.array as Float32Array;
    for (let i = 0; i < p.length; i += 3) {
      const a = this.moteSeed[i];
      const b = this.moteSeed[i + 1];
      const c = this.moteSeed[i + 2];
      p[i] = -6.5 + a * 13 + Math.sin(this.time * (0.12 + b * 0.16) + c * 20) * 0.6;
      p[i + 1] = 0.4 + ((b * 7 + this.time * (0.05 + c * 0.07)) % 7);
      p[i + 2] = -2.5 + c * 6 + Math.cos(this.time * (0.1 + a * 0.13) + b * 20) * 0.5;
    }
    attr.needsUpdate = true;
  }

  setMotes(visible: boolean): void {
    this.motes.visible = visible;
  }
}
