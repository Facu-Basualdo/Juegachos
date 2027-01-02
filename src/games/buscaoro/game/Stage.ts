import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { DESCENT_TIME, HOOK_R, MINE_D, MINE_W, PIVOT_X, PIVOT_Y } from "./constants";
import type { Dig } from "./Dig";
import { glowTexture, lump, paint, rnd, smokeTexture, smooth } from "./geo";
import { ITEMS, moleDir, type Item, type ItemKind } from "./Mine";
import { Kit, Miner, SEATS, type LootKind, type MinerMood } from "./models";
import type { QualitySettings } from "./Loop";
import type { Rival } from "./Rivals";
import { buildCloud, buildCrystals, buildFossils, buildGround, buildHills, buildWall, skyMaterial, wallMaterial, type Cell } from "./world";

export interface Podium {
  name: string;
  seat: number;
  score: number;
  me: boolean;
}

interface Bit {
  p: THREE.Vector3;
  v: THREE.Vector3;
  life: number;
  max: number;
  size: number;
  g: number;
  spin: number;
  color: THREE.Color;
}

interface Flying {
  o: THREE.Object3D;
  t: number;
  from: THREE.Vector3;
  size: number;
  kind: ItemKind;
  loot: LootKind | null;
  v: number;
}

interface Placed {
  o: THREE.Object3D;
  to: THREE.Vector3;
  at: number;
  rot: number;
}

interface Frame {
  /** Unidades de mundo que entran de alto, y el punto del mundo en el centro. */
  h: number;
  x: number;
  y: number;
}

const FOV = 32;
const CAM_Y = 1.15;
/** Ancho del trazo de punteria: lo que barre el gancho de verdad. */
const AIM_W = HOOK_R * 2 + 0.06;
const MAX_BITS = 150;
const MAX_PUFFS = 26;
/** Mundo 3D: x centrado en la mina, y hacia arriba (la simulacion usa y hacia abajo). */
const wx = (x: number) => x - PIVOT_X;

export class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 140);
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  readonly kit: Kit;

  W = 1;
  H = 1;
  /** Pixeles por unidad en el plano del juego, y alto de la superficie en pantalla. */
  S = 1;
  sy = 0;
  portrait = false;
  cells: Cell[] = [];
  private rivalCount = 0;
  private wallDepth = 12;
  private wallWidth = 20;
  private play: Frame = { h: 13, x: 0, y: -4 };
  private frame: Frame = { h: 13, x: 0, y: -4 };

  private readonly earth = new THREE.Group();
  private readonly layers: THREE.Group[] = [];
  private readonly wallMat = wallMaterial();
  private readonly crystalMat = [
    new THREE.MeshStandardMaterial({ color: "#c9a2ff", emissive: "#7a3ff0", emissiveIntensity: 0.7, roughness: 0.12, flatShading: true }),
    // Rosados y no celestes: el celeste es solo de los diamantes, que se agarran.
    new THREE.MeshStandardMaterial({ color: "#ff8fbe", emissive: "#c22a7a", emissiveIntensity: 0.6, roughness: 0.2, flatShading: true }),
  ];
  private readonly boneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  private surface = new THREE.Group();
  private readonly sky: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly clouds: THREE.Mesh[] = [];

  private readonly spot = new THREE.SpotLight("#ffd79a", 900, 26, 0.17, 0.75, 1.7);
  private readonly blastLight = new THREE.PointLight("#ff9a3c", 0, 14, 1.8);
  private readonly key = new THREE.DirectionalLight("#ffb678", 1.35);
  private readonly beam: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly aim: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  private readonly rig: THREE.Group;
  private readonly drum: THREE.Object3D;
  private readonly pulley: THREE.Object3D;
  private readonly hook: THREE.Group;
  private readonly claws: THREE.Object3D[] = [];
  private readonly rope: THREE.Mesh;
  private readonly cable: THREE.Mesh;
  private readonly cart: THREE.Group;
  private readonly cartLoad = new THREE.Group();
  private loadCount = 0;
  private miner: Miner;
  private minerSeat = -1;
  private readonly glowTex = glowTexture();
  private readonly glows: THREE.InstancedMesh;
  private readonly glowMat: THREE.ShaderMaterial;

  /** Objeto 3D de cada cosa de la mina, por id. */
  private readonly nodes = new Map<number, THREE.Object3D>();
  private readonly sockets: THREE.InstancedMesh;
  private itemsOf: Item[] | null = null;
  private leavingNodes: THREE.Object3D[] = [];
  private held: THREE.Object3D | null = null;
  private heldId = -1;

  private readonly bits: Bit[] = [];
  private readonly bitMesh: THREE.InstancedMesh;
  private readonly puffs: Bit[] = [];
  private readonly puffMesh: THREE.InstancedMesh;
  private readonly puffLife: THREE.InstancedBufferAttribute;
  /** Fogonazo de la explosion: 1 al estallar, baja a 0. */
  private blastT = 0;
  private readonly bats: { o: THREE.Object3D; v: THREE.Vector3; t: number }[] = [];
  private flying: Flying[] = [];
  private pile: Placed[] = [];
  private pileT = 0;
  private readonly pileGroup = new THREE.Group();
  private readonly dropped: { o: THREE.Object3D; v: number; t: number }[] = [];

  private rivalNodes: { root: THREE.Group; miner: Miner; rope: THREE.Mesh; hook: THREE.Object3D; load: THREE.Object3D | null; key: string; k: number }[] = [];
  private podiumKey = "";
  private podiumNodes: { miner: Miner; mound: THREE.InstancedMesh; x: number; z: number; n: number; rank: number }[] = [];
  private readonly podiumGroup = new THREE.Group();

  private shake = 0;
  private mood: MinerMood = "calm";
  private moodT = 0;
  private crank = 0;
  private bump = 0;
  private sway = 0;
  private time = 0;

  private readonly m4 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v3 = new THREE.Vector3();
  private readonly s3 = new THREE.Vector3();
  private readonly e = new THREE.Euler();
  private readonly gold = new THREE.Color("#ff9f2b");
  private readonly aqua = new THREE.Color("#7ff4ff");

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.scene.environment = this.makeEnvironment("#3a2050", 1);
    this.scene.environmentIntensity = 0.6;
    this.kit = new Kit(this.makeEnvironment("#241022", 1.5));
    this.renderer.localClippingEnabled = true;
    // Nada de la tierra asoma por encima del pasto: al bajar de capa se tragaba al minero.
    const ground = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0.02)];
    for (const m of [this.wallMat, this.boneMat, ...this.crystalMat]) m.clippingPlanes = ground;
    this.scene.fog = new THREE.Fog("#e08a5a", 34, 90);

    // Luces: cielo frio de relleno, atardecer calido de costado y el farol, que es la mira.
    this.scene.add(new THREE.HemisphereLight("#a893ff", "#4a2548", 1.25));
    this.key.position.set(-9, 7, 14);
    this.scene.add(this.key);
    const front = new THREE.DirectionalLight("#fff0e0", 0.75);
    front.position.set(3, 3, 20);
    this.scene.add(front);
    this.spot.position.set(0, 1.3, 3.4);
    this.spot.castShadow = true;
    this.spot.shadow.mapSize.set(1024, 1024);
    this.spot.shadow.bias = -0.0006;
    this.spot.shadow.normalBias = 0.03;
    this.scene.add(this.spot, this.spot.target, this.blastLight);

    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), skyMaterial());
    this.sky.position.z = -60;
    this.scene.add(this.sky);
    const cloudMat = new THREE.MeshStandardMaterial({ color: "#ffd9c2", emissive: "#e07a5a", emissiveIntensity: 0.25, roughness: 1, fog: false });
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(buildCloud(20 + i * 3), cloudMat);
      this.clouds.push(c);
      this.scene.add(c);
    }

    this.scene.add(this.earth, this.surface, this.pileGroup, this.podiumGroup);

    // Haz del farol: cono de luz y linea de puntos.
    this.beam = new THREE.Mesh(beamGeometry(), beamMaterial());
    this.beam.renderOrder = 5;
    this.aim = new THREE.Mesh(new THREE.PlaneGeometry(AIM_W, 1).translate(0, -0.5, 0), aimMaterial());
    this.aim.renderOrder = 6;
    this.scene.add(this.beam, this.aim);

    this.rig = this.kit.rig();
    this.drum = this.rig.getObjectByName("drum")!;
    this.pulley = this.rig.getObjectByName("pulley")!;
    this.hook = this.kit.hook();
    this.hook.traverse((o) => {
      if (o.name.startsWith("claw")) this.claws.push(o);
    });
    const ropeMat = new THREE.MeshStandardMaterial({ color: "#f0cf94", roughness: 0.85 });
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 7).translate(0, -0.5, 0), ropeMat);
    this.cable = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 6).translate(0, -0.5, 0), ropeMat);
    this.cart = this.kit.cart();
    this.cart.position.set(2.85, 0.02, -0.3);
    this.cartLoad.position.set(0, 0.55, -0.02);
    this.cart.add(this.cartLoad);
    this.miner = new Miner(this.kit, SEATS[0], true);
    this.scene.add(this.rig, this.hook, this.rope, this.cable, this.cart, this.miner.root);

    this.sockets = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1, 20),
      new THREE.MeshBasicMaterial({ map: this.glowTex, color: "#0c0214", transparent: true, opacity: 1, depthWrite: false, clippingPlanes: ground }),
      40,
    );
    this.sockets.count = 0;
    this.sockets.frustumCulled = false;
    this.earth.add(this.sockets);

    this.glowMat = glowMaterial(this.glowTex);
    this.glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.glowMat, 90);
    this.glows.frustumCulled = false;
    this.glows.renderOrder = 4;
    this.glows.setColorAt(0, this.gold);
    this.scene.add(this.glows);

    this.bitMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.6, flatShading: true }), MAX_BITS);
    this.puffMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.6, 2.6), smokeMaterial(smokeTexture()), MAX_PUFFS);
    this.puffLife = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS), 1);
    this.puffMesh.geometry.setAttribute("life", this.puffLife);
    this.puffMesh.renderOrder = 7;
    for (const m of [this.bitMesh, this.puffMesh]) {
      m.count = 0;
      m.frustumCulled = false;
      m.setColorAt(0, this.gold);
      this.scene.add(m);
    }

    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.5, 1.05);
    // El brillo no necesita resolucion: a la mitad cuesta un cuarto y se ve igual.
    const size = this.bloom.setSize.bind(this.bloom);
    this.bloom.setSize = (w: number, h: number) => size(Math.max(2, w >> 1), Math.max(2, h >> 1));
    // Un reflejo puntual (la faceta de un diamante) no puede encandilar media pantalla.
    const hp = (this.bloom as unknown as { materialHighPassFilter: THREE.ShaderMaterial }).materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader.replace(/vec4 texel = texture2D\( tDiffuse, vUv \);/, "vec4 texel = min( texture2D( tDiffuse, vUv ), vec4( 2.4 ) );");
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  /** Entorno chico para los reflejos del oro: paredes berenjena y tres paneles de luz. */
  private makeEnvironment(walls: string, power: number): THREE.Texture {
    const s = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.BoxGeometry(20, 14, 20), new THREE.MeshBasicMaterial({ color: walls, side: THREE.BackSide }));
    s.add(room);
    const panel = (color: string, k: number, w: number, h: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k * power), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    panel("#ffe2ac", 9, 7, 5, -5, 6, 5);
    panel("#ffb060", 4, 4, 8, 8, 1, 4);
    panel("#9a7bff", 3, 5, 6, -8, -2, 3);
    panel("#ffd9a0", 2.5, 9, 2, 0, -5, 7);
    const pm = new THREE.PMREMGenerator(this.renderer);
    const t = pm.fromScene(s, 0.03).texture;
    pm.dispose();
    return t;
  }

  // ---------- Tamaño ----------

  /**
   * Aplica un escalon de calidad. Todos usan los mismos programas de GPU a proposito:
   * sacar el composer o `castShadow` recompila los materiales y congelaba la partida
   * dos segundos, justo en el equipo que necesitaba el alivio. Las sombras se apagan
   * con su intensidad y dejando de redibujar el mapa.
   */
  setQuality(q: QualitySettings): void {
    this.renderer.setPixelRatio(q.dpr);
    this.renderer.setSize(this.W, this.H);
    this.composer.setPixelRatio(q.dpr);
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      if (rt.samples === q.msaa) continue;
      rt.samples = q.msaa;
      rt.dispose();
    }
    this.composer.setSize(this.W, this.H);
    this.bloom.enabled = q.bloom;
    this.spot.shadow.intensity = q.shadows ? 1 : 0;
    this.spot.shadow.autoUpdate = q.shadows;
  }

  resize(q: QualitySettings, rivals = this.rivalCount): void {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const sameRoom = rivals === this.rivalCount && this.layers.length > 0;
    const wasPortrait = this.portrait;
    this.W = W;
    this.H = H;
    this.rivalCount = rivals;
    this.setQuality(q);

    this.portrait = H > W * 1.15;
    let units: number;
    if (this.portrait) {
      const extra = rivals > 0 ? 150 : 70;
      this.S = Math.min(W / (MINE_W + 0.7), (H - extra - 118) / 12.8);
      const spare = Math.max(0, H - this.S * 12.8 - 118 - extra);
      this.sy = this.S * 2.7 + 108 + spare * 0.42;
    } else {
      this.S = Math.min((H - 22) / 12.95, W / (MINE_W + 0.7));
      this.sy = this.S * 2.75 + 10;
    }
    units = H / this.S;
    this.play = { h: units, x: 0, y: this.sy / this.S - units / 2 };
    this.frame = { ...this.play };
    const depth = Math.max(MINE_D + 1.2, units - this.sy / this.S + 1.6);
    const width = Math.max(MINE_W + 3, W / this.S + 3);
    // La barra del navegador del celu cambia el alto a cada rato: si lo que hay todavia
    // cubre la pantalla, no se vuelve a tallar la pared (son 60 a 200 ms).
    const fits = this.wallDepth >= depth - 0.5 && this.wallDepth < depth + 2.5 && this.wallWidth >= width - 0.6 && this.wallWidth < width + 3;
    if (sameRoom && wasPortrait === this.portrait && fits) return;
    this.wallDepth = depth + 0.8;
    this.wallWidth = width + 0.6;
    this.layoutCells();
    this.buildWorld();
  }

  private layoutCells(): void {
    const n = this.rivalCount;
    this.cells = [];
    if (!n) return;
    if (this.portrait) {
      const top = -MINE_D - 0.95;
      const h = Math.max(2.4, this.wallDepth - 2.4 + top - 0.35);
      const w = Math.min(2.4, (this.W / this.S - 0.3) / n);
      for (let i = 0; i < n; i++) this.cells.push({ x: (i - (n - 1) / 2) * w, y: top, w: w - 0.16, h });
      return;
    }
    const side = (this.W / this.S - MINE_W - 1) / 2;
    const cols = n > 4 ? 2 : 1;
    const rows = Math.ceil(n / 2 / cols);
    const w = Math.min(2.7, (side - 0.3) / cols);
    const h = Math.min(4.6, (this.wallDepth - 3.1) / Math.max(2, rows));
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0;
      const k = i >> 1;
      const col = k % cols;
      const row = Math.floor(k / cols);
      const cx = MINE_W / 2 + 0.5 + side / 2 + (col - (cols - 1) / 2) * w;
      this.cells.push({ x: left ? -cx : cx, y: -0.85 - row * (h + 0.3), w: w - 0.25, h });
    }
  }

  private buildWorld(): void {
    for (const g of this.layers) {
      this.earth.remove(g);
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
    }
    this.layers.length = 0;
    const small = Math.min(this.W, this.H) < 500;
    for (let l = 0; l < 3; l++) {
      const g = new THREE.Group();
      const wall = new THREE.Mesh(buildWall(l, this.wallWidth, this.wallDepth + 1, this.cells, MINE_D, small ? 7 : 8.5), this.wallMat);
      wall.receiveShadow = true;
      g.add(wall);
      this.decorate(g, l);
      g.visible = l === 0;
      this.layers.push(g);
      this.earth.add(g);
    }
    this.scene.remove(this.surface);
    this.surface.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o.material !== this.kit.metal) (o.material as THREE.Material).dispose();
    });
    this.surface = new THREE.Group();
    const { ground, blades } = buildGround(this.wallWidth + 4);
    const gm = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
    gm.receiveShadow = true;
    this.surface.add(gm, blades);
    const rails = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.05, 0.06), this.kit.metal);
    paint(rails.geometry, "#6b6280");
    for (const z of [0.14, -0.8]) {
      const r = rails.clone();
      r.position.set(3.9, 0.03, z);
      this.surface.add(r);
    }
    for (const h of buildHills(Math.max(16, this.wallWidth))) this.surface.add(h);
    this.scene.add(this.surface);

    const far = (23 + 60) / 23;
    const vis = this.play.h * far * 1.7;
    this.sky.scale.set(Math.max(vis * (this.W / this.H), vis), vis * 0.62, 1);
    this.sky.position.y = CAM_Y + this.sky.scale.y * 0.36;
    const u = this.sky.material.uniforms;
    u.aspect.value = this.sky.scale.x / this.sky.scale.y;
    u.sun.value.set(0.5 + 2.6 / this.sky.scale.x, 0.14 + 5.2 / this.sky.scale.y);
    this.clouds.forEach((c, i) => {
      const w = this.wallWidth * 0.9;
      c.position.set(((i * 0.37 + 0.12) % 1) * w * 2 - w, 4.6 + ((i * 7) % 5) * (this.portrait ? 1.9 : 0.55), -26 - (i % 3) * 5);
      c.scale.setScalar(0.75 + (i % 3) * 0.28);
    });
    this.buildRivals();
    this.podiumKey = "";
  }

  /** Fosiles y cristales a los costados y al pie de cada capa. */
  private decorate(g: THREE.Group, l: number): void {
    const r = rnd(70 + l * 13);
    const side = this.wallWidth / 2 - 1.5;
    const free = (x: number, y: number) => !this.cells.some((c) => Math.abs(x - c.x) < c.w / 2 + 0.7 && y < c.y + 0.6 && y > c.y - c.h - 0.6);
    const spots: [number, number, number][] = [];
    if (side > MINE_W / 2 + 1.6) {
      const mid = (side + MINE_W / 2 + 0.4) / 2;
      spots.push([-mid, -3.2, 1.15], [mid, -5.6, 1.25], [-mid - 0.4, -8, 1.1], [mid + 0.3, -2, 0.9]);
    }
    if (this.portrait && !this.cells.length) spots.push([-2.7, -MINE_D - 1.8, 1], [2.6, -MINE_D - 1.9, 1.05]);
    spots.forEach(([x, y, s], i) => {
      if (!free(x, y)) return;
      const m = new THREE.Mesh(buildFossils(i + l), this.boneMat);
      m.position.set(x, y, 0.82);
      m.rotation.set(0, 0, (r() - 0.5) * 0.9);
      m.scale.setScalar(s);
      g.add(m);
    });
    if (l > 0) {
      const n = l === 2 ? 15 : 9;
      for (let i = 0; i < n; i++) {
        const s = i % 2 ? 1 : -1;
        const edge = i < n * 0.6;
        const x = s * (edge ? 5.45 + r() * 0.2 : 5.9 + r() * Math.max(0.2, side - 5.9));
        const y = -1.8 - r() * (this.wallDepth - 3);
        if (!free(x, y) && !edge) continue;
        const m = new THREE.Mesh(buildCrystals(i * 5 + l), this.crystalMat[l - 1]);
        m.position.set(x, y, edge ? 0.1 : 0.6);
        m.rotation.z = edge ? s * (0.9 + r() * 0.5) : (r() - 0.5) * 1.4;
        m.scale.setScalar(edge ? 0.32 + r() * 0.3 : 0.55 + r() * 0.6);
        g.add(m);
      }
    }
  }

  // ---------- Rivales ----------

  private buildRivals(): void {
    for (const r of this.rivalNodes) this.earthFixed.remove(r.root);
    this.rivalNodes = [];
    if (!this.earthFixed.parent) this.scene.add(this.earthFixed);
    const plank = new THREE.BoxGeometry(1, 0.09, 0.8);
    paint(plank, "#a8743c", 0.4);
    for (const c of this.cells) {
      const root = new THREE.Group();
      const k = Math.min(c.w * 0.4, c.h * 0.2);
      const floor = c.y - k * 2.45;
      const miner = new Miner(this.kit, "#ffffff", false);
      miner.root.scale.setScalar(k);
      miner.root.position.set(c.x - c.w * 0.16, floor + 0.05, 0.05);
      miner.root.rotation.y = 0.35;
      const board = new THREE.Mesh(plank, this.kit.matte);
      board.scale.set(c.w * 0.66, 1, 1);
      board.position.set(c.x - c.w * 0.17, floor, 0.05);
      const rope = new THREE.Mesh(this.rope.geometry, this.rope.material as THREE.Material);
      const hook = this.kit.hook();
      hook.scale.setScalar(Math.max(0.5, k * 0.7));
      root.add(miner.root, board, rope, hook);
      this.earthFixed.add(root);
      this.rivalNodes.push({ root, miner, rope, hook, load: null, key: "", k });
    }
  }
  /** Lo que queda quieto cuando la mina baja (los nichos de los demas). */
  private readonly earthFixed = new THREE.Group();

  private drawRivals(rivals: Rival[]): void {
    const n = Math.min(rivals.length, this.rivalNodes.length);
    for (let i = 0; i < n; i++) {
      const r = rivals[i];
      const node = this.rivalNodes[i];
      const c = this.cells[i];
      const color = SEATS[r.seat % SEATS.length];
      if (node.key !== color) {
        node.key = color;
        node.miner.setColor(color);
      }
      node.miner.pose(r.finished && r.mood === "calm" ? "happy" : r.mood, r.crank, 0.4, this.time + i * 1.3);
      const top = c.y - 0.12;
      const x = c.x + c.w * 0.27;
      const len = 0.35 + (c.h - 1.15) * r.depth * (2 - r.depth);
      node.rope.position.set(x, top, 0.25);
      node.rope.scale.set(0.7, len, 0.7);
      node.hook.position.set(x, top - len, 0.25);
      const want = r.kind && r.t >= r.down ? `${r.kind}:${r.v}` : r.popT > 0.7 && r.loot ? `loot:${r.loot}` : "";
      if ((node.load?.name ?? "") !== want) {
        if (node.load) node.root.remove(node.load);
        node.load = null;
        if (want) {
          node.load = want.startsWith("loot:") ? this.kit.loot(want.slice(5) as LootKind) : this.kit.item(r.kind!, r.v);
          node.load.name = want;
          node.load.scale.setScalar(Math.min(c.w * 0.24, r.kind ? 0.25 + ITEMS[r.kind].r * 0.45 : 0.4));
          node.root.add(node.load);
        }
      }
      if (node.load) node.load.position.set(x, top - len - 0.2 - node.load.scale.x * 0.75, 0.3);
    }
  }

  // ---------- Partida ----------

  reset(): void {
    this.bits.length = 0;
    this.puffs.length = 0;
    for (const f of this.flying) this.scene.remove(f.o);
    this.flying = [];
    for (const b of this.bats) this.scene.remove(b.o);
    this.bats.length = 0;
    for (const d of this.dropped) this.scene.remove(d.o);
    this.dropped.length = 0;
    this.cartLoad.clear();
    this.loadCount = 0;
    this.pile = [];
    this.pileGroup.clear();
    this.podiumGroup.clear();
    this.podiumNodes = [];
    this.podiumKey = "";
    this.shake = 0;
    this.mood = "calm";
    this.moodT = 0;
    this.itemsOf = null;
    this.frame = { ...this.play };
  }

  /** Compila materiales y arma todos los modelos antes de jugar, asi nada traba despues. */
  warm(): void {
    const g = new THREE.Group();
    for (const k of Object.keys(ITEMS) as ItemKind[]) for (let v = 0; v < 3; v++) g.add(this.kit.item(k, v));
    for (const k of ["plata", "joya", "media", "sanguche", "murcielagos"] as const) g.add(this.kit.loot(k));
    g.scale.setScalar(0.001);
    g.position.set(0, -2, -0.4);
    this.scene.add(g);
    for (const l of this.layers) l.visible = true;
    this.draw0();
    this.layers.forEach((l, i) => (l.visible = i === 0));
    this.scene.remove(g);
  }

  private syncItems(dig: Dig): void {
    if (this.itemsOf === dig.items) return;
    for (const o of this.leavingNodes) this.earth.remove(o);
    this.leavingNodes = [];
    for (const o of this.nodes.values()) {
      if (dig.state === "descend") this.leavingNodes.push(o);
      else this.earth.remove(o);
    }
    this.nodes.clear();
    this.itemsOf = dig.items;
    let n = 0;
    for (const it of dig.items) {
      if (it.taken) continue;
      const o = this.kit.item(it.kind, it.v);
      const r = ITEMS[it.kind].r;
      o.scale.setScalar(r);
      o.position.set(wx(it.x), -it.y, 0);
      // De costado apenas: se ve el volumen sin perder la silueta.
      if (it.kind.startsWith("pep") || it.kind.startsWith("pie") || it.kind === "pedron") o.rotation.set(it.rot, it.rot * 5 + it.id, it.rot * 7);
      else o.rotation.set(it.rot * 0.3, it.rot * 0.7, -it.rot);
      this.earth.add(o);
      this.nodes.set(it.id, o);
      if (n < 40) {
        const s = it.kind === "topo" ? 0 : r * 2.3;
        this.m4.compose(this.v3.set(wx(it.x), -it.y, -0.16), this.q.identity(), this.s3.set(s, s, s));
        this.sockets.setMatrixAt(n++, this.m4);
      }
    }
    for (const it of dig.items) {
      if (it.kind !== "topo" || n >= 40) continue;
      this.m4.compose(this.v3.set(0, -it.y, -0.12), this.q.identity(), this.s3.set(6.2, ITEMS.topo.r * 2.6, 1));
      this.sockets.setMatrixAt(n++, this.m4);
    }
    this.sockets.count = n;
    this.sockets.instanceMatrix.needsUpdate = true;
  }

  // ---------- Efectos ----------

  private burst(x: number, y: number, z: number, n: number, colors: string[], speed: number, size: number, g = 11): void {
    for (let i = 0; i < n && this.bits.length < MAX_BITS; i++) {
      const a = Math.random() * 6.283;
      const u = Math.random();
      const v = speed * (0.35 + Math.random() * 0.65);
      const max = 0.45 + Math.random() * 0.55;
      this.bits.push({
        p: new THREE.Vector3(x, y, z),
        v: new THREE.Vector3(Math.cos(a) * v * (1 - u * 0.4), Math.sin(a) * v + speed * 0.3, u * v * 0.8),
        life: max, max, size: size * (0.5 + Math.random()), g, spin: Math.random() * 9, color: new THREE.Color(colors[i % colors.length]),
      });
    }
  }

  private smoke(x: number, y: number, n: number, color: string, speed: number, size: number): void {
    for (let i = 0; i < n && this.puffs.length < MAX_PUFFS; i++) {
      const a = (i / n) * 6.283 + Math.random();
      const max = 0.7 + Math.random() * 0.6;
      const c = new THREE.Color(color).multiplyScalar(0.7 + Math.random() * 0.6);
      this.puffs.push({
        p: new THREE.Vector3(x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3, 0.6),
        v: new THREE.Vector3(Math.cos(a) * speed, Math.sin(a) * speed + 0.8, Math.random() * 1.2),
        life: max, max, size: size * (0.6 + Math.random() * 0.7), g: -1.2, spin: Math.random() * 6.28, color: c,
      });
    }
  }

  onHit(item: Item, x: number, y: number): void {
    const w = 1 - ITEMS[item.kind].reel / 12;
    const px = wx(x);
    this.burst(px, -y, 0.2, 12, ["#a5613f", "#6e3a63", "#8a4a55"], 4.6, 0.075);
    if (item.kind.startsWith("pep")) this.burst(px, -y, 0.3, 14, ["#ffc23a", "#ffe79a"], 5.5, 0.06);
    if (item.kind === "diamante" || item.kind === "topo") this.burst(px, -y, 0.3, 14, ["#9ff8f4", "#ffffff"], 5.5, 0.055);
    this.smoke(px, -y - 0.1, 3, "#7a5262", 1.5, 0.26);
    this.shake = Math.max(this.shake, w * 0.09);
  }

  onMiss(x: number, y: number): void {
    this.burst(wx(x), -y, 0.2, 10, ["#8a4a55", "#54305f"], 3.8, 0.07);
    this.smoke(wx(x), -y, 3, "#6e4a60", 1, 0.26);
  }

  onBlast(item: Item, lost: Item[]): void {
    const x = wx(item.x);
    this.shake = 0.42;
    this.blastLight.position.set(x, -item.y, 3.4);
    this.blastLight.intensity = 260;
    this.blastT = 1;
    this.blastAt.set(x, -item.y, 1.1);
    this.burst(x, -item.y, 0.4, 46, ["#ffd488", "#ff9a2e", "#e2402c", "#5a3560"], 11, 0.1, 12);
    this.smoke(x, -item.y, 9, "#ff8a3a", 2.2, 0.75);
    this.smoke(x, -item.y, 14, "#5a4260", 4.2, 0.95);
    for (const it of lost) this.burst(wx(it.x), -it.y, 0.3, 6, ["#ffc23a", "#8f83a3"], 5, 0.1);
    this.setMood("soot", 1.7);
  }

  onRelease(item: Item, x: number, y: number): void {
    const o = this.kit.item(item.kind, item.v);
    o.scale.setScalar(ITEMS[item.kind].r);
    o.position.set(wx(x), -y - ITEMS[item.kind].r, 0.5);
    this.scene.add(o);
    this.dropped.push({ o, v: 0, t: 0 });
  }

  onScore(item: Item, value: number, loot: LootKind | null): void {
    const good = value >= 50;
    if (loot === "murcielagos") {
      for (let i = 0; i < 7; i++) {
        const o = this.kit.loot("murcielagos");
        o.scale.setScalar(0.3);
        o.position.set(0, 0.2, 0.7);
        this.scene.add(o);
        this.bats.push({ o, v: new THREE.Vector3((Math.random() - 0.5) * 8, 2 + Math.random() * 4, Math.random() * 3), t: Math.random() * 3 });
      }
    }
    const show = loot && loot !== "nada" && loot !== "murcielagos" ? loot : null;
    const size = Math.min(0.62, 0.22 + ITEMS[item.kind].r * 0.42);
    const o = show ? this.kit.loot(show) : this.kit.item(item.kind, item.v);
    o.scale.setScalar(size);
    this.scene.add(o);
    this.flying.push({ o, t: 0, from: new THREE.Vector3(0, -0.1, 0.4), size, kind: item.kind, loot: show, v: item.v });
    if (good) this.burst(0, 0.2, 0.5, value >= 300 ? 26 : 10, ["#ffc23a", "#ffe79a", "#ffffff"], value >= 300 ? 6.5 : 4.5, 0.055, 9);
    this.setMood(loot === "murcielagos" ? "soot" : good ? "happy" : "sad", value >= 300 ? 1.1 : 0.7);
  }

  setMood(m: MinerMood, secs: number): void {
    this.mood = m;
    this.moodT = secs;
  }

  // ---------- Final solo: la pila ----------

  buildPile(haul: { item: Item; loot: LootKind | null }[], score: number): void {
    const r = rnd(5);
    // Un monton de pepitas del tamaño de lo que ganaste, y arriba las cosas que sacaste.
    const n = score > 0 ? Math.round(Math.min(150, 14 + score / 50)) : 0;
    const top = Math.min(this.portrait ? 3.3 : 4.1, 0.9 + Math.sqrt(score) * 0.036) * (n ? 1 : 0);
    const wide = this.portrait ? 1.9 : 2.5;
    const cx = this.endX;
    const mound = new THREE.InstancedMesh(smooth(lump(3, 2, 0.42, 1.5, 1.05, 0.92, 0.95)), this.kit.gold, Math.max(1, n));
    for (let i = 0; i < n; i++) {
      const k = (i / n) ** 1.2;
      const a = i * 2.399;
      const rad = wide * (1 - k) * (0.72 + r() * 0.3);
      const s = 0.2 + r() * 0.16;
      this.m4.compose(this.v3.set(cx + Math.cos(a) * rad, k * top + s * 0.4, -1.9 + Math.abs(Math.sin(a)) * rad * 0.7), this.q.setFromEuler(this.e.set(r() * 6, r() * 6, 0)), this.s3.setScalar(s));
      mound.setMatrixAt(i, this.m4);
    }
    mound.count = 0;
    mound.frustumCulled = false;
    this.pileMound = mound;
    this.pileCount = n;
    this.pileGroup.add(mound);
    this.pile = haul.map(({ item, loot }, i) => {
      const size = Math.min(0.74, ITEMS[item.kind].r) * 1.05;
      // Apoyadas en la ladera de adelante, de abajo hacia arriba, alternando lados.
      const k = haul.length > 1 ? i / (haul.length - 1) : 0.5;
      const side = ((i * 0.618) % 1) * 2 - 1;
      const half = wide * (1 - k * 0.8);
      const x = side * half * 0.95;
      const y = n ? Math.max(size * 0.8, k * top * 0.98 + size * 0.35 - Math.abs(side) * 0.3) : size * 0.8;
      const show = loot && loot !== "nada" && loot !== "murcielagos" ? loot : null;
      const o = show ? this.kit.loot(show) : this.kit.item(item.kind, item.v);
      o.scale.setScalar(size);
      o.visible = false;
      this.pileGroup.add(o);
      return { o, to: new THREE.Vector3(cx + x, y, -1.5 + (1 - k) * wide * 0.62 * Math.sqrt(1 - side * side)), at: 0.5 + i * Math.min(0.12, 2 / Math.max(1, haul.length)), rot: (r() - 0.5) * 1.2 };
    });
    this.pileT = 0;
  }
  private pileMound: THREE.InstancedMesh | null = null;
  private pileCount = 0;

  /** Completa la pila de una (el jugador toco la pantalla). */
  rushPile(): void {
    this.pileT = 99;
  }

  /**
   * Encuadre del final: el minero y su monton (de -5.7 a 2 en x, unas 5.4 de alto) tienen
   * que entrar enteros en el lugar que deja libre el cartel de resultado.
   */
  private endFrame(): Frame {
    const card = document.querySelector<HTMLElement>(".overlay.is-end:not(.hidden) .overlay__card")?.getBoundingClientRect();
    if (this.portrait) {
      const free = Math.max(this.H * 0.3, this.H - (card ? card.bottom : 60 + this.H * 0.4) - 14);
      const ppu = Math.min(this.W / 6.3, (free * 0.86) / 5.2);
      const h = this.H / ppu;
      return { h, x: 0, y: h / 2 - (free * 0.12) / ppu - 0.5 };
    }
    const free = card ? card.left - 14 : this.W * 0.6;
    const ppu = Math.min(free / 8, this.H / 7.4);
    const h = this.H / ppu;
    return { h, x: -1.85 + (this.W / 2 - free / 2 - 7) / ppu, y: h / 2 - 1.1 };
  }

  /** Donde arranca la escena del final, en x (en apaisado el cartel va a la derecha). */
  private get endX(): number {
    return this.portrait ? 0.85 : -0.7;
  }

  get landed(): number {
    let n = 0;
    for (const p of this.pile) if (this.pileT > p.at + 0.32) n++;
    return n;
  }

  get pileDone(): boolean {
    return this.pileT > 0.9 && this.pile.every((p) => this.pileT > p.at + 0.5);
  }

  // ---------- Final de sala: cada uno arriba de su montaña ----------

  private setupPodium(list: Podium[]): void {
    this.podiumGroup.clear();
    this.podiumNodes = [];
    const n = list.length;
    const cell = this.podiumCell(n);
    const best = Math.max(1, ...list.map((p) => p.score));
    const order = [...list].sort((a, b) => a.score - b.score);
    const nug = smooth(lump(3, 2, 0.42, 1.5, 1.05, 0.92, 0.95));
    list.forEach((p, i) => {
      const x = (i - (n - 1) / 2) * cell;
      const z = -1.6;
      const max = Math.round((16 + 74 * (p.score / best)) * (this.portrait ? 1.6 : 1));
      const count = p.score > 0 ? max : 0;
      const mound = new THREE.InstancedMesh(nug, this.kit.gold, Math.max(1, count));
      const r = rnd(40 + i * 7);
      const R = cell * 0.46;
      const hgt = this.podiumHeight(p.score, best, cell);
      for (let q = 0; q < count; q++) {
        // Cono relleno por fuera, de abajo hacia arriba.
        const k = Math.pow(q / Math.max(1, count), 1.25);
        const a = q * 2.399;
        const rad = R * (1 - k) * (0.75 + r() * 0.3);
        const s = 0.2 * Math.min(1.25, cell / 1.6) * (0.75 + r() * 0.6);
        this.m4.compose(this.v3.set(x + Math.cos(a) * rad, k * hgt + s * 0.4, z + Math.abs(Math.sin(a)) * rad * 0.9), this.q.setFromEuler(this.e.set(r() * 6, r() * 6, 0)), this.s3.setScalar(s));
        mound.setMatrixAt(q, this.m4);
      }
      mound.count = 0;
      mound.frustumCulled = false;
      const miner = new Miner(this.kit, SEATS[p.seat % SEATS.length], false);
      miner.root.scale.setScalar(Math.min(1.15, cell * 0.46));
      this.podiumGroup.add(mound, miner.root);
      this.podiumNodes.push({ miner, mound, x, z, n: count, rank: order.indexOf(p) });
    });
  }

  private podiumHeight(score: number, best: number, cell: number): number {
    return (score / best) * (this.portrait ? Math.min(7, cell * 4.6) : Math.min(4.2, cell * 2.4));
  }

  private podiumCell(n: number): number {
    return Math.min(2.7, (this.podiumFrame(n).h * (this.W / this.H) - 0.4) / n);
  }

  private podiumFrame(n: number): Frame {
    // En pantallas bajas se aleja: el boton del menu no puede tapar al primero de la fila.
    const h = this.portrait ? Math.max(12.5, (n * 1.2 + 0.4) / (this.W / this.H)) : 9 * (1 + 46 / this.H);
    return { h, x: 0, y: h * 0.36 };
  }

  /** Avance 0-1 de cada montaña (los de menos puntaje terminan antes). */
  podiumProgress(rank: number, t: number): number {
    return ease(Math.min(1, Math.max(0, (t - 0.6) / (1 + rank * 0.28))));
  }

  // ---------- Coordenadas de pantalla (para los textos del HUD) ----------

  /** Pixel de un punto del mundo segun el encuadre actual. */
  project(x: number, y: number, z = 0): { x: number; y: number } {
    this.v3.set(x, y, z).project(this.camera);
    return { x: (this.v3.x * 0.5 + 0.5) * this.W, y: (-this.v3.y * 0.5 + 0.5) * this.H };
  }

  /** Donde salta el "+$350": al lado del minero, nunca encima de su cara. */
  popAt(): { x: number; y: number } {
    return this.portrait ? this.project(-0.1, 3.1) : this.project(0.72, 1.2);
  }

  /** Donde va el nombre de cada uno en la fila del final. */
  podiumLabel(i: number): { x: number; top: number; bottom: number; w: number } {
    const node = this.podiumNodes[i];
    if (!node) return { x: 0, top: 0, bottom: 0, w: 0 };
    const s = node.miner.root.scale.x;
    const a = this.project(node.x, node.miner.root.position.y + s * 2.5, node.z);
    const b = this.project(node.x, 0, 0.6);
    const w = this.project(node.x + 1, 0, node.z).x - this.project(node.x, 0, node.z).x;
    return { x: a.x, top: a.y, bottom: b.y, w: w * s * 2.2 };
  }

  // ---------- Cuadro ----------

  draw(o: {
    dig: Dig;
    rope: number;
    angle: number;
    time: number;
    dt: number;
    seat: number;
    rivals: Rival[];
    mode: "play" | "pile" | "podium";
    podium: Podium[];
    podiumT: number;
  }): void {
    const { dig, dt } = o;
    this.time = o.time;
    if (this.minerSeat !== o.seat) {
      this.minerSeat = o.seat;
      this.miner.setColor(SEATS[o.seat % SEATS.length]);
    }
    const playing = o.mode === "play";
    this.moveCamera(o, dt);

    // Tierra: al bajar, la capa vieja sube y entra la nueva por abajo.
    this.syncItems(dig);
    const k = dig.state === "descend" ? ease(Math.min(1, dig.stateT / DESCENT_TIME)) : 1;
    const D = this.wallDepth;
    this.earth.position.y = (k - 1) * D;
    this.layers.forEach((g, i) => {
      g.visible = i === dig.layer || (k < 1 && i === dig.layer - 1);
      g.position.y = i === dig.layer ? 0 : D;
    });
    for (const n of this.leavingNodes) {
      if (n.userData.lift === undefined) {
        n.userData.lift = n.scale.y;
        n.position.y += D;
      }
      const r = n.userData.lift as number;
      const y = n.position.y + this.earth.position.y;
      const s = r * Math.min(1, Math.max(0.001, (-0.25 - y) / (r + 0.5)));
      n.visible = y < -0.3;
      n.scale.set(s, s, n.scale.z < 0 ? -s : s);
    }
    if (k >= 1 && this.leavingNodes.length) {
      for (const n of this.leavingNodes) this.earth.remove(n);
      this.leavingNodes = [];
    }

    this.updateItems(dig, o);
    this.updateRig(dig, o, playing);
    if (this.rivalNodes.length) this.drawRivals(o.rivals);
    this.earthFixed.visible = playing;
    this.updateFx(dt);
    this.updateEnd(o);
    this.sky.material.uniforms.time.value = this.time;
    this.clouds.forEach((c, i) => {
      c.position.x += dt * (0.1 + (i % 3) * 0.05);
      if (c.position.x > this.wallWidth) c.position.x = -this.wallWidth;
    });
    this.draw0();
  }

  private draw0(): void {
    this.composer.render();
  }

  private moveCamera(o: { mode: string; podium: Podium[]; angle: number; dig: Dig }, dt: number): void {
    let to = this.play;
    if (o.mode === "pile") {
      to = this.endFrame();
    } else if (o.mode === "podium") to = this.podiumFrame(o.podium.length);
    const e = 1 - Math.exp(-(o.mode === "play" ? 40 : 4.5) * dt);
    const f = this.frame;
    f.h += (to.h - f.h) * e;
    f.x += (to.x - f.x) * e;
    f.y += (to.y - f.y) * e;
    this.shake *= Math.exp(-7 * dt);
    this.sway += ((o.mode === "play" ? Math.sin(o.angle) * 0.9 : Math.sin(this.time * 0.4) * 0.7) - this.sway) * (1 - Math.exp(-2.2 * dt));

    // Camara descentrada (como una foto de arquitectura): el plano z = 0 queda siempre
    // derecho y a escala, y el balanceo solo se nota en la profundidad.
    const t = Math.tan((FOV * Math.PI) / 360);
    const d = f.h / 2 / t;
    const camY = o.mode === "play" ? CAM_Y : Math.max(CAM_Y, f.h * 0.2);
    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    this.camera.aspect = this.W / this.H;
    this.camera.position.set(f.x + this.sway, camY, d);
    this.camera.updateProjectionMatrix();
    const pe = this.camera.projectionMatrix.elements;
    pe[8] = (-(this.sway + sx) / d) * pe[0];
    pe[9] = ((f.y - camY + sy) / d) * pe[5];
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
  }

  private updateItems(dig: Dig, o: { angle: number; rope: number }): void {
    let n = 0;
    const put = (x: number, y: number, z: number, s: number, c: THREE.Color, k: number) => {
      if (n >= 90) return;
      this.m4.compose(this.v3.set(x, y, z), this.q.identity(), this.s3.set(s, s, s));
      this.glows.setMatrixAt(n, this.m4);
      this.glows.setColorAt(n, this.tmp.copy(c).multiplyScalar(k));
      n++;
    };
    const ey = this.earth.position.y;
    for (const it of dig.items) {
      const node = this.nodes.get(it.id);
      if (!node) continue;
      if (it.taken) {
        this.earth.remove(node);
        this.nodes.delete(it.id);
        continue;
      }
      const r = ITEMS[it.kind].r;
      if (it.kind === "topo") {
        const x = dig.itemX(it);
        const dir = moleDir(it, dig.layerT);
        node.position.set(wx(x), -it.y + Math.abs(Math.sin(this.time * 9 + it.id)) * 0.05, 0.12);
        node.rotation.set(0, dir > 0 ? -0.25 : Math.PI + 0.25, Math.sin(this.time * 9 + it.id) * 0.06);
        node.scale.set(r, r, dir > 0 ? r : -r);
        put(wx(x) + dir * 0.15, -it.y - 0.15 + ey, 0.6, 1.3, this.aqua, 0.5);
        continue;
      }
      const tw = Math.max(0, Math.sin(this.time * 1.7 + it.id * 2.1)) ** 14;
      if (it.kind.startsWith("pep")) {
        put(node.position.x, node.position.y + ey, -0.05, r * 4.3, this.gold, 0.34);
        if (tw > 0.05) put(node.position.x - r * 0.35, node.position.y + r * 0.4 + ey, r + 0.1, r * 1.5 * tw, this.white, 1.4 * tw);
      } else if (it.kind === "diamante") {
        node.rotation.y = this.time * 0.9 + it.id;
        put(node.position.x, node.position.y + ey, 0.2, r * 4.6, this.aqua, 0.5);
        put(node.position.x - 0.08, node.position.y + 0.12 + ey, 0.5, r * 2 * tw, this.white, 1.6 * tw);
      } else if (it.kind === "barril") {
        const f = 0.7 + 0.5 * Math.sin(this.time * 21 + it.id) * Math.sin(this.time * 13);
        const c = Math.cos(node.rotation.z);
        const s = Math.sin(node.rotation.z);
        put(node.position.x + (0.32 * c - 1.16 * s) * r, node.position.y + (0.32 * s + 1.16 * c) * r + ey, 0.25, 0.75 * f, this.fire, 1.5);
      }
    }
    // Fogonazo: bola blanca que se abre y se vuelve naranja.
    if (this.blastT > 0.02) {
      const k = this.blastT;
      const b = this.blastAt;
      put(b.x, b.y, b.z, 9 * (1.25 - k * 0.5), this.fire, k * 1.1);
      put(b.x, b.y, b.z + 0.1, 5.5 * (1.3 - k * 0.6), this.white, k * k * 2.2);
    }
    // Farol del casco.
    this.miner.lamp.getWorldPosition(this.v3);
    const lp = this.v3.clone();
    put(lp.x, lp.y, lp.z + 0.1, 1.5, this.lampGlow, 0.8);
    // Lo que cuelga del gancho.
    const held = dig.held;
    if ((held?.id ?? -1) !== this.heldId) {
      if (this.held) this.scene.remove(this.held);
      this.held = null;
      this.heldId = held?.id ?? -1;
      if (held) {
        this.held = this.kit.item(held.kind, held.v);
        this.held.scale.setScalar(ITEMS[held.kind].r);
        this.scene.add(this.held);
      }
    }
    if (held && this.held) {
      const r = ITEMS[held.kind].r;
      const heavy = Math.max(0, 1 - ITEMS[held.kind].reel / 6);
      const d = o.rope + r * 0.82 + 0.16;
      const wob = heavy * Math.sin(this.time * 38) * 0.02;
      this.held.position.set(Math.sin(o.angle) * d + wob, 0.7 - Math.cos(o.angle) * d, 0.25);
      this.held.rotation.set(0, held.kind === "topo" ? Math.sin(this.time * 14) * 0.5 : 0.25, o.angle + wob * 2 + (held.kind === "topo" ? Math.sin(this.time * 22) * 0.16 : 0));
      if (ITEMS[held.kind].value >= 50) put(this.held.position.x, this.held.position.y, 0.1, r * 4, held.kind === "diamante" || held.kind === "topo" ? this.aqua : this.gold, 0.45);
      if (heavy > 0 && Math.random() < heavy * 0.3) this.burst(this.held.position.x, this.held.position.y - r * 0.5, 0.3, 1, ["#8a4a55", "#6e3a63"], 1.2, 0.05);
    }
    this.glows.count = n;
    this.glows.instanceMatrix.needsUpdate = true;
    if (this.glows.instanceColor) this.glows.instanceColor.needsUpdate = true;
  }
  private readonly tmp = new THREE.Color();
  private readonly blastAt = new THREE.Vector3();
  private readonly white = new THREE.Color("#fffbe8");
  private readonly fire = new THREE.Color("#ff9a2e");
  private readonly lampGlow = new THREE.Color("#ffd68a");

  private updateRig(dig: Dig, o: { rope: number; angle: number; dt: number; mode: string }, playing: boolean): void {
    const { dt, angle } = o;
    const held = dig.held;
    const hauling = dig.state === "back" && playing;
    if (hauling) this.crank += dt * (held ? 2 + ITEMS[held.kind].reel * 1.1 : 13);
    else if (dig.state === "out" && playing) this.crank -= dt * 16;
    this.drum.rotation.z = -this.crank;
    this.pulley.rotation.z = -this.crank * 1.6;
    if (this.moodT > 0) this.moodT -= dt;
    if (playing) {
      const mood: MinerMood = this.moodT > 0 ? this.mood : hauling && held && ITEMS[held.kind].reel < 5 ? "strain" : "calm";
      this.miner.root.position.set(-1.82, 0.02, -0.62);
      this.miner.root.rotation.y = 0.26;
      this.miner.root.scale.setScalar(1.12);
      this.miner.pose(mood, -this.crank, Math.max(-1, Math.min(1, angle)), this.time);
    }
    const show = playing;
    for (const m of [this.hook, this.rope, this.cable, this.beam, this.aim, this.rig, this.cart]) m.visible = show;
    if (!show) {
      this.spot.intensity += (0 - this.spot.intensity) * (1 - Math.exp(-5 * dt));
      return;
    }

    const heavy = hauling && held ? Math.max(0, 1 - ITEMS[held.kind].reel / 6) : 0;
    const wob = heavy * Math.sin(this.time * 38) * 0.02;
    const px = 0;
    const py = -PIVOT_Y;
    this.rope.position.set(px, py, 0.25);
    this.rope.rotation.z = angle + wob * 0.3;
    this.rope.scale.y = o.rope;
    this.hook.position.set(Math.sin(angle) * o.rope + wob, py - Math.cos(angle) * o.rope, 0.25);
    this.hook.rotation.z = angle;
    const open = dig.state === "out" ? 0.5 : held ? 0.1 : dig.state === "back" ? -0.05 : 0.2;
    for (const c of this.claws) c.rotation.z += (open - c.rotation.z) * (1 - Math.exp(-22 * dt));
    // Cable del torno a la polea.
    const dx = -0.86;
    const dy = 0.95;
    this.v3.set(px - dx, py + 0.12 - dy, 0.45);
    this.cable.position.set(dx, dy, -0.45);
    this.cable.scale.y = this.v3.length();
    this.cable.quaternion.setFromUnitVectors(this.s3.set(0, -1, 0), this.v3.normalize());

    // Farol: luz de verdad, cono de aire iluminado y linea de puntos.
    const swinging = dig.state === "swing";
    const lit = dig.state === "descend" || dig.state === "stun" ? 0 : swinging ? 1 : 0.7;
    this.spot.position.set(0, 1.5, 4.4);
    this.spot.target.position.set(Math.sin(angle) * 7.6, py - Math.cos(angle) * 7.6, 0);
    this.spot.intensity += (lit * 520 - this.spot.intensity) * (1 - Math.exp(-14 * dt));
    const b = this.beam.material.uniforms.k;
    b.value += (lit * 0.34 - b.value) * (1 - Math.exp(-14 * dt));
    this.beam.position.set(px, py, 0.5);
    this.beam.rotation.z = angle;
    this.beam.scale.set(1, 11, 1);
    const a = this.aim.material.uniforms.k;
    a.value += ((swinging ? 0.85 : 0) - a.value) * (1 - Math.exp(-20 * dt));
    this.aim.position.set(px + Math.sin(angle) * 1.55, py - Math.cos(angle) * 1.55, 0.7);
    this.aim.rotation.z = angle;
    this.aim.scale.y = 9.6;

    this.bump *= Math.exp(-9 * dt);
    this.cart.position.y = 0.02 - Math.sin(this.bump * 3.1) * 0.09;
    this.cart.rotation.z = Math.sin(this.time * 30) * this.bump * 0.03;
  }

  private updateFx(dt: number): void {
    this.blastLight.intensity *= Math.exp(-6.5 * dt);
    this.blastT *= Math.exp(-4.2 * dt);
    const run = (list: Bit[], mesh: THREE.InstancedMesh, puff: boolean) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        b.life -= dt;
        if (b.life <= 0) {
          list[i] = list[list.length - 1];
          list.pop();
          continue;
        }
        b.v.y -= b.g * dt;
        if (puff) b.v.multiplyScalar(Math.exp(-2.4 * dt));
        b.p.addScaledVector(b.v, dt);
      }
      list.forEach((b, i) => {
        const a = b.life / b.max;
        const s = puff ? b.size * (1.7 - a * 1.1) : b.size * Math.min(1, a * 2.4);
        if (puff) {
          this.e.set(0, 0, b.spin + a);
          this.puffLife.setX(i, Math.min(1, a * 1.5) * Math.min(1, (1 - a) * 9));
        } else this.e.set(b.spin * a * 3, b.spin * a * 4, 0);
        this.m4.compose(b.p, this.q.setFromEuler(this.e), this.s3.setScalar(s));
        mesh.setMatrixAt(i, this.m4);
        mesh.setColorAt(i, b.color);
      });
      mesh.count = list.length;
      if (puff) this.puffLife.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    run(this.bits, this.bitMesh, false);
    run(this.puffs, this.puffMesh, true);

    for (let i = this.bats.length - 1; i >= 0; i--) {
      const b = this.bats[i];
      b.t += dt;
      b.v.x += Math.sin(b.t * 7) * 12 * dt;
      b.o.position.addScaledVector(b.v, dt);
      const w = Math.sin(b.t * 24) * 0.9;
      b.o.children[0].rotation.y = -w;
      b.o.children[1].rotation.y = w;
      if (b.o.position.y > 14) {
        this.scene.remove(b.o);
        this.bats.splice(i, 1);
      }
    }
    for (let i = this.dropped.length - 1; i >= 0; i--) {
      const d = this.dropped[i];
      d.t += dt;
      d.v += 24 * dt;
      d.o.position.y -= d.v * dt;
      d.o.rotation.z += dt * 4;
      if (d.t > 1.6) {
        this.scene.remove(d.o);
        this.dropped.splice(i, 1);
      }
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / 0.5;
      const k = Math.min(1, f.t);
      f.o.position.set(f.from.x + (2.85 - f.from.x) * k, f.from.y + (1.05 - f.from.y) * k + Math.sin(k * Math.PI) * 1.5, f.from.z + (-0.32 - f.from.z) * k);
      f.o.rotation.set(k * 3, k * 5, k * 6);
      f.o.scale.setScalar(f.size * (1 - k * 0.3));
      if (k >= 1) {
        this.scene.remove(f.o);
        this.flying.splice(i, 1);
        this.bump = 1;
        this.addToCart(f);
      }
    }
  }

  private addToCart(f: Flying): void {
    const o = f.loot ? this.kit.loot(f.loot) : this.kit.item(f.kind, f.v);
    const i = this.loadCount++;
    const slot = i % 15;
    // Al dar la vuelta, lo nuevo reemplaza a lo de mas abajo: la zorra siempre se ve llena.
    const old = this.cartLoad.children.find((c) => c.userData.slot === slot);
    if (old) this.cartLoad.remove(old);
    const row = slot < 6 ? 0 : slot < 11 ? 1 : 2;
    const inRow = row === 0 ? slot : row === 1 ? slot - 6 : slot - 11;
    const n = [6, 5, 4][row];
    const r = rnd(i + 3);
    o.userData.slot = slot;
    o.scale.setScalar(Math.min(0.3, f.size * 0.55));
    o.position.set((inRow - (n - 1) / 2) * 0.27, 0.16 + row * 0.23 + r() * 0.05, (r() - 0.5) * 0.3);
    o.rotation.set(r() * 2, r() * 6, r() * 2 - 1);
    this.cartLoad.add(o);
  }

  private updateEnd(o: { mode: string; podium: Podium[]; podiumT: number; dt: number }): void {
    if (o.mode === "pile") {
      this.pileT += o.dt;
      if (this.pileMound) this.pileMound.count = Math.round(this.pileCount * ease(Math.min(1, Math.max(0, (this.pileT - 0.3) / 1.5))));
      for (const p of this.pile) {
        const k = Math.min(1, Math.max(0, (this.pileT - p.at) / 0.32));
        p.o.visible = k > 0;
        p.o.position.set(p.to.x, p.to.y + (1 - k * k) * 9, p.to.z);
        p.o.rotation.set(p.rot * 0.4, p.rot, p.rot * k);
      }
      const x = this.portrait ? -2.15 : this.endX - 3.7;
      this.miner.root.position.set(x, 0.02, -1.2);
      this.miner.root.rotation.y = 0.35;
      this.miner.root.scale.setScalar(this.portrait ? 1.05 : 1.6);
      this.miner.pose(this.pile.length ? "happy" : "sad", 0, 0.3, this.time);
    } else if (o.mode === "podium") {
      this.miner.root.position.y = -60;
      const key = o.podium.map((p) => `${p.seat}:${p.score}`).join();
      if (key !== this.podiumKey) {
        this.podiumKey = key;
        this.setupPodium(o.podium);
      }
      const best = Math.max(1, ...o.podium.map((p) => p.score));
      const n = o.podium.length;
      const cell = this.podiumCell(n);
      this.podiumNodes.forEach((node, i) => {
        const p = o.podium[i];
        const k = this.podiumProgress(node.rank, o.podiumT);
        node.mound.count = Math.round(node.n * k);
        const s = node.miner.root.scale.x;
        const win = k >= 1 && p.score === best && p.score > 0;
        node.miner.root.position.set(node.x, this.podiumHeight(p.score, best, cell) * k + (p.score > 0 ? 0.12 * s : 0), node.z);
        node.miner.pose(win ? "happy" : k >= 1 && p.score < best * 0.4 ? "sad" : "calm", o.podiumT * 3, 0, this.time + i);
      });
    }
  }
}

// ---------- Materiales de luz ----------

function beamGeometry(): THREE.BufferGeometry {
  // Abanico plano que se abre hacia abajo: x en [-1, 1], y en [0, -1].
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-0.12, 0, 0, 0.12, 0, 0, 1.45, -1, 0, -1.45, -1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  return g;
}

function beamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { k: { value: 0 } },
    vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      varying vec2 vP; uniform float k;
      void main(){
        float d = -vP.y;
        float w = mix(0.12, 1.45, d);
        float e = 1.0 - smoothstep(0.0, 1.0, abs(vP.x) / w);
        float a = e * e * (1.0 - smoothstep(0.35, 1.0, d)) * smoothstep(0.02, 0.16, d);
        gl_FragColor = vec4(vec3(1.0, 0.76, 0.36) * a * k, 1.0);
      }`,
  });
}

function aimMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { k: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    defines: { W: AIM_W.toFixed(4) },
    fragmentShader: `
      varying vec2 vUv; uniform float k;
      void main(){
        float y = (1.0 - vUv.y) * 9.6;
        float x = (vUv.x - 0.5) * W;
        float d = length(vec2(x, (fract(y / 0.34) - 0.5) * 0.34));
        float dots = 1.0 - smoothstep(0.022, 0.036, d);
        // Dos bordes finos: el gancho agarra todo lo que quede entre ellos.
        float rail = (1.0 - smoothstep(0.008, 0.022, abs(abs(x) - (W * 0.5 - 0.03)))) * 0.42;
        float a = (dots + rail) * (1.0 - smoothstep(5.5, 9.4, y));
        gl_FragColor = vec4(vec3(1.0, 0.88, 0.62) * a * k, 1.0);
      }`,
  });
}

function smokeMaterial(tex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { map: { value: tex } },
    vertexShader: "attribute float life; varying vec2 vUv; varying vec3 vC; varying float vL; void main(){ vUv = uv; vC = instanceColor; vL = life; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv; varying vec3 vC; varying float vL; uniform sampler2D map; void main(){ vec4 t = texture2D(map, vUv); gl_FragColor = vec4(vC * t.rgb * 1.25, t.a * vL * 0.9); }",
  });
}

function glowMaterial(tex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { map: { value: tex } },
    vertexShader: "varying vec2 vUv; varying vec3 vC; void main(){ vUv = uv; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv; varying vec3 vC; uniform sampler2D map; void main(){ gl_FragColor = vec4(vC * texture2D(map, vUv).a, 1.0); }",
  });
}

function ease(k: number): number {
  return k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
}
