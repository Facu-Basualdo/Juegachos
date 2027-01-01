import type * as THREE from "three";
import { Rng } from "../rng";
import { MeshBuilder } from "./MeshBuilder";
import { addIsland } from "./pieces";

/** Islas del paisaje: mismas piezas que el camino, mas altas y con algo encima. */

const LEAF = [0x6fb35a, 0x8cc763, 0xd98a52, 0xe8a85c];

function tree(b: MeshBuilder, rng: Rng, x: number, z: number, s: number): void {
  b.cone(x, 0, z, 0.05 * s, 0.035 * s, 0.4 * s, 5, 0x6b4650);
  const hex = rng.pick(LEAF);
  b.blob(x, 0.58 * s, z, 0.26 * s, 0.24 * s, 0.26 * s, hex, 0x4d7a58);
  b.blob(x + 0.14 * s, 0.46 * s, z + 0.06 * s, 0.17 * s, 0.15 * s, 0.17 * s, hex, 0x4d7a58);
}

function pine(b: MeshBuilder, x: number, z: number, s: number): void {
  b.cone(x, 0, z, 0.04 * s, 0.04 * s, 0.2 * s, 5, 0x6b4650);
  for (let i = 0; i < 3; i++) b.cone(x, (0.16 + i * 0.22) * s, z, (0.24 - i * 0.06) * s, 0, 0.34 * s, 7, i % 2 ? 0x4f8f62 : 0x3f7a5c);
}

/** Arboleda con una cascada que se cae al vacio. */
export function groveGeometry(): THREE.BufferGeometry {
  const rng = new Rng(21);
  const b = new MeshBuilder();
  addIsland(b, rng, { depth: 1.9, rz: 1 });
  for (let i = 0; i < 7; i++) {
    const a = rng.range(0, Math.PI * 2);
    const k = rng.range(0.15, 0.7);
    tree(b, rng, Math.cos(a) * k, Math.sin(a) * k, rng.range(0.8, 1.35));
  }
  b.glow = 0.5;
  const w = 0.1;
  b.quad([-w, 0.01, 0.3], [w, 0.01, 0.3], [w, 0.01, 1.0], [-w, 0.01, 1.0], 0xbfeaf2);
  b.quad([-w, -2.1, 1.06], [w, -2.1, 1.06], [w, 0.01, 1.0], [-w, 0.01, 1.0], 0xe6fbff);
  b.tri([-w, -2.1, 1.06], [0, -3.3, 1.08], [w, -2.1, 1.06], 0xe6fbff);
  b.glow = 0;
  return b.build();
}

/** Aguja de piedra con pinos. */
export function spireGeometry(): THREE.BufferGeometry {
  const rng = new Rng(8);
  const b = new MeshBuilder();
  addIsland(b, rng, { depth: 2.7, rz: 0.9 });
  b.cone(-0.22, -0.05, -0.1, 0.44, 0.2, 0.9, 7, 0x9a7180, [0.08, 0]);
  b.cone(-0.14, 0.85, -0.1, 0.2, 0.05, 0.6, 6, 0xa9808c, [0.06, 0], 0x86c95a);
  b.cone(0.3, -0.05, 0.25, 0.22, 0.08, 0.5, 6, 0x8d6474, [0.04, 0], 0x86c95a);
  pine(b, 0.52, -0.2, 1.1);
  pine(b, 0.1, 0.5, 0.9);
  pine(b, -0.6, 0.4, 1);
  return b.build();
}

/** Faro: de noche es la unica luz que no es de la luna. */
export function lighthouseGeometry(): THREE.BufferGeometry {
  const rng = new Rng(44);
  const b = new MeshBuilder();
  addIsland(b, rng, { depth: 2, rz: 1 });
  b.cone(0.1, -0.02, 0, 0.2, 0.17, 0.42, 9, 0xfff1dc);
  b.cone(0.1, 0.4, 0, 0.17, 0.145, 0.4, 9, 0xe2625c);
  b.cone(0.1, 0.8, 0, 0.145, 0.12, 0.38, 9, 0xfff1dc);
  b.cone(0.1, 1.18, 0, 0.18, 0.18, 0.04, 9, 0x6d4a5a);
  b.glow = 2.1;
  b.cone(0.1, 1.22, 0, 0.1, 0.1, 0.2, 7, 0xffd98a);
  b.glow = 0;
  b.cone(0.1, 1.42, 0, 0.16, 0, 0.2, 9, 0xe2625c);
  tree(b, rng, -0.5, 0.2, 1.1);
  tree(b, rng, -0.32, -0.45, 0.9);
  tree(b, rng, 0.62, 0.35, 0.8);
  return b.build();
}
