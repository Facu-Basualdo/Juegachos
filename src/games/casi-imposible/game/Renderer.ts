import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { BALL_R, COIN_R, PLAYER_HALF } from "./constants";
import type { Chapter } from "./chapters";
import type { Level, Pt, Zone } from "./Level";

/** Inclinacion de la camara desde la vertical (rad). Poca: ver DESIGN.md. */
const TILT = 0.36;
/** Alto del cuadrado: el doble del radio de la bolita, asi los centros van a la par. */
const PLAYER_H = BALL_R * 2;
const RIM_W = 0.16;
const RIM_TOP = 0.2;
const SLAB = 0.55;
const MAX_MARKS = 240;
const MAX_SHARDS = 90;
const SHARD_LIFE = 0.95;
/** Si los cuadros tardan mas que esto (s) durante `SLOW_FOR` seguidos, baja la calidad. */
const SLOW_FRAME = 1 / 48;
const SLOW_FOR = 1.5;

const GREEN_A = new THREE.Color("#5fc98a");
const GREEN_B = new THREE.Color("#4fb87a");
/** Meta apagada: un gris verdoso que se mezcla con la baldosa del capitulo. */
const LOCK = new THREE.Color("#8fa597");

export interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface GhostView {
  id: string;
  initial: string;
  color: string;
  x: number;
  y: number;
  alpha: number;
}

export interface FrameView {
  /** Reloj de la pantalla (s), para lo que se mueve sin importar. */
  time: number;
  dt: number;
  balls: Pt[];
  player: { x: number; y: number; dx: number; dy: number; visible: boolean; pop: number };
  taken: boolean[];
  /** Zona donde se reaparece ahora. */
  saved: Zone;
  goalOpen: boolean;
  /** Entrada del tablero, 0 a 1. */
  enter: number;
  ghosts: GhostView[];
}

interface Shard {
  p: THREE.Vector3;
  v: THREE.Vector3;
  r: THREE.Euler;
  s: number;
  life: number;
}

/**
 * El tablero en Three.js: baldosas, borde, bolitas y cuadrado como un juguete de mesa
 * (DESIGN.md). No decide nada de la partida: dibuja lo que le pasa `Game`.
 *
 * Una casilla es una unidad; el piso esta en y = 0 y el mapa va centrado en el origen.
 */
export class Renderer {
  private readonly gl: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
  private readonly sun = new THREE.DirectionalLight("#fff3df", 2.35);
  private readonly sky = new THREE.HemisphereLight("#ffffff", "#b9b2d6", 0.55);
  private readonly tableMat = new THREE.MeshStandardMaterial({ roughness: 1, map: tableTexture() });
  private readonly tileMat = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  private readonly rimMat = new THREE.MeshStandardMaterial({ roughness: 0.62 });
  private readonly ballMat: THREE.MeshPhysicalMaterial;
  private readonly tileGeo = new RoundedBoxGeometry(0.97, 0.24, 0.97, 2, 0.045);
  private readonly rimGeo = new THREE.BoxGeometry(1, 1, 1);
  private readonly ballGeo = new THREE.SphereGeometry(BALL_R, 28, 20);
  private readonly coinGeo: THREE.BufferGeometry;
  private readonly coinMat = new THREE.MeshStandardMaterial({ color: "#f5b41a", metalness: 0.3, roughness: 0.3, emissive: "#c77c00", emissiveIntensity: 0.28 });
  private readonly board = new THREE.Group();
  private readonly player = new THREE.Group();
  private readonly eyes: { white: THREE.Mesh; pupil: THREE.Mesh; side: number }[] = [];
  private readonly marks: THREE.InstancedMesh;
  private readonly shardMesh: THREE.InstancedMesh;
  private readonly shards: Shard[] = [];
  private readonly ghosts = new Map<string, { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; key: string }>();
  private readonly ghostGeo = new THREE.PlaneGeometry(PLAYER_HALF * 2, PLAYER_HALF * 2);

  private level: Level | null = null;
  private tiles: THREE.InstancedMesh | null = null;
  private tileInfo: { x: number; y: number; order: number; zone: Zone | null; alt: boolean }[] = [];
  private balls: THREE.InstancedMesh | null = null;
  private ballRot: THREE.Quaternion[] = [];
  private ballPrev: Pt[] = [];
  private coins: THREE.Group[] = [];
  private coinPop: number[] = [];
  private rims: THREE.InstancedMesh | null = null;
  private chapter: Chapter | null = null;
  private margins: Margins = { top: 60, right: 16, bottom: 50, left: 16 };
  private markCount = 0;
  private goalGlow = 0;
  private lastEnter = -1;
  private look = { x: 0, y: 0 };
  private fear = 0;
  private lean = { x: 0, y: 0 };
  private shake = 0;
  /** 0 todo; 1 a resolucion simple; 2 ademas sin sombras. Solo baja, nunca vuelve. */
  private thrift = 0;
  private frameAvg = 1 / 60;
  private slowT = 0;

  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly c = new THREE.Color();
  private readonly tileA = new THREE.Color();
  private readonly tileB = new THREE.Color();

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.toneMapping = THREE.NeutralToneMapping;

    const pmrem = new THREE.PMREMGenerator(this.gl);
    const room = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(room, 0.04).texture;
    this.scene.environmentIntensity = 0.3;
    room.dispose();
    pmrem.dispose();

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 5;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.intensity = 0.9;
    this.scene.add(this.sun, this.sun.target, this.sky);

    const table = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), this.tableMat);
    table.rotation.x = -Math.PI / 2;
    table.position.y = -SLAB;
    table.receiveShadow = true;
    this.scene.add(table, this.board);

    const marble = marbleTexture();
    this.ballMat = new THREE.MeshPhysicalMaterial({
      map: marble, emissiveMap: marble, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1,
    });

    const coin = new THREE.CylinderGeometry(COIN_R, COIN_R, 0.075, 32);
    this.coinGeo = coin;

    this.buildPlayer();
    this.scene.add(this.player);

    const markMat = new THREE.MeshBasicMaterial({ color: "#d8281f", transparent: true, opacity: 0.2, depthWrite: false, map: splatTexture() });
    this.marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2), markMat, MAX_MARKS);
    this.marks.count = 0;
    this.marks.frustumCulled = false;
    this.marks.renderOrder = 1;
    this.scene.add(this.marks);

    this.shardMesh = new THREE.InstancedMesh(
      new RoundedBoxGeometry(0.19, 0.19, 0.19, 1, 0.03),
      new THREE.MeshPhysicalMaterial({ color: "#e5342b", roughness: 0.3, clearcoat: 0.8 }),
      MAX_SHARDS,
    );
    this.shardMesh.count = 0;
    this.shardMesh.castShadow = true;
    this.shardMesh.frustumCulled = false;
    this.scene.add(this.shardMesh);
  }

  setMargins(m: Margins): void {
    this.margins = m;
    this.fit();
  }

  // ---------- Armado del nivel ----------

  setLevel(level: Level, chapter: Chapter): void {
    this.level = level;
    this.chapter = chapter;
    this.clearBoard();
    this.markCount = 0;
    this.marks.count = 0;
    this.goalGlow = level.coins.length === 0 ? 1 : 0;
    this.lastEnter = -1;

    this.tableMat.color.set(chapter.table);
    this.scene.background = new THREE.Color(chapter.table);
    this.rimMat.color.set(chapter.rim);
    this.ballMat.color.set(chapter.ball);
    this.tileA.set(chapter.tileA);
    this.tileB.set(chapter.tileB);
    const dark = chapter.ink !== "#ffffff" && new THREE.Color(chapter.table).getHSL({ h: 0, s: 0, l: 0 }).l < 0.4;
    this.ballMat.emissive.set(chapter.ball).lerp(this.c.set("#ffffff"), 0.08);
    this.ballMat.emissiveIntensity = dark ? 0.42 : 0.24;

    const sx = level.start.x0;
    const sy = (level.start.y0 + level.start.y1) / 2;
    this.tileInfo = [];
    for (let y = 0; y < level.h; y++) {
      for (let x = 0; x < level.w; x++) {
        if (!level.isFloor(x, y)) continue;
        this.tileInfo.push({
          x, y,
          order: Math.hypot(x - sx, y - sy),
          zone: level.zoneAt(x + 0.5, y + 0.5),
          alt: (x + y) % 2 === 1,
        });
      }
    }
    const far = Math.max(...this.tileInfo.map((t) => t.order)) || 1;
    for (const t of this.tileInfo) t.order /= far;
    this.tiles = new THREE.InstancedMesh(this.tileGeo, this.tileMat, this.tileInfo.length);
    this.tiles.receiveShadow = true;
    this.tiles.frustumCulled = false;
    this.board.add(this.tiles);
    this.paintTiles(level.start);

    this.buildRims(level);

    this.balls = new THREE.InstancedMesh(this.ballGeo, this.ballMat, Math.max(1, level.balls.length));
    this.balls.count = level.balls.length;
    this.balls.castShadow = true;
    this.balls.frustumCulled = false;
    this.board.add(this.balls);
    this.ballRot = level.balls.map((_, i) => new THREE.Quaternion().setFromEuler(new THREE.Euler(i * 1.7, i * 2.3, i)));
    this.ballPrev = [];

    this.coins = level.coins.map((c) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(this.coinGeo, this.coinMat);
      const face = new THREE.Mesh(new THREE.CylinderGeometry(COIN_R * 0.68, COIN_R * 0.68, 0.095, 28), this.coinMat);
      body.castShadow = true;
      g.add(body, face);
      g.position.set(this.wx(c.x), 0.16, this.wz(c.y));
      this.board.add(g);
      return g;
    });
    this.coinPop = level.coins.map(() => 1);

    // El frustum de la sombra, justo al tamaño del tablero.
    const half = Math.hypot(level.w, level.h) / 2 + 1;
    const cam = this.sun.shadow.camera;
    cam.left = -half;
    cam.right = half;
    cam.top = half;
    cam.bottom = -half;
    cam.near = 1;
    cam.far = 50;
    cam.updateProjectionMatrix();
    this.sun.position.set(-7, 18, -8);
    this.sun.target.position.set(0, 0, 0);
    this.fit();
  }

  private clearBoard(): void {
    for (const o of [this.tiles, this.balls, this.rims]) {
      if (o) {
        this.board.remove(o);
        o.dispose();
      }
    }
    for (const g of this.coins) {
      this.board.remove(g);
      (g.children[1] as THREE.Mesh).geometry.dispose();
    }
    this.coins = [];
  }

  /** El borde: una varilla por cada lado de casilla que da al vacio, mas las esquinas. */
  private buildRims(level: Level): void {
    const boxes: [number, number, number, number][] = [];
    const o = RIM_W / 2;
    const f = (x: number, y: number): boolean => level.isFloor(x, y);
    for (let y = 0; y < level.h; y++) {
      for (let x = 0; x < level.w; x++) {
        if (!f(x, y)) continue;
        if (!f(x, y - 1)) boxes.push([x + 0.5, y - o, 1, RIM_W]);
        if (!f(x, y + 1)) boxes.push([x + 0.5, y + 1 + o, 1, RIM_W]);
        if (!f(x - 1, y)) boxes.push([x - o, y + 0.5, RIM_W, 1]);
        if (!f(x + 1, y)) boxes.push([x + 1 + o, y + 0.5, RIM_W, 1]);
        for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          if (!f(x + dx, y) && !f(x, y + dy) && !f(x + dx, y + dy)) {
            boxes.push([x + (dx > 0 ? 1 + o : -o), y + (dy > 0 ? 1 + o : -o), RIM_W, RIM_W]);
          }
        }
      }
    }
    // El cuerpo del tablero: una losa por casilla debajo de las baldosas.
    const slab = this.tileInfo.length;
    this.rims = new THREE.InstancedMesh(this.rimGeo, this.rimMat, boxes.length + slab);
    this.rims.castShadow = true;
    this.rims.receiveShadow = true;
    this.rims.frustumCulled = false;
    const h = SLAB + RIM_TOP;
    boxes.forEach(([x, y, w, d], i) => {
      this.m.compose(this.v.set(this.wx(x), RIM_TOP - h / 2, this.wz(y)), this.q.identity(), new THREE.Vector3(w, h, d));
      this.rims!.setMatrixAt(i, this.m);
    });
    this.tileInfo.forEach((t, i) => {
      const sh = SLAB - 0.12;
      this.m.compose(this.v.set(this.wx(t.x + 0.5), -SLAB + sh / 2, this.wz(t.y + 0.5)), this.q.identity(), new THREE.Vector3(1, sh, 1));
      this.rims!.setMatrixAt(boxes.length + i, this.m);
    });
    this.board.add(this.rims);
  }

  private paintTiles(saved: Zone): void {
    const tiles = this.tiles;
    if (!tiles) return;
    this.tileInfo.forEach((t, i) => {
      if (!t.zone) this.c.copy(t.alt ? this.tileB : this.tileA);
      else if (t.zone.kind === "G") {
        this.c.copy(t.alt ? this.tileB : this.tileA).lerp(LOCK, 0.62).lerp(t.alt ? GREEN_B : GREEN_A, this.goalGlow);
      } else {
        this.c.copy(t.alt ? GREEN_B : GREEN_A);
        // El punto de control sin usar va mas palido; el que te guarda, pleno.
        if (t.zone.kind === "C" && t.zone !== saved) this.c.lerp(this.tileA, 0.45);
      }
      tiles.setColorAt(i, this.c);
    });
    if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
  }

  private buildPlayer(): void {
    const s = PLAYER_HALF * 2;
    const body = new THREE.Mesh(
      new RoundedBoxGeometry(s, PLAYER_H, s, 4, 0.085),
      new THREE.MeshPhysicalMaterial({ color: "#e5342b", roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }),
    );
    body.position.y = PLAYER_H / 2;
    body.castShadow = true;
    this.player.add(body);
    const whiteMat = new THREE.MeshBasicMaterial({ color: "#fffdf7" });
    const darkMat = new THREE.MeshBasicMaterial({ color: "#1c1633" });
    const disc = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
    for (const side of [-1, 1]) {
      const white = new THREE.Mesh(disc, whiteMat);
      const pupil = new THREE.Mesh(disc, darkMat);
      this.player.add(white, pupil);
      this.eyes.push({ white, pupil, side });
    }
  }

  // ---------- Efectos ----------

  /** Se rompe el cuadrado y queda la marca en el piso. */
  burst(x: number, y: number, dx: number, dy: number): void {
    const m = this.markCount % MAX_MARKS;
    this.m.compose(
      this.v.set(this.wx(x), 0.008, this.wz(y)),
      this.q.setFromAxisAngle(this.axis.set(0, 1, 0), Math.random() * 6.3),
      new THREE.Vector3(1, 1, 1).multiplyScalar(0.8 + Math.random() * 0.4),
    );
    this.marks.setMatrixAt(m, this.m);
    this.marks.instanceMatrix.needsUpdate = true;
    this.markCount++;
    this.marks.count = Math.min(this.markCount, MAX_MARKS);

    for (let i = 0; i < 27; i++) {
      const ox = ((i % 3) - 1) * 0.2;
      const oz = ((Math.floor(i / 3) % 3) - 1) * 0.2;
      const a = Math.random() * 6.3;
      const sp = 0.8 + Math.random() * 2.2;
      this.shards.push({
        p: new THREE.Vector3(this.wx(x) + ox, 0.1 + Math.floor(i / 9) * 0.15, this.wz(y) + oz),
        v: new THREE.Vector3(Math.cos(a) * sp + ox * 6 + dx * 1.6, 2 + Math.random() * 3, Math.sin(a) * sp + oz * 6 + dy * 1.6),
        r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0),
        s: 0.6 + Math.random() * 0.6,
        life: SHARD_LIFE * (0.7 + Math.random() * 0.3),
      });
    }
    while (this.shards.length > MAX_SHARDS) this.shards.shift();
    this.shake = 1;
  }

  // ---------- Cuadro ----------

  render(f: FrameView): void {
    if (!this.level) return;
    this.watchSpeed(f.dt);
    this.drawTiles(f);
    this.drawBalls(f);
    this.drawCoins(f);
    this.drawPlayer(f);
    this.drawShards(f.dt);
    this.drawGhosts(f.ghosts);

    this.shake = Math.max(0, this.shake - f.dt * 5);
    const k = this.shake * this.shake * 0.09;
    this.board.position.set(Math.sin(f.time * 71) * k, 0, Math.cos(f.time * 83) * k);
    this.gl.render(this.scene, this.camera);
  }

  /** Un equipo que no llega pierde nitidez y despues sombras, nunca fluidez. */
  private watchSpeed(dt: number): void {
    // Un cuadro suelto larguisimo es una pestaña que volvio, no un equipo lento.
    if (this.thrift >= 2 || dt <= 0 || dt >= 0.1) return;
    this.frameAvg += (dt - this.frameAvg) * 0.05;
    this.slowT = this.frameAvg > SLOW_FRAME ? this.slowT + dt : 0;
    if (this.slowT < SLOW_FOR) return;
    this.slowT = 0;
    this.thrift++;
    if (this.thrift === 1) this.fit();
    else this.sun.castShadow = false;
  }

  private drawTiles(f: FrameView): void {
    const goal = f.goalOpen ? 1 : 0;
    const was = this.goalGlow;
    this.goalGlow += (goal - this.goalGlow) * Math.min(1, f.dt * 9);
    if (Math.abs(was - this.goalGlow) > 0.001 || this.savedZone !== f.saved) {
      this.savedZone = f.saved;
      this.paintTiles(f.saved);
    }
    if (f.enter === this.lastEnter) return;
    this.lastEnter = f.enter;
    const tiles = this.tiles!;
    this.tileInfo.forEach((t, i) => {
      // Las baldosas caen en su lugar en una ola que sale de la zona de arranque.
      const k = Math.min(1, Math.max(0, f.enter * 1.7 - t.order * 0.7));
      const e = 1 - (1 - k) ** 3;
      this.v.set(this.wx(t.x + 0.5), -0.12 + (1 - e) * 1.1, this.wz(t.y + 0.5));
      this.m.compose(this.v, this.q.identity(), this.axis.set(e || 0.0001, 1, e || 0.0001));
      tiles.setMatrixAt(i, this.m);
    });
    tiles.instanceMatrix.needsUpdate = true;
  }
  private savedZone: Zone | null = null;

  private drawBalls(f: FrameView): void {
    const mesh = this.balls!;
    const grow = Math.min(1, Math.max(0, f.enter * 2.5 - 1.5));
    const scale = this.axis.set(1, 1, 1).multiplyScalar(grow || 0.0001).clone();
    f.balls.forEach((b, i) => {
      const prev = this.ballPrev[i];
      if (prev) {
        const dx = b.x - prev.x;
        const dy = b.y - prev.y;
        const d = Math.hypot(dx, dy);
        if (d > 1e-5 && d < 1) {
          // Rodar sin patinar: gira alrededor del eje perpendicular al avance.
          this.q.setFromAxisAngle(this.axis.set(dy / d, 0, -dx / d), d / BALL_R);
          this.ballRot[i].premultiply(this.q);
        }
        prev.x = b.x;
        prev.y = b.y;
      } else this.ballPrev[i] = { x: b.x, y: b.y };
      this.m.compose(this.v.set(this.wx(b.x), BALL_R, this.wz(b.y)), this.ballRot[i], scale);
      mesh.setMatrixAt(i, this.m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  private drawCoins(f: FrameView): void {
    this.coins.forEach((g, i) => {
      this.coinPop[i] += ((f.taken[i] ? 0 : 1) - this.coinPop[i]) * Math.min(1, f.dt * 14);
      const s = this.coinPop[i];
      g.visible = s > 0.03;
      g.scale.setScalar(s);
      g.position.y = 0.16 + (1 - s) * 0.9;
      const a = f.time * 2.6 + i * 1.3;
      g.rotation.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
    });
  }

  private drawPlayer(f: FrameView): void {
    const p = f.player;
    this.player.visible = p.visible;
    if (!p.visible) return;
    const k = Math.min(1, f.dt * 14);
    this.look.x += (p.dx - this.look.x) * k;
    this.look.y += (p.dy - this.look.y) * k;
    this.lean.x += (p.dx - this.lean.x) * k;
    this.lean.y += (p.dy - this.lean.y) * k;
    let near = 9;
    for (const b of f.balls) near = Math.min(near, Math.hypot(b.x - p.x, b.y - p.y));
    const fear = Math.min(1, Math.max(0, (1.9 - near) / 1.1));
    this.fear += (fear - this.fear) * Math.min(1, f.dt * 10);

    this.player.position.set(this.wx(p.x), 0, this.wz(p.y));
    // Se inclina apenas: la base (lo que choca) no se mueve de su lugar.
    this.player.rotation.set(this.lean.y * 0.09, 0, -this.lean.x * 0.09);
    const pop = p.pop;
    this.player.scale.set(pop, pop, pop);

    const blink = f.time % 3.4 < 0.11 && this.fear < 0.3 ? 0 : 1;
    const r = 0.085 + this.fear * 0.028;
    for (const e of this.eyes) {
      const x = e.side * 0.125 + this.look.x * 0.055;
      const z = -0.02 + this.look.y * 0.06;
      e.white.position.set(x, PLAYER_H + 0.006, z);
      e.white.scale.set(r, 1, r);
      e.white.visible = blink === 1;
      const pr = 0.046 - this.fear * 0.012;
      e.pupil.position.set(x + this.look.x * 0.035, PLAYER_H + 0.011, z + this.look.y * 0.035);
      // Al parpadear queda solo la linea oscura del ojo cerrado.
      e.pupil.scale.set(blink === 1 ? pr : r, 1, pr * (blink === 1 ? 1 : 0.35));
    }
  }

  private drawShards(dt: number): void {
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shards.splice(i, 1);
        continue;
      }
      s.v.y -= 16 * dt;
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < 0.07 && s.v.y < 0) {
        s.p.y = 0.07;
        s.v.y *= -0.35;
        s.v.x *= 0.6;
        s.v.z *= 0.6;
      }
      s.r.x += dt * 7;
      s.r.y += dt * 5;
    }
    this.shards.forEach((s, i) => {
      const k = s.s * Math.min(1, s.life * 4);
      this.m.compose(s.p, this.q.setFromEuler(s.r), this.v.set(k, k, k));
      this.shardMesh.setMatrixAt(i, this.m);
    });
    this.shardMesh.count = this.shards.length;
    this.shardMesh.instanceMatrix.needsUpdate = true;
  }

  /** Los demas: calcos chatos en el piso, sin sombra y debajo de todo. */
  private drawGhosts(list: GhostView[]): void {
    const alive = new Set(list.map((g) => g.id));
    for (const [id, g] of this.ghosts) if (!alive.has(id)) g.mesh.visible = false;
    for (const g of list) {
      let e = this.ghosts.get(g.id);
      if (!e) {
        const mat = new THREE.MeshBasicMaterial({ map: ghostTexture(g.initial, g.color), transparent: true, depthWrite: false, toneMapped: false });
        const mesh = new THREE.Mesh(this.ghostGeo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.renderOrder = 2;
        this.scene.add(mesh);
        e = { mesh, key: g.id };
        this.ghosts.set(g.id, e);
      }
      e.mesh.visible = true;
      e.mesh.position.set(this.wx(g.x), 0.014, this.wz(g.y));
      e.mesh.material.opacity = g.alpha;
    }
  }

  // ---------- Camara ----------

  private wx(x: number): number {
    return x - (this.level?.w ?? 0) / 2;
  }

  private wz(y: number): number {
    return y - (this.level?.h ?? 0) / 2;
  }

  /** Encuadra el tablero en lo que dejan libre los margenes del HUD. */
  private fit(): void {
    const W = Math.max(1, window.innerWidth);
    const H = Math.max(1, window.innerHeight);
    this.gl.setPixelRatio(Math.min(this.thrift > 0 ? 1 : 2, window.devicePixelRatio || 1));
    this.gl.setSize(W, H);
    if (!this.level) return;
    const bw = this.level.w + RIM_W * 2 + 0.3;
    const bh = (this.level.h + RIM_W * 2) * Math.cos(TILT) + (SLAB + RIM_TOP) * Math.sin(TILT) + 0.3;
    const m = this.margins;
    const freeW = Math.max(80, W - m.left - m.right);
    const freeH = Math.max(80, H - m.top - m.bottom);
    /** Pixeles por casilla, con tope para que un nivel chico no quede gigante. */
    const px = Math.min(freeW / bw, freeH / bh, 74);
    const cx = (m.left - m.right) / 2 / px;
    const cy = (m.top - m.bottom) / 2 / px;
    const c = this.camera;
    c.left = -W / 2 / px - cx;
    c.right = W / 2 / px - cx;
    c.top = H / 2 / px + cy;
    c.bottom = -H / 2 / px + cy;
    c.position.set(0, Math.cos(TILT) * 40, Math.sin(TILT) * 40);
    c.lookAt(0, -0.12, 0);
    c.updateProjectionMatrix();
  }

  get currentChapter(): Chapter | null {
    return this.chapter;
  }
}

// ---------- Texturas dibujadas ----------

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Vidrio con una veta clara: en gris, lo tiñe el color de la bolita del capitulo. */
function marbleTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 128, (g) => {
    g.fillStyle = "#d4d4d4";
    g.fillRect(0, 0, 256, 128);
    // Dos vetas anchas que dan la vuelta: se tienen que leer con la bolita en 30 px.
    const band = (y: number, w: number, color: string, amp: number): void => {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      for (let x = -8; x <= 264; x += 4) {
        const yy = y + Math.sin((x / 256) * Math.PI * 2) * amp;
        if (x < 0) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
    };
    band(64, 34, "#a8a8a8", 24);
    band(64, 20, "#ffffff", 24);
  });
}

/** La mesa: luz de ventana que cae desde arriba a la izquierda, con grano fino. */
function tableTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 512, (g) => {
    const l = g.createRadialGradient(236, 232, 10, 256, 256, 190);
    l.addColorStop(0, "#ffffff");
    l.addColorStop(0.45, "#f1f1f1");
    l.addColorStop(1, "#c4c4c4");
    g.fillStyle = l;
    g.fillRect(0, 0, 512, 512);
    const d = g.getImageData(0, 0, 512, 512);
    for (let i = 0; i < d.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 5;
      for (let k = 0; k < 3; k++) d.data[i + k] += n;
    }
    g.putImageData(d, 0, 0);
  });
}

/** La marca de una muerte: un cuadradito gastado, no una mancha de sangre. */
function splatTexture(): THREE.CanvasTexture {
  return canvasTexture(64, 64, (g) => {
    g.fillStyle = "#fff";
    g.beginPath();
    g.roundRect(12, 12, 40, 40, 9);
    g.fill();
    for (const [x, y, s] of [[4, 18, 6], [54, 40, 7], [24, 3, 5], [42, 56, 6]]) {
      g.beginPath();
      g.roundRect(x, y, s, s, 1.5);
      g.fill();
    }
  });
}

function ghostTexture(initial: string, color: string): THREE.CanvasTexture {
  return canvasTexture(96, 96, (g) => {
    g.fillStyle = color;
    g.globalAlpha = 0.28;
    g.beginPath();
    g.roundRect(6, 6, 84, 84, 16);
    g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = color;
    g.lineWidth = 7;
    g.stroke();
    g.fillStyle = color;
    g.font = "800 50px 'Bricolage Grotesque', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(initial, 48, 52);
  });
}
