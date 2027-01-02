import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { LANE, LATE_AT, SWAP_AT, WALL_H, WALL_SINK, WALL_START } from "./constants";
import { glowTexture, rnd } from "./geo";
import type { QualitySettings } from "./Loop";
import { buildHost, Contestant, Materials, SEATS, type Face } from "./models";
import { encode, holeOutline, POSES, REST, shapeOf, wrongParts, type Part, type Pose, type Shape } from "./poses";
import type { Show, Wall } from "./Show";
import { buildFrame, buildStudio, buildWall, dropTexture, EDGE, WATER_Y, type Studio } from "./studio";

/** Lo que el escenario necesita saber de cada concursante. */
export interface Actor {
  name: string;
  seat: number;
  me: boolean;
  pose: Pose;
  passed: number;
  fallen: boolean;
}

/** Estado de animacion de cada uno. */
interface Puppet {
  c: Contestant;
  x: number;
  /** play = en la tarima, stuck = pegado a la pared, air = volando, pool = flotando, dry = foto final. */
  mode: "play" | "stuck" | "air" | "pool" | "dry";
  t: number;
  vy: number;
  vz: number;
  spin: number;
  /** Cuanto falta del festejo, en s. */
  joy: number;
  /** Saltito al chapotear. */
  hop: number;
  /** Donde termina flotando. */
  px: number;
  pz: number;
  tag: THREE.Vector3;
}

interface Drop {
  p: THREE.Vector3;
  v: THREE.Vector3;
  life: number;
  max: number;
  s: number;
  g: number;
  c: THREE.Color;
}

const FOV = 40;
const MAX_DROPS = 160;
const MAX_BITS = 140;
/** Brazos y piernas abiertos: asi queda estampado el que no encaja. */
const SPLAT: Shape = { l: 1.45, r: 1.45, open: 1, lift: 0, c: 0 };
const CHEER: Shape = { l: 2, r: 2, open: 0.2, lift: 0, c: 0 };
const FLOAT: Shape = { l: 1.1, r: 1.1, open: 0.4, lift: 0, c: 0.2 };

export class Stage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 90);
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly mats = new Materials();
  private readonly key = new THREE.SpotLight("#fff2dc", 300, 40, 0.62, 0.6, 1.6);
  private studio: Studio | null = null;
  private studioWidth = 0;
  private host: THREE.Group;

  W = 1;
  H = 1;
  portrait = false;

  private actors: Actor[] = [];
  private puppets: Puppet[] = [];
  private width = 4.6;

  /** Paredes ya armadas, por indice (se preparan de antes). */
  private readonly walls = new Map<number, THREE.Mesh>();
  private frameMesh: THREE.Mesh | null = null;
  private wallGroup = new THREE.Group();
  private readonly holeGlow: THREE.Mesh;
  private shutter: THREE.Mesh | null = null;
  private current = -1;
  /** La pared que ya paso y se esta hundiendo. */
  private sinking: { mesh: THREE.Group; t: number } | null = null;
  private stuckTo: { z: number } | null = null;

  private readonly screenCanvas = document.createElement("canvas");
  private readonly screenTex: THREE.CanvasTexture;
  private screenKey = "";

  private readonly drops: Drop[] = [];
  private readonly dropMesh: THREE.InstancedMesh;
  private readonly bits: Drop[] = [];
  private readonly bitMesh: THREE.InstancedMesh;
  private readonly glow: THREE.Sprite;

  private time = 0;
  private demo: Pose | null = null;
  private demoLag = 0;
  /** Fogonazo de las lamparitas: algo cambio en la silueta. */
  private flashT = 0;
  private shake = 0;
  private crowdJoy = 0;
  private hit = 0;
  /** Centro de la pileta en x: en vertical acompaña a los que siguen jugando. */
  private poolX = 0;
  private readonly cam = { x: 0, y: 3.4, z: 12, tx: 0, ty: 1.3, tz: -6 };
  private snapCam = true;
  finale = false;
  private finaleT = 0;

  private readonly m4 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.scene.background = new THREE.Color("#1f0d3d");
    this.scene.fog = new THREE.Fog("#33155c", 30, 70);
    this.scene.environment = this.makeEnvironment();
    this.scene.environmentIntensity = 0.4;

    this.scene.add(new THREE.HemisphereLight("#ffc9ec", "#4a1f7a", 1.15));
    this.key.position.set(2.5, 12, 10);
    this.key.target.position.set(0, 0.6, -2);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1536, 1536);
    this.key.shadow.bias = -0.0005;
    this.key.shadow.normalBias = 0.03;
    this.scene.add(this.key, this.key.target);
    const rim = new THREE.DirectionalLight("#9a7bff", 1.1);
    rim.position.set(-3, 5, -12);
    this.scene.add(rim);

    this.host = buildHost(this.mats);
    this.scene.add(this.host, this.wallGroup);
    this.wallGroup.visible = false;

    // Resplandor turquesa detras del agujero: es lo que hace legible la silueta de lejos.
    this.holeGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: "#4ffff0" }));
    this.wallGroup.add(this.holeGlow);

    this.screenCanvas.width = 512;
    this.screenCanvas.height = 448;
    this.screenTex = new THREE.CanvasTexture(this.screenCanvas);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;

    this.dropMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dropTexture(), transparent: true, depthWrite: false }), MAX_DROPS);
    this.bitMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.12), new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), MAX_BITS);
    for (const m of [this.dropMesh, this.bitMesh]) {
      m.count = 0;
      m.frustumCulled = false;
      m.setColorAt(0, new THREE.Color("#ffffff"));
      this.scene.add(m);
    }
    this.dropMesh.renderOrder = 5;
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: "#8dfff4", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7 }));
    this.wallGroup.add(this.glow);

    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.45, 1);
    const size = this.bloom.setSize.bind(this.bloom);
    this.bloom.setSize = (w: number, h: number) => size(Math.max(2, w >> 1), Math.max(2, h >> 1));
    const hp = (this.bloom as unknown as { materialHighPassFilter: THREE.ShaderMaterial }).materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader.replace(/vec4 texel = texture2D\( tDiffuse, vUv \);/, "vec4 texel = min( texture2D( tDiffuse, vUv ), vec4( 2.2 ) );");
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.setActors([{ name: "", seat: 0, me: true, pose: REST, passed: 0, fallen: false }]);
  }

  private makeEnvironment(): THREE.Texture {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.BoxGeometry(20, 14, 20), new THREE.MeshBasicMaterial({ color: "#4a2378", side: THREE.BackSide })));
    for (const [c, k, w, h, x, y, z] of [["#fff2e0", 8, 7, 4, -4, 6, 5], ["#ff8fd0", 4, 3, 7, 8, 1, 2], ["#b48cff", 3, 6, 4, 0, 1, -8], ["#ffd9a0", 3, 5, 5, -8, 0, 0]] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    }
    const pm = new THREE.PMREMGenerator(this.renderer);
    const t = pm.fromScene(s, 0.03).texture;
    pm.dispose();
    return t;
  }

  // ---------- Tamaño y calidad ----------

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
    this.key.shadow.intensity = q.shadows ? 1 : 0;
    this.key.shadow.autoUpdate = q.shadows;
  }

  resize(q: QualitySettings): void {
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    this.portrait = this.H > this.W * 1.05;
    this.setQuality(q);
    this.snapCam = true;
  }

  // ---------- Elenco ----------

  setActors(actors: Actor[]): void {
    const key = (l: Actor[]) => l.map((a) => `${a.seat}:${a.me}`).join();
    const changed = key(actors) !== key(this.actors);
    this.actors = actors;
    if (!changed) return;
    for (const p of this.puppets) this.scene.remove(p.c.root);
    const n = actors.length;
    this.width = Math.max(4.6, n * LANE + 0.9);
    this.puppets = actors.map((a, i) => {
      const c = new Contestant(this.mats, a.seat, a.seat + 1);
      this.scene.add(c.root);
      return { c, x: (i - (n - 1) / 2) * LANE, mode: "play", t: 0, vy: 0, vz: 0, spin: 0, joy: 0, hop: 0, px: 0, pz: 0, tag: new THREE.Vector3() };
    });
    if (!this.studio || this.studioWidth !== this.width) {
      if (this.studio) this.scene.remove(this.studio.root);
      this.studioWidth = this.width;
      this.studio = buildStudio(this.mats, this.width);
      this.studio.screen.material.map = this.screenTex;
      this.scene.add(this.studio.root);
    }
    if (this.frameMesh) this.wallGroup.remove(this.frameMesh);
    this.frameMesh = new THREE.Mesh(buildFrame(this.width), this.mats.shiny);
    this.frameMesh.castShadow = true;
    this.wallGroup.add(this.frameMesh);
    this.holeGlow.scale.set(this.width - 0.3, WALL_H - 0.25, 1);
    this.holeGlow.position.set(0, WALL_H / 2, -0.75);
    this.glow.scale.set(this.width * 1.5, WALL_H * 2.1, 1);
    this.glow.position.set(0, WALL_H / 2, -1.2);
    this.host.position.set(-(this.width / 2 + 1.0), 0, n > 4 ? -4.2 : n > 1 ? -2.4 : -0.6);
    this.host.rotation.y = 0.55;
    this.clearWalls();
    this.snapCam = true;
  }

  private clearWalls(): void {
    for (const m of this.walls.values()) {
      m.geometry.dispose();
      m.removeFromParent();
    }
    this.walls.clear();
    this.current = -1;
  }

  reset(): void {
    this.clearWalls();
    if (this.sinking) this.scene.remove(this.sinking.mesh);
    this.sinking = null;
    this.stuckTo = null;
    this.drops.length = 0;
    this.bits.length = 0;
    this.finale = false;
    this.finaleT = 0;
    this.shake = 0;
    this.crowdJoy = 0;
    this.wallGroup.visible = false;
    for (const p of this.puppets) {
      p.mode = "play";
      p.joy = 0;
      p.t = 0;
      p.c.mark(null);
      p.c.duck.visible = false;
      p.c.root.rotation.set(0, 0, 0);
      p.c.root.position.set(p.x, 0, 0);
    }
    this.snapCam = true;
  }

  /** Arma la pared `w` por adelantado: triangular el agujero cuesta unos milisegundos. */
  prepare(w: Wall | undefined): void {
    if (!w) return;
    const make = (id: number, pose: Pose) => {
      if (this.walls.has(id)) return;
      const m = new THREE.Mesh(buildWall(pose, this.puppets.map((p) => p.x), this.width, w.i), this.mats.foam);
      m.castShadow = m.receiveShadow = true;
      this.walls.set(id, m);
    };
    make(w.i, w.pose);
    if (w.decoy) make(w.i + 1000, w.decoy);
  }

  /** Dibuja una vez todo para compilar materiales antes de jugar. */
  warm(show: Show): void {
    this.prepare(show.walls[0]);
    const m = this.walls.get(0);
    if (m) this.wallGroup.add(m);
    this.wallGroup.visible = true;
    // La cortina de las tapadas: si se arma en plena partida, compilarla congela el juego.
    this.setShutter(true);
    this.updateScreen(show, 0, false);
    this.puppets[0].c.duck.visible = true;
    this.splash(0, 3, 4);
    this.confetti(0, 2, 0, 4);
    this.updateBits(0);
    this.composer.render();
    m?.removeFromParent();
    this.setShutter(false);
    this.puppets[0].c.duck.visible = false;
    this.drops.length = this.bits.length = 0;
    this.wallGroup.visible = false;
  }

  // ---------- Sucesos ----------

  /** Uno paso la pared (`i` = indice en el elenco). */
  onPass(i: number, margin: number): void {
    const p = this.puppets[i];
    if (!p || p.mode !== "play") return;
    p.joy = 0.95;
    if (this.actors[i].me) {
      this.crowdJoy = Math.min(1, 0.5 + margin * 0.7);
      this.confetti(p.x, 2.4, 0.4, 14 + Math.round(margin * 18));
    }
  }

  /** Uno no encajo: queda pegado a la pared y viaja con ella hasta la pileta. */
  onFall(i: number, pose: Pose, wall: Wall): void {
    const p = this.puppets[i];
    if (!p || p.mode !== "play") return;
    p.mode = "stuck";
    p.t = 0;
    p.joy = 0;
    p.c.mark(wrongParts(pose, wall.pose));
    if (this.actors[i].me) {
      this.shake = 0.5;
      this.hit = 1;
      this.crowdJoy = 1;
    }
  }

  splash(x: number, z: number, n: number): void {
    for (let i = 0; i < n && this.drops.length < MAX_DROPS; i++) {
      const a = Math.random() * 6.28;
      const k = Math.random();
      this.drops.push({
        p: new THREE.Vector3(x + Math.cos(a) * 0.4, WATER_Y + 0.1, z + Math.sin(a) * 0.4),
        v: new THREE.Vector3(Math.cos(a) * (0.8 + k * 2.4), 3 + (1 - k) * 5.2, Math.sin(a) * (0.8 + k * 2) + 0.7),
        life: 1.5, max: 1.5, s: 0.07 + Math.random() * 0.15, g: 11, c: new THREE.Color("#ffffff"),
      });
    }
    if (this.studio) {
      const u = this.studio.water.material.uniforms;
      const h = u.hits.value as THREE.Vector3[];
      const old = h.reduce((a, b) => (a.z < b.z ? a : b));
      old.set(x, z, u.t.value as number);
    }
  }

  confetti(x: number, y: number, z: number, n: number): void {
    // Sin turquesa: ese color es solo del agujero.
    const colors = ["#ffd23f", "#ff5fa2", "#ffffff", "#8a4dff", "#ff8a3d"];
    for (let i = 0; i < n && this.bits.length < MAX_BITS; i++) {
      const a = Math.random() * 6.28;
      this.bits.push({
        p: new THREE.Vector3(x, y, z),
        v: new THREE.Vector3(Math.cos(a) * (1 + Math.random() * 3), 2.5 + Math.random() * 4, Math.sin(a) * 2 + 0.5),
        life: 1.7, max: 1.7, s: 0.07 + Math.random() * 0.07, g: 5.5, c: new THREE.Color(colors[i % colors.length]),
      });
    }
  }

  /** Foto del final: el o los que ganaron arriba, los demas en la pileta. */
  startFinale(winners: boolean[]): void {
    this.finale = true;
    this.finaleT = 0;
    this.wallGroup.visible = false;
    this.puppets.forEach((p, i) => {
      if (winners[i]) {
        p.mode = "dry";
        p.c.mark(null);
        p.c.duck.visible = false;
      } else if (p.mode !== "pool") {
        p.c.root.position.y = WATER_Y - 2.6;
        this.drown(p, i);
      }
    });
  }

  private drown(p: Puppet, i: number): void {
    const n = this.puppets.length;
    p.mode = "pool";
    p.t = 0;
    p.c.mark(null);
    const r = rnd(9 + i * 5);
    if (this.portrait && n > 2) {
      // En vertical flotan en filas de tres, cerca de la camara.
      const row = Math.floor(i / 3);
      p.px = ((i % 3) - 1) * 1.9 + (row % 2 ? 0.45 : -0.2);
      p.pz = EDGE + 1.7 + row * 2.3 + r() * 0.3;
      return;
    }
    const spread = n > 1 ? Math.min(this.width * 0.46, this.visibleHalf(4.4) - 0.7) : 0;
    // El propio, siempre en la fila de adelante.
    const mine = Math.max(0, this.actors.findIndex((a) => a.me));
    p.pz = EDGE + (n > 1 ? 1.7 + ((i + mine + 1) % 2) * 1.5 + r() * 0.2 : 1.9);
    p.px = n > 1 ? ((i + 0.5) / n - 0.5) * 2 * spread : 0;
  }

  /** Medio ancho visible a la altura `z` de la pileta. */
  private visibleHalf(z: number): number {
    const d = this.cam.z - z;
    return Math.tan((FOV * Math.PI) / 360) * d * (this.W / this.H);
  }

  /** La silueta cambio o se destapo: las lamparitas lo gritan. */
  flash(): void {
    this.flashT = 0.7;
  }

  /** De donde sale el globo del conductor. */
  hostSpot(): { x: number; y: number } {
    this.v.set(this.host.position.x + 0.35, 2.75, this.host.position.z).project(this.camera);
    return { x: Math.max(0.02, this.v.x * 0.5 + 0.5) * this.W, y: (-this.v.y * 0.5 + 0.5) * this.H };
  }

  /** Uno que flota chapotea. */
  paddle(i: number): void {
    const p = this.puppets[i];
    if (!p || p.mode !== "pool") return;
    p.hop = 1;
    this.splash(p.c.root.position.x, p.c.root.position.z + 0.5, 7);
  }

  /** Punto de pantalla de la cabeza de cada uno, para los carteles con nombre. */
  tag(i: number): { x: number; y: number; on: boolean } {
    const p = this.puppets[i];
    if (!p) return { x: 0, y: 0, on: false };
    this.v.copy(p.tag).project(this.camera);
    return { x: (this.v.x * 0.5 + 0.5) * this.W, y: (-this.v.y * 0.5 + 0.5) * this.H, on: this.v.z < 1 && Math.abs(this.v.x) < 1.1 };
  }

  /** Donde va la tecla de cada parte, al costado de la parte misma. */
  keySpots(i: number): { part: Part; x: number; y: number }[] {
    const p = this.puppets[i];
    const x = p?.x ?? 0;
    const at = (part: Part, dx: number, y: number) => {
      this.v.set(x + dx, y, 0.3).project(this.camera);
      return { part, x: (this.v.x * 0.5 + 0.5) * this.W, y: (-this.v.y * 0.5 + 0.5) * this.H };
    };
    // En la sala, mas pegadas al cuerpo para no caer sobre el vecino.
    const k = this.puppets.length > 1 ? 0.76 : 1;
    const spots = [at("left", -1.35 * k, 1.62), at("right", 1.35 * k, 1.62), at("lift", 1.15 * k, 0.62), at("open", -1.15 * k, 0.3), at("crouch", 0, -0.2)];
    const floor = this.H - 0.026 * this.H - 8;
    for (const s of spots) s.y = Math.min(s.y, floor);
    return spots;
  }

  // ---------- Cuadro ----------

  draw(o: { show: Show; t: number; playing: boolean; time: number; dt: number; demo: boolean }): void {
    const { show, t, dt } = o;
    // De muestra: la pantalla enseña una silueta y el concursante la copia.
    const flat = POSES.flat();
    this.demo = o.demo ? flat[Math.floor(o.time / 1.7) % flat.length] : null;
    this.demoLag = o.time % 1.7;
    this.time = o.time;
    this.updateWall(show, t, o.playing, dt);
    this.updatePuppets(show, t, dt);
    this.updateBits(dt);
    this.updateStudio(dt);
    this.updateScreen(show, t, o.playing);
    this.moveCamera(dt);
    this.composer.render();
  }

  private updateWall(show: Show, t: number, playing: boolean, dt: number): void {
    const w = show.wall;
    // Jugando solo, despues de la caida no vienen mas paredes: pasaban por encima de la camara.
    const more = !(this.puppets.length === 1 && show.fallen);
    if (playing && more && !show.over && t >= w.from) {
      if (this.current !== w.i) {
        this.current = w.i;
        this.prepare(w);
        this.wallGroup.visible = true;
        // Se guarda la que se va, para hundirla con todo puesto.
        for (const m of [...this.wallGroup.children]) if (m.userData.wall) this.wallGroup.remove(m);
        for (const id of [w.i, w.i + 1000]) {
          const m = this.walls.get(id);
          if (!m) continue;
          m.userData.wall = true;
          m.position.z = 0;
          m.visible = id === (w.decoy ? w.i + 1000 : w.i);
          this.wallGroup.add(m);
        }
        this.setShutter(w.twist === "late");
      }
      const k = (t - w.from) / (w.at - w.from);
      if (w.decoy) {
        // Cambiazo: la pared se sacude, gira como un cartel y muestra la otra cara.
        const flip = Math.min(1, Math.max(0, (k - SWAP_AT + 0.05) / 0.1));
        this.walls.get(w.i)!.visible = flip >= 0.5;
        this.walls.get(w.i + 1000)!.visible = flip < 0.5;
        this.wallGroup.rotation.y = flip > 0 && flip < 1 ? (flip < 0.5 ? flip * Math.PI : (flip - 1) * Math.PI) : 0;
      } else this.wallGroup.rotation.y = 0;
      if (this.shutter && w.twist === "late") {
        const open = Math.min(1, Math.max(0, (k - LATE_AT) / 0.07));
        this.shutter.position.y = WALL_H / 2 - open * open * (WALL_H + 0.6);
        this.shutter.visible = open < 1;
      }
      // Sale despacito, se la ve venir, y no afloja.
      const z = WALL_START + (0 - WALL_START) * (0.9 * k + 0.1 * k * k);
      const bob = Math.abs(Math.sin(t * 9)) * 0.03;
      this.wallGroup.position.set(0, bob, z);
      this.wallGroup.rotation.z = Math.sin(t * 4.5) * 0.006;
      // De cerca el resplandor taparia al que esta pasando.
      this.holeGlow.visible = this.glow.visible = z < -1.5;
    } else if (this.wallGroup.visible && this.current >= 0 && t >= show.walls[this.current].at && !this.finale) {
      // Paso: sigue hasta el borde y se hunde en la pileta.
      const last = show.walls[this.current];
      const speed = -WALL_START / (last.at - last.from) * 1.1;
      const s = t - last.at;
      const z = Math.min(WALL_SINK, s * speed);
      const fall = Math.max(0, s - WALL_SINK / speed);
      this.wallGroup.position.set(0, -fall * fall * 26, z + fall * 2.2);
      this.wallGroup.rotation.x = Math.min(0.5, fall * 1.6);
      this.stuckTo = { z: z + fall * 2.2 };
      if (this.wallGroup.position.y < -WALL_H - 1.2) {
        this.wallGroup.visible = false;
        this.wallGroup.rotation.x = 0;
        this.stuckTo = null;
        for (let i = 0; i < 5; i++) this.splash((i / 4 - 0.5) * this.width * 0.8, EDGE + 0.8, 5);
      }
    } else if (!playing) this.wallGroup.visible = false;
    if (this.wallGroup.visible && this.wallGroup.position.y > -0.5) this.wallGroup.rotation.x = 0;
    this.hit *= Math.exp(-5 * dt);
    if (playing) this.prepare(show.walls[w.i + 1]);
  }

  private setShutter(on: boolean): void {
    if (!on) {
      if (this.shutter) this.shutter.visible = false;
      return;
    }
    if (!this.shutter || this.shutter.userData.w !== this.width) {
      this.shutter?.removeFromParent();
      const g = new THREE.PlaneGeometry(this.width - 0.2, WALL_H - 0.1, Math.round(this.width * 6), 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 7) * 0.07);
      g.computeVertexNormals();
      this.shutter = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#d0285f", roughness: 0.7, side: THREE.DoubleSide }));
      this.shutter.userData.w = this.width;
      this.shutter.castShadow = true;
      this.wallGroup.add(this.shutter);
    }
    this.shutter.visible = true;
    this.shutter.position.set(0, WALL_H / 2, 0.16);
  }

  private updatePuppets(show: Show, t: number, dt: number): void {
    const near = Math.max(0, Math.min(1, (this.wallGroup.position.z + 9) / 9)) * (this.wallGroup.visible ? 1 : 0);
    this.puppets.forEach((p, i) => {
      const a = this.actors[i];
      const c = p.c;
      p.t += dt;
      let face: Face = "calm";
      switch (p.mode) {
        case "play": {
          p.joy = Math.max(0, p.joy - dt);
          const cheering = p.joy > 0.12 && !(t >= show.wall.from + 0.25 && show.wall.i > 0 && p.joy < 0.5);
          const hop = cheering ? Math.abs(Math.sin(p.joy * 13)) * 0.22 : 0;
          c.root.position.set(p.x, hop, 0);
          c.root.rotation.set(near * -0.05, 0, 0);
          const copy = this.demo && a.me && this.demoLag > 0.45 ? this.demo : this.demo ? REST : a.pose;
          c.animate(cheering ? CHEER : shapeOf(copy), cheering ? 1 : 0, this.time + i, dt);
          face = cheering ? "happy" : near > 0.5 ? "scared" : encode(a.pose) ? "focus" : "calm";
          break;
        }
        case "stuck": {
          const z = this.stuckTo?.z ?? this.wallGroup.position.z;
          c.animate(SPLAT, 0.0, this.time * 3, dt, 700);
          c.root.position.set(p.x, 0.12 + Math.sin(p.t * 40) * 0.02 * Math.exp(-p.t * 5), Math.max(0, z) + 0.32);
          c.root.rotation.set(0.06, 0, Math.sin(p.t * 26) * 0.07 * Math.exp(-p.t * 4));
          face = "scared";
          if (z >= WALL_SINK - 0.05 || p.t > 0.7) {
            p.mode = "air";
            p.t = 0;
            p.vy = 5.4;
            p.vz = 4.6;
            p.spin = (i % 2 ? -1 : 1) * 3.4;
          }
          break;
        }
        case "air": {
          p.vy -= 15 * dt;
          c.root.position.y += p.vy * dt;
          c.root.position.z += p.vz * dt;
          c.root.rotation.x += 6.2 * dt;
          c.root.rotation.z += p.spin * dt * 0.4;
          c.animate({ l: 1.3 + Math.sin(p.t * 26) * 0.7, r: 1.3 - Math.sin(p.t * 26) * 0.7, open: 1, lift: 0, c: 0 }, 0, this.time, dt, 600);
          face = "scared";
          if (c.root.position.y < WATER_Y - 0.6) {
            const at = c.root.position;
            this.splash(at.x, at.z, a.me ? 46 : 24);
            this.shake = Math.max(this.shake, a.me ? 0.22 : 0.08);
            this.drown(p, i);
            this.onSplash?.(a.me);
          }
          break;
        }
        case "pool": {
          // Sale a flote con el patito puesto, mirando a camara, y se queda ahi.
          const up = Math.min(1, Math.max(0, (p.t - 0.45) / 0.5));
          const e = 1 - (1 - up) ** 3;
          p.hop *= Math.exp(-6 * dt);
          const bob = Math.sin(this.time * 1.9 + i * 1.7) * 0.07 + Math.sin(p.hop * 3.1) * 0.28;
          const x0 = c.root.position.x;
          const z0 = c.root.position.z;
          c.duck.visible = p.t > 0.4;
          c.duck.position.y = 1.02;
          const k = 1 - Math.exp(-2.2 * dt);
          // Repartidos parejo en la **pantalla**: mas cerca de la camara, mas juntos. Si no, la
          // perspectiva pone al de adelante justo encima del de atras.
          const near = this.portrait ? 1 : (this.cam.z - p.pz) / (this.cam.z - EDGE - 2.45);
          c.root.position.set(x0 + (p.px * near + this.poolX - x0) * k, WATER_Y - 2.6 + e * 1.98 + bob, z0 + (p.pz - z0) * k);
          c.root.rotation.set(Math.sin(this.time * 1.3 + i) * 0.05, Math.sin(this.time * 0.6 + i * 2) * 0.25, Math.sin(this.time * 1.7 + i) * 0.06);
          c.animate(this.finale ? { ...FLOAT, l: 1.4 + Math.sin(this.time * 9 + i) * 0.5, r: 1.4 - Math.sin(this.time * 9 + i) * 0.5 } : FLOAT, 1, this.time, dt);
          c.duck.rotation.y = 0;
          face = "wet";
          break;
        }
        case "dry": {
          const hop = Math.abs(Math.sin(this.finaleT * 6 + i)) * 0.3;
          c.root.position.set(p.x * 0.62, hop, 0.2);
          c.root.rotation.set(0, 0, 0);
          c.animate(CHEER, 1, this.time, dt);
          face = "happy";
          break;
        }
      }
      c.face(face);
      if (p.mode === "stuck" || p.mode === "air") c.blink(p.t);
      // En la tarima el nombre va a los pies: arriba tapaba los agujeros de la pared.
      if (p.mode === "play") p.tag.set(p.x, -0.62, 0.5);
      else p.tag.set(c.root.position.x, c.root.position.y + (p.mode === "pool" ? 2.35 : 2.62), c.root.position.z);
    });
    if (this.finale) {
      this.finaleT += dt;
      if (Math.random() < dt * 26) this.confetti((Math.random() - 0.5) * this.width, 5.5, 0.5, 2);
    }
  }

  /** Aviso de que alguien toco el agua (para el sonido). */
  onSplash: ((me: boolean) => void) | null = null;

  private updateBits(dt: number): void {
    const run = (list: Drop[], mesh: THREE.InstancedMesh, face: boolean) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        b.life -= dt;
        if (b.life <= 0 || (face && b.v.y < 0 && b.p.y < WATER_Y)) {
          list[i] = list[list.length - 1];
          list.pop();
          continue;
        }
        b.v.y -= b.g * dt;
        if (!face) b.v.multiplyScalar(Math.exp(-1.5 * dt));
        b.p.addScaledVector(b.v, dt);
      }
      list.forEach((b, i) => {
        if (face) this.q.copy(this.camera.quaternion);
        else this.q.setFromEuler(new THREE.Euler(b.life * 7, b.life * 9, i));
        this.m4.compose(b.p, this.q, this.s.setScalar(b.s * Math.min(1, (b.life / b.max) * 3)));
        mesh.setMatrixAt(i, this.m4);
        mesh.setColorAt(i, b.c);
      });
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    run(this.drops, this.dropMesh, true);
    run(this.bits, this.bitMesh, false);
  }

  private updateStudio(dt: number): void {
    const s = this.studio;
    if (!s) return;
    const t = this.time;
    this.crowdJoy *= Math.exp(-0.9 * dt);
    const amp = 0.05 + this.crowdJoy * 0.42 + (this.finale ? 0.25 : 0);
    s.crowd.forEach((c, i) => (c.position.y = Math.abs(Math.sin(t * (4.6 + this.crowdJoy * 3) + i * 0.8)) * amp));
    const on = Math.floor(t * 3.2) % 2;
    this.flashT = Math.max(0, this.flashT - dt);
    const hot = this.flashT > 0 && Math.floor(this.flashT * 14) % 2 === 0;
    s.bulbs.forEach((b, i) => (b.material as THREE.MeshBasicMaterial).color.set(hot ? "#8dfff4" : i === on ? "#fff0a8" : "#d98a1c"));
    s.beams.forEach((b) => {
      const p = b.userData.phase as number;
      b.rotation.set(Math.sin(t * 0.7 + p) * 0.35, 0, Math.sin(t * 0.9 + p * 1.7) * 0.5);
    });
    s.water.material.uniforms.t.value = t;
    s.sign.scale.setScalar(1 + Math.sin(t * 2.6) * 0.012);
    const head = this.host.getObjectByName("head");
    if (head) head.rotation.set(Math.sin(t * 5) * 0.05, Math.sin(t * 0.9) * 0.4, Math.sin(t * 2.2) * 0.06);
    this.host.position.y = Math.abs(Math.sin(t * 3)) * 0.03 + this.crowdJoy * Math.abs(Math.sin(t * 9)) * 0.14;
  }

  /** La pantalla gigante: la silueta que viene, bien grande. */
  private updateScreen(show: Show, t: number, playing: boolean): void {
    const w = show.wall;
    let mode = "logo";
    let pose: Pose | null = this.demo;
    if (pose) mode = `pose${encode(pose)}`;
    if (playing && !this.finale) {
      pose = null;
      const k = (t - w.from) / (w.at - w.from);
      if (k < 0) mode = "wait";
      else if (w.twist === "dark" || (w.twist === "late" && k < LATE_AT)) mode = `noise${Math.floor(this.time * 14) % 6}`;
      else {
        pose = w.decoy && k < SWAP_AT ? w.decoy : w.pose;
        mode = `pose${encode(pose)}`;
      }
    }
    const key = `${mode}`;
    if (key === this.screenKey) return;
    this.screenKey = key;
    const c = this.screenCanvas.getContext("2d")!;
    const W = this.screenCanvas.width;
    const H = this.screenCanvas.height;
    c.fillStyle = "#1d0b38";
    c.fillRect(0, 0, W, H);
    if (mode.startsWith("noise")) {
      const n = 26;
      for (let y = 0; y < n; y++) for (let x = 0; x < n * 1.15; x++) {
        const v = Math.random();
        c.fillStyle = `rgb(${120 + v * 110},${90 + v * 90},${150 + v * 100})`;
        c.globalAlpha = 0.55 * v;
        c.fillRect((x * W) / (n * 1.15), (y * H) / n, W / n, H / n);
      }
      c.globalAlpha = 1;
      c.font = "400 74px 'Lilita One', sans-serif";
      c.textAlign = "center";
      c.lineWidth = 14;
      c.strokeStyle = "#2b1048";
      c.strokeText("SIN SEÑAL", W / 2, H / 2 + 24);
      c.fillStyle = "#ffd23f";
      c.fillText("SIN SEÑAL", W / 2, H / 2 + 24);
    } else if (pose) {
      const sc = H / 2.95;
      c.beginPath();
      for (const [x, y] of holeOutline(pose, 0.06)) c.lineTo(W / 2 + x * sc, H - (y + 0.14) * sc);
      c.closePath();
      c.shadowColor = "#17d8cf";
      c.shadowBlur = 34;
      c.fillStyle = "#4ffff0";
      c.fill();
      c.shadowBlur = 0;
      // Lineas de pantalla vieja.
      c.fillStyle = "rgba(29,11,56,0.22)";
      for (let y = 0; y < H; y += 8) c.fillRect(0, y, W, 3);
    } else {
      // Franjas de colores del canal, con el corazon del programa.
      const cols = ["#ff5fa2", "#ffd23f", "#8a4dff", "#fff4df", "#ff7a1a", "#ff9cc6"];
      cols.forEach((k, i) => {
        c.fillStyle = k;
        c.fillRect((i * W) / cols.length, 0, W / cols.length + 1, H);
      });
      c.fillStyle = "#2b1048";
      c.beginPath();
      c.arc(W / 2, H / 2, 128, 0, 7);
      c.fill();
      c.fillStyle = "#ffd23f";
      c.font = "400 150px 'Lilita One', sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(mode === "wait" ? "!" : "TV", W / 2, H / 2 + 12);
      c.textBaseline = "alphabetic";
    }
    this.screenTex.needsUpdate = true;
  }

  private moveCamera(dt: number): void {
    const n = this.puppets.length;
    const me = this.puppets[Math.max(0, this.actors.findIndex((a) => a.me))];
    const asp = this.W / this.H;
    const tan = Math.tan((FOV * Math.PI) / 360);
    // Cuanto hay que ver de ancho en la linea de los concursantes.
    const all = n * LANE + 1.6;
    // En el celu se sigue al propio de cerca; el que ya se cayo mira a todos.
    const watching = n > 1 && me?.mode === "pool" && me.t > 2;
    const narrow = this.portrait && n > 2;
    const wide = this.portrait ? (watching && narrow ? 6.6 : Math.min(all, 4.3)) : Math.max(n > 1 ? 12.4 : 9.5, all);
    const d = Math.max(wide / asp / 2 / tan, this.portrait ? 10.5 : n > 1 ? 13 : 8.6);
    let follow = 0;
    if (narrow) {
      const up = this.puppets.filter((p) => p.mode === "play");
      follow = this.finale ? 0 : watching && up.length ? up.reduce((a, p) => a + p.x, 0) / up.length : me?.x ?? 0;
      const lim = Math.max(0, (this.width - 6) / 2);
      if (watching) follow = Math.max(-lim, Math.min(lim, follow));
      this.poolX += (follow - this.poolX) * (1 - Math.exp(-2 * dt));
    } else this.poolX = 0;
    // En la pantalla de inicio el cartel va a la derecha: el de muestra, a la izquierda.
    const aside = this.demo && !this.portrait && n === 1 ? 1.25 : 0;
    let to = { x: follow + aside, y: 2.9 + d * 0.07, z: d, tx: follow + aside, ty: this.portrait ? 1.9 : n > 1 ? 1.9 : 2.3, tz: -4 };
    if (watching && narrow) to = { x: follow, y: 5.4, z: d + 4, tx: follow, ty: 0.7, tz: 0 };
    if (this.finale && narrow) to = { x: Math.sin(this.finaleT * 0.4) * 0.6, y: 5.2, z: d + 4.4, tx: 0, ty: 0.8, tz: 0 };
    else if (this.finale) {
      const f = Math.max((Math.min(this.width, n * 1.5 + 2) + 1) / asp / 2 / tan + 2, 10.5);
      to = { x: Math.sin(this.finaleT * 0.4) * 1.1, y: 3.3, z: f + 1.6, tx: 0, ty: this.portrait ? 1.8 : n > 4 ? 1.5 : 1.05, tz: 1 };
    } else if (me && (me.mode === "air" || me.mode === "pool" || me.mode === "stuck")) {
      // Se acerca al chapuzon; en la sala, despues vuelve para mirar a los que siguen.
      const back = n > 1 && me.mode === "pool" && me.t > 2;
      // Jugando solo y en apaisado, el cartel del final va a la derecha: el va a la izquierda.
      const off = n === 1 && !this.portrait && me.mode === "pool" ? 1.7 : 0;
      if (!back) to = { x: me.x * 0.6 + off, y: 2.6, z: Math.max(d * 0.9, EDGE + 7.4), tx: me.x * 0.8 + off, ty: this.portrait ? 2.2 : me.mode === "air" ? 0 : 0.35, tz: 1.6 };
    }
    const e = this.snapCam ? 1 : 1 - Math.exp(-(this.finale ? 2.2 : 3.6) * dt);
    this.snapCam = false;
    for (const k of ["x", "y", "z", "tx", "ty", "tz"] as const) this.cam[k] += (to[k] - this.cam[k]) * e;
    this.shake *= Math.exp(-5.5 * dt);
    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;
    const sway = Math.sin(this.time * 0.35) * 0.18;
    this.camera.aspect = asp;
    this.camera.position.set(this.cam.x + sway + sx, this.cam.y + sy, this.cam.z);
    this.camera.lookAt(this.cam.tx, this.cam.ty, this.cam.tz);
    this.camera.updateProjectionMatrix();
    this.key.position.x = this.cam.x + 2.5;
    this.key.target.position.x = this.cam.tx;
  }
}

export { SEATS };
