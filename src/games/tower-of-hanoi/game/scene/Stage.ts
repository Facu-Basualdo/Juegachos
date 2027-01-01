import * as THREE from "three";
import { PEG_COUNT } from "../constants";
import { DiscMotion } from "./DiscMotion";
import { BASE_HALF_D, BASE_HALF_W, DISC_H, SPACING, buildDisc, buildStand, disposeTree, levelY, liftY, pegX } from "./toy";
import { Workshop } from "./workshop";

const FOV = 26;
const PITCH = 0.36;
/** Por debajo de esto (promedio en segundos por cuadro) se baja la resolución. */
const SLOW_FRAME = 1 / 42;
/** Virutas que saltan al ganar. */
const CHIPS = 46;

/** Recorte de pantalla (px) donde tiene que entrar el juguete. */
export interface FrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * La escena: renderer, cámara, juguete y animación. No sabe de reglas; recibe las pilas
 * ya resueltas (`render`) y traduce puntos de pantalla a varillas (`pegAt`).
 */
export class Stage {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 200);
  private readonly workshop: Workshop;
  private readonly reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  private stand: THREE.Group | null = null;
  private discs: DiscMotion[] = [];
  private discBodies: THREE.Group[] = [];
  private discCount = 0;
  private lifted: DiscMotion | null = null;
  private liftedPeg = 0;
  private dragging = false;

  private frame: FrameRect = { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
  private readonly shot = { dist: 0, ox: 0, oy: 0, look: 2 };
  private readonly goal = { dist: 0, ox: 0, oy: 0, look: 2 };
  private pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  private avgFrame = 1 / 60;
  private sinceScale = 0;
  private width = 0;
  private height = 0;

  private readonly ray = new THREE.Raycaster();
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private readonly ndc = new THREE.Vector2();
  private readonly hit = new THREE.Vector3();

  private readonly chips: THREE.InstancedMesh;
  private readonly chipState = new Float32Array(CHIPS * 7);
  private chipTime = 99;
  private readonly m4 = new THREE.Matrix4();
  private readonly quat = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3(1, 1, 1);

  /** El disco tocó la pila: lo usa el sonido. */
  onLand: ((size: number, speed: number) => void) | null = null;

  constructor(parent: HTMLElement) {
    const low = window.matchMedia("(pointer: coarse)").matches;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.canvas = this.renderer.domElement;
    this.canvas.className = "stage";
    this.canvas.setAttribute("aria-hidden", "true");
    parent.append(this.canvas);
    this.workshop = new Workshop(this.scene, this.renderer, low);
    this.workshop.setMotes(!this.reduced.matches);

    this.chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.02, 0.07), new THREE.MeshStandardMaterial({ color: "#f3d29b", roughness: 0.8 }), CHIPS);
    this.chips.visible = false;
    this.chips.frustumCulled = false;
    this.scene.add(this.chips);

    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  private resize(): void {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height);
    this.aim(true);
  }

  // --- Cámara -----------------------------------------------------------------

  /** Encuadra el juguete en un recorte de la pantalla. */
  setFrame(rect: FrameRect, snap = false): void {
    this.frame = rect;
    this.aim(snap || this.reduced.matches);
  }

  private aim(snap: boolean): void {
    const discs = Math.max(3, this.discCount);
    const top = liftY(discs) + DISC_H + 0.15;
    const boxH = top * Math.cos(PITCH) + BASE_HALF_D * 2 * Math.sin(PITCH);
    // El frente queda más cerca que el plano de las varillas: de ahí el margen.
    const ppu = Math.min(this.frame.w / (BASE_HALF_W * 2 * 1.07), this.frame.h / (boxH * 1.04), 150);
    const g = this.goal;
    g.dist = this.height / (2 * Math.tan((FOV * Math.PI) / 360) * ppu);
    g.ox = this.frame.x + this.frame.w / 2 - this.width / 2;
    g.oy = this.frame.y + this.frame.h / 2 - this.height / 2;
    g.look = top / 2 - 0.05;
    if (snap || this.shot.dist === 0) Object.assign(this.shot, g);
    this.applyShot();
  }

  private applyShot(): void {
    const s = this.shot;
    this.camera.aspect = this.width / this.height;
    this.camera.position.set(0, s.look + Math.sin(PITCH) * s.dist, Math.cos(PITCH) * s.dist);
    this.camera.lookAt(0, s.look, 0);
    this.camera.setViewOffset(this.width, this.height, -s.ox, -s.oy, this.width, this.height);
    this.camera.updateMatrixWorld();
  }

  // --- Juguete ----------------------------------------------------------------

  /** Arma el juguete con `discs` discos. Si ya está armado así, no reconstruye nada. */
  setup(discs: number): void {
    this.lifted = null;
    this.dragging = false;
    this.chips.visible = false;
    if (discs === this.discCount) return;
    if (this.stand) {
      this.scene.remove(this.stand, ...this.discBodies);
      disposeTree(this.stand);
      this.discBodies.forEach(disposeTree);
    }
    this.discCount = discs;
    this.stand = buildStand(discs);
    this.discBodies = [];
    this.discs = [];
    for (let size = 1; size <= discs; size++) {
      const body = buildDisc(size, discs);
      this.discBodies.push(body);
      this.discs.push(new DiscMotion(size, body, this.landed));
    }
    this.scene.add(this.stand, ...this.discBodies);
    this.aim(false);
  }

  private landed = (size: number, speed: number): void => {
    this.onLand?.(size, speed);
  };

  /** Lleva cada disco a donde dicen las pilas. `snap` los coloca sin animar. */
  render(pegs: number[][], selected: number | null, snap = false): void {
    const clear = liftY(this.discCount);
    const before = this.lifted;
    this.lifted = null;
    for (let p = 0; p < pegs.length; p++) {
      const stack = pegs[p];
      for (let i = 0; i < stack.length; i++) {
        const disc = this.discs[stack[i] - 1];
        if (!disc) continue;
        const up = selected === p && i === stack.length - 1;
        if (snap) disc.place(pegX(p), levelY(i));
        if (up) {
          this.lifted = disc;
          this.liftedPeg = p;
          disc.lift(pegX(p), clear);
        } else if (!snap && (disc === before || this.moved(disc, p, i))) {
          disc.send(pegX(p), levelY(i), clear);
        }
        this.home[disc.size] = p * 16 + i;
      }
    }
    this.dragging = false;
  }

  /** Varilla y nivel que ya se le pidió a cada disco, para mandar solo a los que cambian. */
  private readonly home: number[] = [];
  private moved(disc: DiscMotion, p: number, i: number): boolean {
    return this.home[disc.size] !== p * 16 + i;
  }

  /** Movimiento inválido: el disco se niega y el que lo bloquea acusa el golpe. */
  refuse(disc: number, blocker: number): void {
    this.discs[disc - 1]?.refuse();
    this.discs[blocker - 1]?.bump();
  }

  // --- Puntero ----------------------------------------------------------------

  private project(x: number, y: number): THREE.Vector3 | null {
    this.ndc.set((x / this.width) * 2 - 1, 1 - (y / this.height) * 2);
    this.ray.setFromCamera(this.ndc, this.camera);
    return this.ray.ray.intersectPlane(this.plane, this.hit);
  }

  /** Varilla bajo un punto de la pantalla, o null si cae lejos del juguete. */
  pegAt(x: number, y: number): number | null {
    const p = this.project(x, y);
    if (!p || p.y < -2.4 || p.y > liftY(this.discCount) + 2.2) return null;
    if (Math.abs(p.x) > BASE_HALF_W + 0.5) return null;
    return Math.max(0, Math.min(PEG_COUNT - 1, Math.round(p.x / SPACING) + 1));
  }

  dragLifted(x: number, y: number): void {
    const p = this.project(x, y);
    if (!p || !this.lifted) return;
    this.dragging = true;
    this.lifted.dragTo(Math.max(-BASE_HALF_W, Math.min(BASE_HALF_W, p.x)), Math.min(p.y - DISC_H / 2, liftY(this.discCount) + 1.6));
  }

  /** Con el mouse encima de una varilla, el disco levantado se asoma hacia ella. */
  hover(peg: number | null): void {
    if (!this.lifted || this.dragging) return;
    const home = pegX(this.liftedPeg);
    this.lifted.lean(peg === null ? home : home + (pegX(peg) - home) * 0.14);
  }

  // --- Festejo y cuadro -------------------------------------------------------

  celebrate(): void {
    if (this.reduced.matches) return;
    const top = levelY(this.discCount);
    for (let i = 0; i < CHIPS; i++) {
      const a = (i / CHIPS) * Math.PI * 2;
      const k = i * 7;
      const s = 1.6 + ((i * 37) % 17) / 8;
      this.chipState.set([pegX(2) + Math.cos(a) * 0.5, top, Math.sin(a) * 0.5, Math.cos(a) * s, 4.5 + ((i * 53) % 19) / 5, Math.sin(a) * s, a * 3], k);
    }
    this.chipTime = 0;
    this.chips.visible = true;
  }

  private updateChips(dt: number): void {
    if (!this.chips.visible) return;
    this.chipTime += dt;
    for (let i = 0; i < CHIPS; i++) {
      const k = i * 7;
      const s = this.chipState;
      const ground = s[k + 1] <= 0.03;
      if (!ground) {
        s[k + 4] -= 15 * dt;
        // La viruta pesa poco: el aire la frena al bajar.
        if (s[k + 4] < -3.2) s[k + 4] = -3.2;
        s[k] += s[k + 3] * dt;
        s[k + 1] = Math.max(0.02, s[k + 1] + s[k + 4] * dt);
        s[k + 2] += s[k + 5] * dt;
        s[k + 6] += dt * 7;
      }
      this.euler.set(ground ? 0 : s[k + 6], s[k + 6] * 0.7, ground ? 0 : s[k + 6] * 0.4);
      this.chips.setMatrixAt(i, this.m4.compose(this.v1.set(s[k], s[k + 1], s[k + 2]), this.quat.setFromEuler(this.euler), this.v2));
    }
    this.chips.instanceMatrix.needsUpdate = true;
  }

  /** En un equipo lento afloja la nitidez de a poco, antes que los cuadros. */
  private adapt(dt: number): void {
    this.sinceScale += dt;
    // Un cuadro suelto de 100 ms es una pestaña que volvió, no un equipo lento.
    if (dt < 0.09) this.avgFrame += (dt - this.avgFrame) * 0.03;
    if (this.sinceScale < 2.5 || this.avgFrame < SLOW_FRAME || this.pixelRatio <= 1) return;
    this.pixelRatio = Math.max(1, this.pixelRatio - 0.35);
    this.sinceScale = 0;
    this.avgFrame = 1 / 60;
    this.renderer.setPixelRatio(this.pixelRatio);
  }

  update(dt: number): void {
    this.adapt(dt);
    const k = 1 - Math.exp(-5.5 * dt);
    const s = this.shot;
    const g = this.goal;
    // En escala logarítmica: acercarse y alejarse se sienten igual de rápido.
    s.dist *= Math.pow(g.dist / s.dist, k);
    s.ox += (g.ox - s.ox) * k;
    s.oy += (g.oy - s.oy) * k;
    s.look += (g.look - s.look) * k;
    this.applyShot();
    for (const d of this.discs) d.update(dt);
    this.updateChips(dt);
    this.workshop.update(this.reduced.matches ? 0 : dt);
    this.renderer.render(this.scene, this.camera);
  }
}
