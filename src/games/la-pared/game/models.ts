import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { at, grainNormals, merge, paint, smooth } from "./geo";
import { R, skeleton, type Shape } from "./poses";

/** Color de enterito por asiento. El primero es el del juego solo. */
export const SEATS = ["#ff4b3e", "#3d8bff", "#ffb01f", "#8a4dff", "#3ecb5a", "#ff7ad1", "#dfe4f2", "#ff7a1a"];

const SKIN = ["#ffc79a", "#e8a273", "#c57f4e", "#ffd3ae", "#9a5f3a", "#f2b184", "#d9925f", "#ffcfa3"];
const HAIR = ["#3a2018", "#d9a441", "#1c1420", "#a8481f", "#2a1a30", "#6b3a1c", "#e6e0d8", "#5a2a6b"];

export type Face = "calm" | "focus" | "happy" | "scared" | "wet";

/** Geometrias compartidas por todos los concursantes. */
let shared: Record<string, THREE.BufferGeometry> | null = null;

function build(): Record<string, THREE.BufferGeometry> {
  const ball = (r: number, d = 3) => smooth(new THREE.IcosahedronGeometry(r, d));
  return {
    // Torso con panza: origen en la cadera.
    torso: merge([
      at(ball(1, 4), 0, 0.3, 0, 0, 0, 0, R.torso, 0.47, 0.29),
      at(ball(1, 4), 0, 0.12, 0.1, 0, 0, 0, R.torso * 0.98, 0.31, 0.3),
      at(ball(1, 3), 0, -0.04, -0.05, 0, 0, 0, R.torso * 0.95, 0.2, 0.27),
    ]),
    belt: at(new THREE.TorusGeometry(0.305, 0.04, 8, 30), 0, 0.02, 0.0, Math.PI / 2, 0, 0, 1.06, 1, 1),
    collar: at(new THREE.TorusGeometry(0.16, 0.045, 8, 22), 0, 0.71, 0, Math.PI / 2),
    // Hueso de largo 1 sobre +y: se escala entre dos articulaciones.
    limb: smooth(new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).translate(0, 0.5, 0)),
    joint: ball(1, 2),
    hand: merge([at(ball(1, 2), 0, 0, 0, 0, 0, 0, 0.15, 0.16, 0.12), at(ball(1, 1), 0.1, 0.05, 0.02, 0, 0, 0, 0.055, 0.09, 0.055)]),
    shoe: merge([
      paint(at(ball(1, 3), 0, 0, 0.07, 0, 0, 0, 0.16, 0.12, 0.25), "#fff4df"),
      paint(at(new RoundedBoxGeometry(0.33, 0.07, 0.52, 3, 0.03), 0, -0.08, 0.07), "#ff5fa2"),
    ]),
    head: at(ball(1, 4), 0, 0, 0, 0, 0, 0, R.head, R.head * 1.02, R.head * 0.95),
    ears: merge([at(ball(1, 2), -0.29, -0.02, 0, 0, 0, 0, 0.06, 0.09, 0.06), at(ball(1, 2), 0.29, -0.02, 0, 0, 0, 0, 0.06, 0.09, 0.06), at(ball(1, 2), 0, -0.05, 0.29, 0, 0, 0, 0.07, 0.065, 0.07)]),
    band: at(new THREE.TorusGeometry(0.285, 0.042, 8, 30), 0, 0.135, -0.005, Math.PI / 2 - 0.12, 0, 0, 1.02, 1, 1.5),
    eyes: merge(
      [-1, 1].flatMap((s) => [
        paint(at(ball(1, 2), s * 0.105, 0.03, 0.245, 0, 0, 0, 0.075, 0.088, 0.05), "#ffffff"),
        paint(at(ball(1, 2), s * 0.1, 0.025, 0.287, 0, 0, 0, 0.036, 0.044, 0.02), "#1f0d2d"),
      ]),
    ),
    brows: merge([-1, 1].map((s) => at(new THREE.CapsuleGeometry(0.018, 0.09, 3, 6), s * 0.105, 0.112, 0.287, 0, 0, Math.PI / 2 + s * 0.12))),
    smile: at(new THREE.TorusGeometry(0.1, 0.022, 6, 16, Math.PI), 0, -0.1, 0.262, 0.35, 0, Math.PI),
    grin: merge([paint(at(new THREE.CircleGeometry(0.115, 20, Math.PI, Math.PI), 0, -0.085, 0.283, 0.25), "#7a1030"), paint(at(new THREE.PlaneGeometry(0.2, 0.04), 0, -0.106, 0.287, 0.25), "#ffffff")]),
    ooo: at(ball(1, 2), 0, -0.135, 0.258, 0, 0, 0, 0.06, 0.08, 0.03),
    flat: at(new THREE.CapsuleGeometry(0.018, 0.1, 3, 6), 0, -0.13, 0.268, 0, 0, Math.PI / 2),
    // Peinados: uno por asiento, asi se distinguen tambien de espaldas.
    hair0: merge([at(ball(1, 3), 0, 0.12, -0.05, 0, 0, 0, 0.31, 0.25, 0.3), at(ball(1, 2), 0, -0.12, -0.2, 0, 0, 0, 0.24, 0.24, 0.13)]),
    hair1: merge(Array.from({ length: 9 }, (_, i) => at(new THREE.ConeGeometry(0.075, 0.3, 7), Math.sin(i * 2.4) * 0.17 * (i ? 1 : 0), 0.32, Math.cos(i * 2.4) * 0.17 * (i ? 1 : 0) - 0.03, Math.cos(i * 2.4) * 0.5 * (i ? 1 : 0), 0, -Math.sin(i * 2.4) * 0.6 * (i ? 1 : 0)))),
    hair2: merge([at(ball(1, 3), 0, 0.14, -0.04, 0, 0, 0, 0.3, 0.22, 0.29), at(ball(1, 3), 0, 0.42, -0.06, 0, 0, 0, 0.15, 0.15, 0.15)]),
    hair3: merge(Array.from({ length: 22 }, (_, i) => {
      const y = 1 - (i / 21) * 1.35;
      const k = Math.sqrt(Math.max(0, 1 - y * y));
      const a = i * 2.4;
      return at(ball(1, 1), Math.cos(a) * k * 0.27, y * 0.27 + 0.08, Math.sin(a) * k * 0.27 - 0.09, 0, 0, 0, 0.13);
    })),
    hair4: merge(Array.from({ length: 7 }, (_, i) => at(new THREE.ConeGeometry(0.07, 0.34 - Math.abs(i - 3) * 0.03, 5), 0, 0.3 - Math.abs(i - 2) * 0.05, 0.2 - i * 0.085, -0.5 + i * 0.28, 0, 0, 0.7, 1, 1.4))),
    hair5: merge([at(ball(1, 3), 0, 0.12, -0.05, 0, 0, 0, 0.31, 0.24, 0.3), at(ball(1, 2), -0.32, 0.02, -0.1, 0, 0, 0, 0.11, 0.19, 0.11), at(ball(1, 2), 0.32, 0.02, -0.1, 0, 0, 0, 0.11, 0.19, 0.11)]),
    hair6: merge([at(ball(1, 2), -0.24, 0.02, -0.08, 0, 0, 0, 0.1, 0.15, 0.17), at(ball(1, 2), 0.24, 0.02, -0.08, 0, 0, 0, 0.1, 0.15, 0.17), at(ball(1, 2), 0, -0.05, -0.22, 0, 0, 0, 0.22, 0.14, 0.09)]),
    hair7: merge([at(ball(1, 3), 0, 0.17, -0.03, 0, 0, 0, 0.32, 0.23, 0.31), at(ball(1, 2), 0.06, 0.3, 0.2, 0, 0, 0.3, 0.2, 0.11, 0.13)]),
    duck: merge([
      paint(at(new THREE.TorusGeometry(0.52, 0.19, 14, 30), 0, 0, 0, Math.PI / 2), "#ffd23f"),
      paint(at(ball(1, 3), 0, 0.42, 0.58, 0, 0, 0, 0.23), "#ffd23f"),
      paint(at(ball(1, 2), 0, 0.2, 0.56, 0, 0, 0, 0.14, 0.2, 0.14), "#ffd23f"),
      paint(at(ball(1, 2), 0, 0.37, 0.8, 0, 0, 0, 0.12, 0.05, 0.11), "#ff7a1a"),
      paint(at(ball(1, 1), -0.09, 0.49, 0.76, 0, 0, 0, 0.035), "#1f0d2d"),
      paint(at(ball(1, 1), 0.09, 0.49, 0.76, 0, 0, 0, 0.035), "#1f0d2d"),
    ]),
  };
}

function numberTexture(n: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff4df";
  x.beginPath();
  x.arc(64, 64, 60, 0, 7);
  x.fill();
  x.lineWidth = 7;
  x.strokeStyle = "#2b1048";
  x.stroke();
  x.fillStyle = "#2b1048";
  x.font = "900 86px 'Lilita One', 'Arial Black', sans-serif";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(String(n), 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Materials {
  readonly shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 });
  readonly matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  readonly metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.8 });
  readonly foam: THREE.MeshStandardMaterial;
  readonly dark = new THREE.MeshStandardMaterial({ color: "#5a1030", roughness: 0.6 });

  constructor() {
    this.foam = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, normalMap: grainNormals(128, 34, 3.6), normalScale: new THREE.Vector2(0.55, 0.55) });
  }
}

const V = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Un hueso: cilindro entre dos puntos mas una bola en cada punta. */
class Limb {
  private readonly tube: THREE.Mesh;
  private readonly end: THREE.Mesh;
  private readonly start: THREE.Mesh;
  private readonly r: number;

  constructor(parent: THREE.Object3D, g: Record<string, THREE.BufferGeometry>, m: THREE.Material, r: number) {
    this.tube = new THREE.Mesh(g.limb, m);
    this.end = new THREE.Mesh(g.joint, m);
    this.start = new THREE.Mesh(g.joint, m);
    this.start.scale.setScalar(r * 1.04);
    this.tube.castShadow = this.end.castShadow = true;
    this.end.scale.setScalar(r);
    this.r = r;
    parent.add(this.tube, this.end, this.start);
  }

  paint(m: THREE.Material): void {
    this.tube.material = this.end.material = this.start.material = m;
  }

  set(ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
    V.set(bx - ax, by - ay, bz - az);
    const l = V.length() || 0.001;
    this.tube.position.set(ax, ay, az);
    this.tube.scale.set(this.r, l, this.r);
    this.tube.quaternion.setFromUnitVectors(UP, V.multiplyScalar(1 / l));
    this.end.position.set(bx, by, bz);
    this.start.position.set(ax, ay, az);
  }
}

/**
 * Un concursante. Mira a -z (a la pared); el esqueleto es el mismo que hace el agujero
 * (`poses.ts`). Los cambios de pose van con resorte.
 */
export class Contestant {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly suit: THREE.MeshPhysicalMaterial;
  private readonly bad: THREE.MeshStandardMaterial;
  private readonly torso: THREE.Mesh;
  private readonly head = new THREE.Group();
  private readonly limbs: Limb[] = [];
  private readonly hands: THREE.Mesh[] = [];
  private readonly shoes: THREE.Mesh[] = [];
  private readonly mouths: Record<string, THREE.Mesh> = {};
  private readonly brows: THREE.Mesh;
  readonly duck: THREE.Mesh;
  private readonly cur: Shape = { l: 0, r: 0, open: 0, lift: 0, c: 0 };
  private readonly vel: Shape = { l: 0, r: 0, open: 0, lift: 0, c: 0 };
  /** Hacia donde mira: 0 = la pared, 1 = la camara. */
  private turn = 0;

  constructor(mats: Materials, seat: number, number: number) {
    const g = (shared ??= build());
    this.suit = new THREE.MeshPhysicalMaterial({ color: SEATS[seat % 8], roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.28 });
    this.bad = new THREE.MeshStandardMaterial({ color: "#ff3b30", emissive: "#ff1a10", emissiveIntensity: 0.9, roughness: 0.4 });
    const skin = new THREE.MeshStandardMaterial({ color: SKIN[seat % 8], roughness: 0.62 });
    const hair = new THREE.MeshStandardMaterial({ color: HAIR[seat % 8], roughness: 0.7 });
    const cream = new THREE.MeshStandardMaterial({ color: "#fff4df", roughness: 0.6 });
    const mesh = (p: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material) => {
      const o = new THREE.Mesh(geo, m);
      o.castShadow = true;
      p.add(o);
      return o;
    };
    this.root.add(this.body);
    this.torso = mesh(this.body, g.torso, this.suit);
    mesh(this.torso, g.collar, cream);
    mesh(this.torso, g.belt, cream);
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.17, 28), new THREE.MeshStandardMaterial({ map: numberTexture(number), roughness: 0.6 }));
    badge.position.set(0, 0.4, -0.283);
    badge.rotation.set(0.12, Math.PI, 0);
    this.torso.add(badge);
    for (const r of [R.arm, R.arm, R.arm, R.arm, R.leg, R.leg, R.leg, R.leg]) this.limbs.push(new Limb(this.body, g, this.suit, r));
    for (let i = 0; i < 2; i++) {
      this.hands.push(mesh(this.body, g.hand, skin));
      this.shoes.push(mesh(this.body, g.shoe, mats.shiny));
    }
    this.hands[0].scale.x = -1;
    this.body.add(this.head);
    mesh(this.head, g.head, skin);
    mesh(this.head, g.ears, skin);
    mesh(this.head, g.eyes, mats.shiny);
    this.brows = mesh(this.head, g.brows, hair);
    mesh(this.head, g[`hair${seat % 8}`], hair);
    mesh(this.head, g.band, new THREE.MeshStandardMaterial({ color: SEATS[seat % 8], roughness: 0.7 }));
    for (const k of ["smile", "grin", "ooo", "flat"]) this.mouths[k] = mesh(this.head, g[k], k === "grin" ? mats.shiny : mats.dark);
    if (seat % 4 === 2) {
      const m = mesh(this.head, new THREE.CapsuleGeometry(0.032, 0.16, 4, 8), hair);
      m.rotation.z = Math.PI / 2;
      m.position.set(0, -0.072, 0.292);
    }
    this.duck = mesh(this.root, g.duck, mats.shiny);
    this.duck.visible = false;
    this.pose(this.cur, 0, 0, 0);
  }

  /** Late entre amarillo y rojo oscuro: el rojo solo no se distingue del enterito rojo. */
  blink(t: number): void {
    const on = Math.floor(t * 11) % 2 === 0;
    this.bad.color.set(on ? "#ffe11f" : "#8a0010");
    this.bad.emissive.set(on ? "#ffb400" : "#5a0008");
    this.bad.emissiveIntensity = on ? 0.55 : 0.3;
  }

  /** Resalta las partes mal puestas (o las apaga). */
  mark(w: { l: boolean; r: boolean; legs: boolean; c: boolean } | null): void {
    const set = (i: number, on: boolean) => {
      this.limbs[i].paint(on ? this.bad : this.suit);
    };
    for (const i of [0, 1]) set(i, w?.l ?? false);
    for (const i of [2, 3]) set(i, w?.r ?? false);
    for (const i of [4, 5, 6, 7]) set(i, (w?.legs || w?.c) ?? false);
    this.torso.material = w?.c ? this.bad : this.suit;
  }

  face(f: Face): void {
    this.mouths.smile.visible = f === "calm";
    this.mouths.grin.visible = f === "happy";
    this.mouths.ooo.visible = f === "scared";
    this.mouths.flat.visible = f === "focus" || f === "wet";
    this.brows.position.y = f === "scared" ? 0.05 : f === "happy" ? 0.03 : f === "focus" ? -0.03 : 0;
  }

  /** Mueve los resortes hacia `to` y acomoda el cuerpo. `turn` 0-1 lo da vuelta. */
  animate(to: Shape, turn: number, t: number, dt: number, stiff = 420): void {
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      for (const k of ["l", "r", "open", "lift", "c"] as const) {
        this.vel[k] += ((to[k] - this.cur[k]) * stiff - this.vel[k] * 24) * h;
        this.cur[k] += this.vel[k] * h;
      }
    }
    this.turn += (turn - this.turn) * (1 - Math.exp(-13 * dt));
    this.pose(this.cur, this.turn, t, 1);
  }

  private pose(s: Shape, turn: number, t: number, live: number): void {
    // De espaldas la izquierda del cuerpo es la izquierda de la pantalla: x va directo.
    const j = skeleton(s);
    const breath = Math.sin(t * 3.1) * 0.012 * live;
    this.torso.position.set(0, j.hipY, 0);
    this.torso.scale.set(1, 1 + breath, 1 + breath);
    this.head.position.set(0, j.head[1] + breath, 0);
    // El torso mira a -z: se modela mirando a +z y se da vuelta.
    this.torso.rotation.y = Math.PI;
    this.head.rotation.y = Math.PI + Math.sin(t * 1.3) * 0.08 * live;
    const z = 0.02;
    const L = this.limbs;
    L[0].set(j.shL[0], j.shL[1], z, j.elL[0], j.elL[1], z);
    L[1].set(j.elL[0], j.elL[1], z, j.haL[0], j.haL[1], z - 0.03);
    L[2].set(j.shR[0], j.shR[1], z, j.elR[0], j.elR[1], z);
    L[3].set(j.elR[0], j.elR[1], z, j.haR[0], j.haR[1], z - 0.03);
    L[4].set(j.hipL[0], j.hipL[1], 0, j.knL[0], j.knL[1], -0.06 - s.c * 0.08);
    L[5].set(j.knL[0], j.knL[1], -0.06 - s.c * 0.08, j.ftL[0], j.ftL[1] + 0.05, 0);
    L[6].set(j.hipR[0], j.hipR[1], 0, j.knR[0], j.knR[1], -0.06 - s.c * 0.08);
    L[7].set(j.knR[0], j.knR[1], -0.06 - s.c * 0.08, j.ftR[0], j.ftR[1] + 0.05, 0);
    const hand = (i: number, el: [number, number], ha: [number, number]) => {
      const a = Math.atan2(ha[0] - el[0], ha[1] - el[1]);
      this.hands[i].position.set(ha[0] + Math.sin(a) * 0.12, ha[1] + Math.cos(a) * 0.12, -0.02);
      this.hands[i].rotation.set(0, 0, -a);
    };
    hand(0, j.elL, j.haL);
    hand(1, j.elR, j.haR);
    this.shoes[0].position.set(j.ftL[0], j.ftL[1] + 0.02, -0.02);
    this.shoes[1].position.set(j.ftR[0], j.ftR[1] + 0.02, -0.02);
    this.shoes[0].rotation.set(0, Math.PI + 0.25 + s.open * 0.4, 0);
    this.shoes[1].rotation.set(s.lift * 0.5, Math.PI - 0.25 - s.open * 0.4 - s.lift * 0.4, 0);
    this.body.rotation.y = turn * Math.PI;
  }
}

/** El conductor: saco de lentejuelas, jopo y microfono de los largos. */
export function buildHost(mats: Materials): THREE.Group {
  const g = new THREE.Group();
  const ball = (r: number, d = 3) => smooth(new THREE.IcosahedronGeometry(r, d));
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, name = "") => {
    const o = new THREE.Mesh(geo, m);
    o.castShadow = true;
    o.name = name;
    g.add(o);
    return o;
  };
  const sequin = new THREE.MeshStandardMaterial({ color: "#ffd23f", metalness: 0.9, roughness: 0.25, normalMap: grainNormals(128, 46, 7), normalScale: new THREE.Vector2(1.2, 1.2) });
  add(merge([
    at(new THREE.CapsuleGeometry(0.3, 0.55, 8, 20), 0, 1.32, 0, 0, 0, 0, 1, 1, 0.8),
    at(new THREE.CapsuleGeometry(0.1, 0.5, 6, 12), -0.42, 1.35, 0.06, 0.1, 0, -0.28),
    at(new THREE.CapsuleGeometry(0.1, 0.3, 6, 12), 0.4, 1.5, 0.12, -0.5, 0, 0.55),
    at(new THREE.CapsuleGeometry(0.09, 0.3, 6, 12), 0.36, 1.42, 0.34, -1.1, 0, -0.5),
  ]), sequin);
  add(merge([
    paint(at(new THREE.CapsuleGeometry(0.12, 0.75, 6, 12), -0.15, 0.5, 0), "#2b1048"),
    paint(at(new THREE.CapsuleGeometry(0.12, 0.75, 6, 12), 0.15, 0.5, 0), "#2b1048"),
    paint(at(ball(1, 2), -0.16, 0.07, 0.08, 0, 0, 0, 0.12, 0.08, 0.2), "#ffffff"),
    paint(at(ball(1, 2), 0.16, 0.07, 0.08, 0, 0, 0, 0.12, 0.08, 0.2), "#ffffff"),
    paint(at(new THREE.ConeGeometry(0.17, 0.42, 3), 0, 1.6, 0.24, Math.PI, Math.PI / 3, 0, 1, 1, 0.25), "#ffffff"),
    paint(at(ball(1, 2), -0.07, 1.72, 0.29, 0, 0, 0, 0.09, 0.06, 0.04), "#ff5fa2"),
    paint(at(ball(1, 2), 0.07, 1.72, 0.29, 0, 0, 0, 0.09, 0.06, 0.04), "#ff5fa2"),
  ]), mats.shiny);
  const head = new THREE.Group();
  head.name = "head";
  head.position.set(0, 2.08, 0);
  g.add(head);
  const hm = new THREE.Mesh(merge([
    paint(at(ball(1, 4), 0, 0, 0, 0, 0, 0, 0.27, 0.32, 0.26), "#e8a273"),
    paint(at(ball(1, 2), 0, -0.04, 0.27, 0, 0, 0, 0.06, 0.08, 0.07), "#e8a273"),
    paint(at(ball(1, 3), 0, 0.2, -0.05, 0, 0, 0, 0.3, 0.2, 0.29), "#2a1a30"),
    paint(at(ball(1, 3), 0.05, 0.36, 0.13, 0, 0, 0.35, 0.24, 0.15, 0.17), "#2a1a30"),
    paint(at(ball(1, 2), -0.095, 0.05, 0.222, 0, 0, 0, 0.045, 0.05, 0.035), "#ffffff"),
    paint(at(ball(1, 2), 0.095, 0.05, 0.222, 0, 0, 0, 0.045, 0.05, 0.035), "#ffffff"),
    paint(at(ball(1, 1), -0.095, 0.045, 0.25, 0, 0, 0, 0.029), "#1f0d2d"),
    paint(at(ball(1, 1), 0.095, 0.045, 0.25, 0, 0, 0, 0.029), "#1f0d2d"),
    paint(at(new RoundedBoxGeometry(0.24, 0.1, 0.06, 3, 0.03), 0, -0.15, 0.235, 0.1), "#ffffff"),
    paint(at(new THREE.CapsuleGeometry(0.02, 0.22, 3, 6), 0, -0.095, 0.262, 0, 0, Math.PI / 2), "#7a1030"),
    paint(at(new THREE.CapsuleGeometry(0.02, 0.2, 3, 6), 0, -0.205, 0.25, 0, 0, Math.PI / 2), "#7a1030"),
  ]), mats.shiny);
  hm.castShadow = true;
  head.add(hm);
  add(merge([
    paint(at(new THREE.CylinderGeometry(0.03, 0.035, 0.4, 10), 0.2, 1.68, 0.5, 0.35, 0, 0.35), "#d8d8e8"),
    paint(at(ball(1, 2), 0.12, 1.88, 0.56, 0, 0, 0, 0.08), "#3a3a4a"),
  ]), mats.metal);
  return g;
}
