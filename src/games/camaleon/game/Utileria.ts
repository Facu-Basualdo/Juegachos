import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { texture } from "./textures";

/**
 * Lo que llevan puesto los que buscan (gorro de papel de diario y soplete de pintor) y
 * los carteles con el nombre. El mundo no tiene luces: el volumen de estas piezas va
 * pintado en los vertices, con la misma direccion de luz que el maniqui.
 */

const LIGHT = new THREE.Vector3(0.3015, 0.8292, 0.4706);
const INK = "#2a1f1a";
const PAPER = "#fbf1d8";

type Turn = [x: number, y: number, z: number];

/** Pieza con sombreado plano fijo. */
function piece(g: THREE.BufferGeometry, color: string, at: Turn = [0, 0, 0], rot: Turn = [0, 0, 0]): THREE.BufferGeometry {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1)));
  flat.computeVertexNormals();
  const n = flat.getAttribute("normal");
  const c = new THREE.Color(color);
  const out = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    const d = (n.getX(i) * LIGHT.x + n.getY(i) * LIGHT.y + n.getZ(i) * LIGHT.z) * 0.5 + 0.5;
    const k = 0.5 + 0.5 * Math.min(1, d * 1.15);
    out.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  flat.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return flat;
}

function build(parts: THREE.BufferGeometry[], map: THREE.Texture | null = null): THREE.Mesh {
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ vertexColors: true, map, side: THREE.DoubleSide }));
  for (const p of parts) p.dispose();
  return mesh;
}

/** Soplete de pintor: apunta hacia -z, con el frasco del color del jugador arriba. */
function gunParts(color: string): THREE.BufferGeometry[] {
  const metal = "#a9b0ae";
  const dark = "#4a4f52";
  return [
    piece(new THREE.CapsuleGeometry(0.021, 0.13, 3, 10), metal, [0, 0, -0.07], [Math.PI / 2, 0, 0]),
    piece(new THREE.CylinderGeometry(0.0235, 0.0235, 0.018, 10), dark, [0, 0, -0.012], [Math.PI / 2, 0, 0]),
    piece(new THREE.CylinderGeometry(0.014, 0.017, 0.14, 10), dark, [0, 0.006, -0.225], [Math.PI / 2, 0, 0]),
    piece(new THREE.CylinderGeometry(0.024, 0.02, 0.026, 10), color, [0, 0.006, -0.3], [Math.PI / 2, 0, 0]),
    piece(new THREE.BoxGeometry(0.03, 0.12, 0.042), "#6b4a32", [0, -0.07, 0.022], [0.32, 0, 0]),
    piece(new THREE.TorusGeometry(0.024, 0.005, 6, 12), dark, [0, -0.045, -0.035], [0, Math.PI / 2, 0]),
    piece(new THREE.CylinderGeometry(0.011, 0.011, 0.026, 8), dark, [0, 0.032, -0.08]),
    piece(new THREE.CylinderGeometry(0.036, 0.028, 0.062, 16), color, [0, 0.074, -0.08]),
    piece(new THREE.CylinderGeometry(0.039, 0.039, 0.011, 16), metal, [0, 0.11, -0.08]),
    piece(new THREE.SphereGeometry(0.01, 8, 6), dark, [0, 0.119, -0.08]),
  ];
}

export function gun(color: string): THREE.Mesh {
  return build(gunParts(color));
}

/** El soplete en primera persona, con el antebrazo pintado del color del jugador. */
export function viewModel(color: string): THREE.Mesh {
  const arm = new THREE.CapsuleGeometry(0.036, 0.3, 4, 12);
  const wrist = new THREE.SphereGeometry(0.036, 12, 8);
  const hand = new THREE.SphereGeometry(0.043, 12, 9);
  hand.scale(0.86, 1.1, 1);
  const thumb = new THREE.CapsuleGeometry(0.0135, 0.04, 3, 8);
  return build([
    ...gunParts(color),
    piece(arm, color, [0.035, -0.2, 0.22], [1.02, 0, -0.16]),
    piece(wrist, color, [0.008, -0.108, 0.07]),
    piece(hand, color, [0, -0.074, 0.026], [0.32, 0, 0]),
    piece(thumb, color, [-0.026, -0.05, 0.0], [1.3, 0, 0.1]),
  ]);
}

/** Gorro de papel de diario: visera en barquito y copa en pico. Origen en la cabeza. */
export function paperHat(anisotropy: number): THREE.Mesh {
  const n = 28;
  const pos: number[] = [];
  const uv: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], u0: number, u1: number, v0: number, v1: number): void => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  };
  // La visera se afina en punta a los costados, como el barquito de papel.
  const brim = (a: number, y: number, k: number): number[] => {
    const c = Math.cos(a);
    const tip = Math.pow(Math.abs(c), 7);
    return [c * (0.118 + 0.052 * tip) * k, y + 0.03 * tip, Math.sin(a) * 0.134 * k];
  };
  const crown = (a: number, y: number, rx: number, rz: number): number[] => [Math.cos(a) * rx, y, Math.sin(a) * rz];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const b = ((i + 1) / n) * Math.PI * 2;
    const u0 = (i / n) * 2;
    const u1 = ((i + 1) / n) * 2;
    quad(brim(b, 0.15, 1), brim(a, 0.15, 1), brim(a, 0.212, 1.07), brim(b, 0.212, 1.07), u1, u0, 0, 0.14);
    quad(crown(b, 0.165, 0.113, 0.13), crown(a, 0.165, 0.113, 0.13), crown(a, 0.36, 0.034, 0.008), crown(b, 0.36, 0.034, 0.008), u1, u0, 0.2, 0.62);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return build([piece(g, "#ffffff")], texture("diario", anisotropy));
}

let blob: THREE.CanvasTexture | null = null;

/** Sombra redonda para los que caminan. Los escondidos no llevan: los delataria. */
export function blobShadow(): THREE.Mesh {
  if (!blob) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const c = canvas.getContext("2d")!;
    const g = c.createRadialGradient(32, 32, 4, 32, 32, 31);
    g.addColorStop(0, "rgba(42, 24, 16, 0.5)");
    g.addColorStop(0.6, "rgba(42, 24, 16, 0.26)");
    g.addColorStop(1, "rgba(42, 24, 16, 0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    blob = new THREE.CanvasTexture(canvas);
    blob.colorSpace = THREE.SRGBColorSpace;
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.72).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }),
  );
  mesh.renderOrder = 1;
  return mesh;
}

/** Cartelito con el nombre, del ancho que haga falta. */
export function nameTag(name: string, color: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d")!;
  const font = '44px "Lilita One", "Arial Black", sans-serif';
  c.font = font;
  const w = Math.ceil(c.measureText(name).width) + 78;
  canvas.width = w;
  canvas.height = 72;
  c.font = font;
  c.fillStyle = INK;
  round(c, 0, 0, w, 72, 20);
  c.fillStyle = PAPER;
  round(c, 5, 5, w - 10, 62, 15);
  c.fillStyle = INK;
  dot(c, 34, 36, 17);
  c.fillStyle = color;
  dot(c, 34, 36, 12.5);
  c.fillStyle = INK;
  c.textBaseline = "middle";
  c.fillText(name, 60, 38);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  sprite.userData.ratio = w / 72;
  sprite.renderOrder = 6;
  return sprite;
}

function round(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
