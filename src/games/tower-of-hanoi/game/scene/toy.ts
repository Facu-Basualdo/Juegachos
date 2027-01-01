import * as THREE from "three";
import { LACQUER } from "../constants";
import { woodMaterial } from "./wood";

/** Medidas del juguete, en unidades de escena. */
export const SPACING = 2.95;
export const BASE_TOP = 0.62;
export const DISC_H = 0.42;
const DISC_GAP = 0.012;
const HOLE_R = 0.21;
const ROD_R = 0.135;
const MAX_R = 1.38;
const MIN_R = 0.58;
export const BASE_HALF_W = SPACING + 1.62;
export const BASE_HALF_D = 1.62;

export const pegX = (peg: number): number => (peg - 1) * SPACING;
/** Altura de la cara de abajo del disco que ocupa el nivel `i`. */
export const levelY = (i: number): number => BASE_TOP + 0.05 + i * (DISC_H + DISC_GAP);
export const rodTop = (discs: number): number => levelY(discs) + 0.42;
/** Altura a la que queda un disco levantado: pasa por encima de las varillas. */
export const liftY = (discs: number): number => rodTop(discs) + 0.34;

export function discRadius(size: number, discs: number): number {
  const step = Math.min(0.25, (MAX_R - MIN_R) / Math.max(1, discs - 1));
  return MAX_R - (discs - size) * step;
}

function arc(out: THREE.Vector2[], cx: number, cy: number, r: number, a0: number, a1: number, n = 5): void {
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
}

/** Perfil torneado: cantos romos, un filete en el canto y el agujero con su chaflán. */
function discGeometry(r: number): THREE.BufferGeometry {
  const p: THREE.Vector2[] = [];
  const round = 0.085;
  const h = DISC_H;
  p.push(new THREE.Vector2(HOLE_R, 0.05), new THREE.Vector2(HOLE_R + 0.04, 0));
  arc(p, r - round, round, round, -Math.PI / 2, 0);
  arc(p, r - round, h - round, round, 0, Math.PI / 2);
  // Canaleta torneada en la cara de arriba.
  const g = r - 0.2;
  p.push(new THREE.Vector2(g + 0.03, h), new THREE.Vector2(g, h - 0.022), new THREE.Vector2(g - 0.03, h));
  p.push(new THREE.Vector2(HOLE_R + 0.05, h), new THREE.Vector2(HOLE_R, h - 0.05), new THREE.Vector2(HOLE_R, 0.05));
  return hardenLathe(p, 72);
}

/** Torno con aristas: duplica los puntos donde el perfil quiebra fuerte. */
function hardenLathe(points: THREE.Vector2[], segments: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const a = new THREE.Vector2();
  const b = new THREE.Vector2();
  points.forEach((q, i) => {
    pts.push(q);
    const prev = points[i - 1];
    const next = points[i + 1];
    if (!prev || !next) return;
    a.subVectors(q, prev).normalize();
    b.subVectors(next, q).normalize();
    // Un punto casi encima del otro fija la normal de cada cara.
    if (a.dot(b) < 0.9) {
      pts.pop();
      pts.push(q.clone().addScaledVector(a, -0.004), q.clone().addScaledVector(b, 0.004));
    }
  });
  return new THREE.LatheGeometry(pts, segments);
}

function textTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const SLAB = `"Rockwell", "Roboto Slab", "Bookman Old Style", "Noto Serif", Georgia, serif`;

/** Número pintado en el canto, curvado con el disco. */
function numberDecal(size: number, r: number): THREE.Mesh {
  const dark = size === 2 || size === 6;
  const map = textTexture(128, 128, (ctx) => {
    ctx.font = `700 118px ${SLAB}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = dark ? "#3a1d08" : "#fff3d6";
    ctx.fillText(String(size), 64, 70);
  });
  const h = 0.3;
  const theta = h / r;
  const geo = new THREE.CylinderGeometry(r + 0.004, r + 0.004, h, 10, 1, true, -theta / 2, theta);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  mesh.position.y = DISC_H / 2;
  return mesh;
}

export function buildDisc(size: number, discs: number): THREE.Group {
  const r = discRadius(size, discs);
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    discGeometry(r),
    woodMaterial({ light: "#e6c08a", dark: "#8a5526", lacquer: LACQUER[size - 1], coat: 0.9, scale: 1.1, rings: 4.2, seed: size, roughness: 0.3 }),
  );
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body, numberDecal(size, r));
  return group;
}

/** Base con cantos biselados, asientos torneados, varillas y la chapa de la meta. */
export function buildStand(discs: number): THREE.Group {
  const group = new THREE.Group();
  const bevel = 0.09;
  const w = BASE_HALF_W - bevel;
  const d = BASE_HALF_D - bevel;
  const corner = 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-w + corner, -d);
  shape.lineTo(w - corner, -d);
  shape.quadraticCurveTo(w, -d, w, -d + corner);
  shape.lineTo(w, d - corner);
  shape.quadraticCurveTo(w, d, w - corner, d);
  shape.lineTo(-w + corner, d);
  shape.quadraticCurveTo(-w, d, -w, d - corner);
  shape.lineTo(-w, -d + corner);
  shape.quadraticCurveTo(-w, -d, -w + corner, -d);
  const baseGeo = new THREE.ExtrudeGeometry(shape, { depth: BASE_TOP - bevel * 2 - 0.06, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 10 });
  baseGeo.rotateX(-Math.PI / 2);
  baseGeo.translate(0, bevel + 0.06, 0);
  const walnut = woodMaterial({ light: "#8a5730", dark: "#4a2812", scale: 0.75, rings: 3, seed: 3.1, roughness: 0.42 });
  const base = new THREE.Mesh(baseGeo, walnut);
  base.castShadow = base.receiveShadow = true;
  group.add(base);

  const maple = woodMaterial({ light: "#e9c793", dark: "#b07c45", scale: 1, rings: 5, seed: 8, roughness: 0.4 });
  // Eje del tronco a lo largo de la varilla: la geometría nace acostada y se para después.
  const top = rodTop(discs);
  const rodLen = top - 0.2;
  const rodGeo = new THREE.CapsuleGeometry(ROD_R, rodLen - ROD_R * 2, 6, 20);
  rodGeo.rotateZ(Math.PI / 2);
  const seatGeo = hardenLathe([new THREE.Vector2(0.42, 0), new THREE.Vector2(0.4, 0.05), new THREE.Vector2(0.1, 0.05)], 48);
  const brass = new THREE.MeshStandardMaterial({ color: "#d9a441", metalness: 1, roughness: 0.28 });
  for (let p = 0; p < 3; p++) {
    const rod = new THREE.Mesh(rodGeo, maple);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(pegX(p), top - rodLen / 2, 0);
    rod.castShadow = rod.receiveShadow = true;
    const seat = new THREE.Mesh(seatGeo, p === 2 ? brass : maple);
    seat.position.set(pegX(p), BASE_TOP - 0.002, 0);
    seat.receiveShadow = true;
    group.add(rod, seat);
  }

  // Remate de bronce de la varilla objetivo. Entra por el agujero de los discos.
  const finial = new THREE.Mesh(
    new THREE.LatheGeometry(
      [[0, -0.34], [0.155, -0.34], [0.165, -0.3], [0.15, -0.26], [0.145, -0.12], [0.175, -0.09], [0.175, -0.04], [0.1, 0.02], [0.13, 0.08], [0.165, 0.17], [0.13, 0.26], [0.05, 0.31], [0, 0.32]].map(([x, y]) => new THREE.Vector2(x, y)),
      28,
    ),
    brass,
  );
  finial.position.set(pegX(2), top, 0);
  finial.castShadow = true;
  group.add(finial);

  // Grabado a fuego: 1, 2 y 3 (las teclas), en el frente de la base.
  for (let p = 0; p < 3; p++) {
    const map = textTexture(128, 128, (ctx) => {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 104px ${SLAB}`;
      ctx.shadowColor = "rgba(30,10,0,0.9)";
      ctx.shadowBlur = 9;
      ctx.fillStyle = "#1f0d04";
      ctx.fillText(String(p + 1), 64, 70);
    });
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, depthWrite: false }));
    mark.position.set(pegX(p) - (p === 2 ? 0.56 : 0), BASE_TOP * 0.52, BASE_HALF_D + 0.004);
    group.add(mark);
  }
  const plateMap = textTexture(320, 112, (ctx) => {
    ctx.fillStyle = "#e7b958";
    ctx.fillRect(0, 0, 320, 112);
    ctx.strokeStyle = "rgba(70,38,4,0.75)";
    ctx.lineWidth = 5;
    ctx.strokeRect(9, 9, 302, 94);
    for (const x of [27, 293]) {
      ctx.beginPath();
      ctx.arc(x, 56, 8, 0, 7);
      ctx.fillStyle = "#8a5c14";
      ctx.fill();
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 74px ${SLAB}`;
    ctx.fillStyle = "#3b1f04";
    ctx.fillText("META", 160, 61);
  });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.36, 0.03), [brass, brass, brass, brass, new THREE.MeshStandardMaterial({ map: plateMap, metalness: 0.55, roughness: 0.42 }), brass]);
  plate.position.set(pegX(2) + 0.28, BASE_TOP * 0.52, BASE_HALF_D + 0.012);
  plate.castShadow = true;
  group.add(plate);
  return group;
}

/** Libera geometrías, materiales y texturas de un grupo que se descarta. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      (m as THREE.MeshStandardMaterial).map?.dispose();
      m.dispose();
    }
  });
}
