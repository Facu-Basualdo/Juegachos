import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { at, grainNormals, lump, merge, paint, rnd, smooth } from "./geo";
import type { ItemKind, Surprise } from "./Mine";

/**
 * Los modelos de Buscaoro, todos hechos por codigo (DESIGN.md). Cada cosa sale en
 * unidades de su radio de enganche (radio 1) y en pocas mallas: las partes de un mismo
 * material se juntan con color por vertice.
 */

export type LootKind = Surprise["kind"];
export type MinerMood = "calm" | "strain" | "happy" | "sad" | "soot";

/** Colores de pañuelo por asiento. El primero es el del juego solo. */
export const SEATS = ["#e2402c", "#2f9be0", "#3fb85f", "#ff9a2e", "#e05cc0", "#22c5b6", "#8b78f5", "#f4d92e"];

export class Kit {
  readonly gold: THREE.MeshStandardMaterial;
  readonly rock: THREE.MeshStandardMaterial;
  readonly gem: THREE.MeshStandardMaterial;
  readonly matte: THREE.MeshStandardMaterial;
  readonly shiny: THREE.MeshStandardMaterial;
  readonly metal: THREE.MeshStandardMaterial;
  readonly fur: THREE.MeshStandardMaterial;
  private readonly cache = new Map<string, THREE.Object3D>();

  /** `env`: entorno propio del oro, con mas contraste que el de la escena. */
  constructor(env: THREE.Texture | null = null) {
    const hammered = grainNormals(128, 10, 6);
    const grain = grainNormals(128, 22, 3.4);
    const hair = grainNormals(128, 40, 3, 5);
    this.gold = new THREE.MeshStandardMaterial({
      color: "#ffc531", metalness: 1, roughness: 0.3, normalMap: hammered, normalScale: new THREE.Vector2(0.5, 0.5),
      envMap: env, envMapIntensity: 1.25, emissive: "#8a4a00", emissiveIntensity: 0.12,
    });
    this.rock = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.92, normalMap: grain, normalScale: new THREE.Vector2(0.9, 0.9), flatShading: true });
    this.gem = new THREE.MeshStandardMaterial({
      color: "#8ff4f0", metalness: 0.2, roughness: 0.24, flatShading: true, emissive: "#19a9c4", emissiveIntensity: 0.5,
    });
    this.matte = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.82, normalMap: grain, normalScale: new THREE.Vector2(0.35, 0.35) });
    this.shiny = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.32, metalness: 0.05 });
    this.metal = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.36, metalness: 0.85 });
    this.fur = new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.95, normalMap: hair, normalScale: new THREE.Vector2(1.1, 1.1) });
  }

  private mesh(g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh {
    const o = new THREE.Mesh(g, m);
    o.castShadow = true;
    o.receiveShadow = true;
    return o;
  }

  /** Copia lista para poner en escena (comparte geometrias y materiales). */
  item(kind: ItemKind, v: number): THREE.Object3D {
    return this.get(`i:${kind}:${v}`, () => this.buildItem(kind, v)).clone();
  }

  loot(kind: LootKind): THREE.Object3D {
    return this.get(`l:${kind}`, () => this.buildLoot(kind)).clone();
  }

  private get(key: string, make: () => THREE.Object3D): THREE.Object3D {
    let o = this.cache.get(key);
    if (!o) {
      o = make();
      this.cache.set(key, o);
    }
    return o;
  }

  private group(...o: THREE.Object3D[]): THREE.Group {
    const g = new THREE.Group();
    g.add(...o);
    return g;
  }

  private buildItem(kind: ItemKind, v: number): THREE.Object3D {
    switch (kind) {
      case "pepita":
        return this.mesh(smooth(lump(3 + v * 5, 3, 0.42, 1.5, 1.05, 0.92, 0.95)), this.gold);
      case "pepa":
        return this.mesh(smooth(lump(17 + v * 4, 4, 0.5, 1.6, 1.08, 0.9, 0.9)), this.gold);
      case "pepon": {
        // Varias pepas fundidas en una sola masa.
        const r = rnd(9 + v);
        const parts = [smooth(lump(31 + v * 6, 4, 0.5, 1.7, 1, 0.86, 0.85))];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * 6.28 + r();
          parts.push(at(smooth(lump(50 + i + v * 9, 2, 0.4, 1.6)), Math.cos(a) * 0.62, Math.sin(a) * 0.52, 0.28 + r() * 0.3, r() * 6, r() * 6, 0, 0.3 + r() * 0.16));
        }
        return this.mesh(merge(parts), this.gold);
      }
      case "diamante":
        return this.mesh(diamondGeometry(), this.gem);
      case "piedra":
        return this.mesh(rockGeometry(60 + v * 11, 1, ["#8f83a3", "#7f7795", "#988aa0"][v]), this.rock);
      case "pedron":
        return this.mesh(rockGeometry(90 + v * 7, 2, ["#7d7492", "#8a7f98", "#746c8a"][v]), this.rock);
      case "hueso": {
        const c = "#d8c9a8";
        const parts = [paint(at(new THREE.CylinderGeometry(0.17, 0.17, 1.2, 12), 0, 0, 0, 0, 0, Math.PI / 2), c, 0.2)];
        for (const [x, y] of [[-0.68, 0.2], [-0.68, -0.2], [0.68, 0.2], [0.68, -0.2]]) parts.push(paint(at(new THREE.SphereGeometry(0.27, 14, 10), x, y, 0), c, 0.2));
        return this.mesh(merge(parts), this.matte);
      }
      case "bota":
        return this.mesh(bootGeometry(), this.matte);
      case "heladera":
        return this.fridge();
      case "cofre":
        return this.chest();
      case "barril":
        return this.barrel();
      case "topo":
        return this.mole();
    }
  }

  private fridge(): THREE.Object3D {
    const body = this.mesh(
      merge([
        paint(new RoundedBoxGeometry(1.2, 2, 0.95, 4, 0.16), "#5fa394", 0.12),
        paint(at(new RoundedBoxGeometry(1.1, 0.62, 0.16, 3, 0.07), 0, 0.62, 0.48), "#74b8a8", 0.08),
        paint(at(new RoundedBoxGeometry(1.1, 1.16, 0.16, 3, 0.07), 0, -0.33, 0.48), "#74b8a8", 0.08),
        paint(at(new THREE.BoxGeometry(1.16, 0.05, 0.2), 0, 0.285, 0.47), "#23404a"),
        paint(at(new THREE.SphereGeometry(0.11, 12, 8), 0.24, 0.66, 0.56, 0, 0, 0, 1, 1, 0.4), "#e2402c"),
        paint(at(new THREE.TorusGeometry(0.09, 0.035, 8, 14), 0.05, -0.02, 0.57), "#ffcf3a"),
        paint(at(lump(4, 2, 0.5, 2), 0.42, -0.86, 0.5, 0, 0, 0, 0.2, 0.14, 0.05), "#a4562a", 0.5),
        paint(at(lump(8, 2, 0.5, 2), -0.5, 0.9, 0.42, 0, 0, 0, 0.13, 0.1, 0.06), "#a4562a", 0.5),
      ]),
      this.shiny,
    );
    const chrome = this.mesh(
      merge([
        paint(at(new THREE.CapsuleGeometry(0.045, 0.26, 4, 8), -0.42, 0.6, 0.62), "#dfe6ee"),
        paint(at(new THREE.CapsuleGeometry(0.045, 0.5, 4, 8), -0.42, -0.12, 0.62), "#dfe6ee"),
      ]),
      this.metal,
    );
    return this.group(body, chrome);
  }

  private chest(): THREE.Object3D {
    const wood = "#a0522a";
    const base = merge([
      paint(at(new RoundedBoxGeometry(1.8, 0.85, 1.1, 2, 0.05), 0, -0.36, 0), wood, 0.5),
      paint(at(new THREE.BoxGeometry(1.7, 0.02, 1), 0, 0.075, 0), "#3a1712"),
    ]);
    const bands = merge([-0.66, 0.66].map((x) => paint(at(new THREE.BoxGeometry(0.2, 0.92, 1.18), x, -0.36, 0), "#e8b04a")).concat(
      paint(at(new RoundedBoxGeometry(0.36, 0.4, 0.12, 2, 0.04), 0, 0.02, 0.6), "#ffd25e"),
      paint(at(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 10), 0, 0.02, 0.62, Math.PI / 2), "#2a1430"),
    ));
    const lid = new THREE.Group();
    lid.name = "lid";
    lid.position.set(0, 0.08, -0.55);
    const half = new THREE.CylinderGeometry(0.55, 0.55, 1.8, 18, 1, false, 0, Math.PI);
    const lidWood = this.mesh(merge([paint(at(half, 0, 0, 0.55, 0, 0, Math.PI / 2), wood, 0.5)]), this.matte);
    const strap = (x: number) => paint(at(new THREE.CylinderGeometry(0.59, 0.59, 0.2, 18, 1, false, 0, Math.PI), x, 0, 0.55, 0, 0, Math.PI / 2), "#e8b04a");
    lid.add(lidWood, this.mesh(merge([strap(-0.66), strap(0.66)]), this.metal));
    return this.group(this.mesh(base, this.matte), this.mesh(bands, this.metal), lid);
  }

  private barrel(): THREE.Object3D {
    const prof = [0.62, 0.74, 0.82, 0.84, 0.82, 0.74, 0.62].map((x, i) => new THREE.Vector2(x, -0.9 + i * 0.3));
    prof.unshift(new THREE.Vector2(0, -0.9));
    prof.push(new THREE.Vector2(0, 0.9));
    const wood = this.mesh(merge([paint(new THREE.LatheGeometry(prof, 20), "#e0402c", 0.35)]), this.matte);
    const hoops = this.mesh(
      merge([-0.52, 0.52].map((y) => paint(at(new THREE.CylinderGeometry(0.815, 0.815, 0.16, 20, 1, true), 0, y, 0), "#5a4a66"))),
      this.metal,
    );
    const skull = this.mesh(
      merge([
        paint(at(new THREE.SphereGeometry(0.3, 16, 12), 0, 0.06, 0.74, 0, 0, 0, 1, 0.95, 0.5), "#fff4dc"),
        paint(at(new RoundedBoxGeometry(0.3, 0.2, 0.16, 2, 0.05), 0, -0.2, 0.8), "#fff4dc"),
        paint(at(new THREE.SphereGeometry(0.085, 10, 8), -0.12, 0.04, 0.87, 0, 0, 0, 1, 1, 0.5), "#1c0c20"),
        paint(at(new THREE.SphereGeometry(0.085, 10, 8), 0.12, 0.04, 0.87, 0, 0, 0, 1, 1, 0.5), "#1c0c20"),
      ]),
      this.shiny,
    );
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.88, 0), new THREE.Vector3(0.06, 1.05, 0), new THREE.Vector3(0.3, 1.14, 0.05)]);
    const fuse = this.mesh(merge([paint(new THREE.TubeGeometry(curve, 10, 0.045, 6), "#e9d3a4")]), this.matte);
    const spark = new THREE.Object3D();
    spark.name = "spark";
    spark.position.set(0.32, 1.16, 0.05);
    return this.group(wood, hoops, skull, fuse, spark);
  }

  private mole(): THREE.Object3D {
    const c = "#6f5a86";
    const body = this.mesh(
      merge([
        paint(at(smooth(lump(5, 3, 0.12, 1.5)), -0.15, -0.05, 0, 0, 0, 0, 0.92, 0.78, 0.72), c, 0.3),
        paint(at(new THREE.ConeGeometry(0.44, 0.9, 18), 0.72, -0.02, 0.06, 0, 0, -Math.PI / 2 - 0.08), c, 0.3),
        paint(at(new THREE.SphereGeometry(0.5, 16, 12), 0.35, 0.08, 0.04), c, 0.3),
        paint(at(new THREE.SphereGeometry(0.16, 12, 10), 1.12, -0.05, 0.06), "#ff8d9b"),
      ]),
      this.fur,
    );
    const face = this.mesh(
      merge([
        paint(at(new THREE.TorusGeometry(0.42, 0.14, 8, 20), 0.36, 0.17, 0.04, 0, Math.PI / 2, 0, 1, 1, 1), "#1c0c20"),
        paint(at(new THREE.SphereGeometry(0.17, 14, 10), 0.52, 0.22, 0.4), "#ffffff"),
        paint(at(new THREE.SphereGeometry(0.075, 10, 8), 0.6, 0.22, 0.54), "#1c0c20"),
        paint(at(new RoundedBoxGeometry(0.16, 0.14, 0.05, 2, 0.02), 0.86, -0.2, 0.3), "#ffffff"),
      ]),
      this.shiny,
    );
    const hands = this.mesh(
      merge([
        paint(at(new THREE.SphereGeometry(0.17, 10, 8), 0.08, -0.5, 0.52, 0, 0, 0, 1, 0.8, 0.8), "#ffa9a0"),
        paint(at(new THREE.SphereGeometry(0.17, 10, 8), 0.62, -0.48, 0.5, 0, 0, 0, 1, 0.8, 0.8), "#ffa9a0"),
      ]),
      this.shiny,
    );
    const gem = this.mesh(diamondGeometry(), this.gem);
    gem.scale.setScalar(0.44);
    gem.position.set(0.36, -0.42, 0.6);
    return this.group(body, face, hands, gem);
  }

  private buildLoot(kind: LootKind): THREE.Object3D {
    switch (kind) {
      case "plata": {
        const parts: THREE.BufferGeometry[] = [];
        for (let i = 0; i < 4; i++) {
          parts.push(paint(at(new RoundedBoxGeometry(1.5, 0.2, 0.8, 2, 0.04), (i % 2) * 0.12 - 0.06, -0.4 + i * 0.24, 0, 0, i * 0.14 - 0.2), "#74c98a", 0.2));
          parts.push(paint(at(new THREE.BoxGeometry(0.34, 0.215, 0.82), (i % 2) * 0.12 - 0.06, -0.4 + i * 0.24, 0, 0, i * 0.14 - 0.2), "#fff4dc"));
        }
        return this.mesh(merge(parts), this.matte);
      }
      case "joya": {
        const ring = new THREE.CylinderGeometry(0.72, 0.64, 0.5, 24, 1, true);
        const parts: THREE.BufferGeometry[] = [ring, at(new THREE.TorusGeometry(0.66, 0.08, 8, 28), 0, -0.24, 0, Math.PI / 2)];
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * 6.283;
          parts.push(at(new THREE.ConeGeometry(0.2, 0.6, 8), Math.cos(a) * 0.72, 0.5, Math.sin(a) * 0.72));
          parts.push(at(new THREE.SphereGeometry(0.1, 10, 8), Math.cos(a) * 0.72, 0.84, Math.sin(a) * 0.72));
        }
        const m = this.gold.clone();
        m.side = THREE.DoubleSide;
        const gems: THREE.BufferGeometry[] = [];
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * 6.283 + 0.45;
          gems.push(at(new THREE.OctahedronGeometry(0.14), Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72));
        }
        return this.group(this.mesh(merge(parts), m), this.mesh(merge(gems), this.gem));
      }
      case "media": {
        const s = new THREE.Shape();
        s.moveTo(-0.34, 0.95);
        s.lineTo(0.3, 0.95);
        s.lineTo(0.26, 0);
        s.bezierCurveTo(0.8, -0.1, 1.05, -0.45, 0.8, -0.72);
        s.bezierCurveTo(0.3, -0.95, -0.4, -0.8, -0.4, -0.3);
        s.closePath();
        const opt = { depth: 0.22, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 3 };
        return this.mesh(
          merge([
            paint(at(new THREE.ExtrudeGeometry(s, opt), 0, 0, -0.1), "#cfd39a", 0.4),
            paint(at(new RoundedBoxGeometry(0.86, 0.16, 0.46, 2, 0.05), -0.02, 0.82, 0.02), "#e2402c"),
            paint(at(new RoundedBoxGeometry(0.86, 0.16, 0.46, 2, 0.05), -0.02, 0.52, 0.02), "#e2402c"),
          ]),
          this.matte,
        );
      }
      case "sanguche": {
        const s = new THREE.Shape();
        s.moveTo(-1, -0.6);
        s.lineTo(1, -0.6);
        s.lineTo(0, 0.75);
        s.closePath();
        const slice = (z: number, d: number, c: string, k: number) =>
          paint(at(new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }), 0, 0, z, 0, 0, 0, k), c, 0.3);
        return this.mesh(merge([slice(-0.4, 0.24, "#f6dfae", 1), slice(-0.12, 0.08, "#7fbf4a", 1.05), slice(0, 0.08, "#ff9d9d", 1.03), slice(0.12, 0.24, "#f6dfae", 1)]), this.matte);
      }
      case "murcielagos":
        return this.bat();
      case "nada":
        return this.item("heladera", 0);
    }
  }

  /** Un murcielago: las alas se llaman `wingL` y `wingR` para aletear. */
  bat(): THREE.Object3D {
    const s = new THREE.Shape();
    s.moveTo(0, 0.2);
    s.quadraticCurveTo(0.5, 0.75, 1.2, 0.35);
    s.quadraticCurveTo(0.95, 0.1, 0.9, -0.2);
    s.quadraticCurveTo(0.65, 0, 0.5, -0.32);
    s.quadraticCurveTo(0.25, -0.05, 0, -0.2);
    const m = this.matte.clone();
    m.side = THREE.DoubleSide;
    const wing = () => paint(new THREE.ShapeGeometry(s), "#6b4590");
    const r = new THREE.Mesh(wing(), m);
    r.name = "wingR";
    const l = new THREE.Mesh(wing(), m);
    l.name = "wingL";
    l.scale.x = -1;
    const body = new THREE.Mesh(
      merge([
        paint(new THREE.SphereGeometry(0.26, 12, 10), "#4a2f6c"),
        paint(at(new THREE.ConeGeometry(0.09, 0.22, 6), -0.13, 0.28, 0), "#4a2f6c"),
        paint(at(new THREE.ConeGeometry(0.09, 0.22, 6), 0.13, 0.28, 0), "#4a2f6c"),
        paint(at(new THREE.SphereGeometry(0.06, 8, 6), -0.09, 0.05, 0.23), "#ffe79a"),
        paint(at(new THREE.SphereGeometry(0.06, 8, 6), 0.09, 0.05, 0.23), "#ffe79a"),
      ]),
      this.shiny,
    );
    return this.group(r, l, body);
  }

  /** Gancho de tres garras que se abren y se cierran (`claw0..2`). Apunta hacia -y. */
  hook(): THREE.Group {
    const g = new THREE.Group();
    const c = "#c9d2e2";
    g.add(
      this.mesh(
        merge([
          paint(at(new THREE.CylinderGeometry(0.1, 0.14, 0.2, 14), 0, 0.02, 0), c),
          paint(at(new THREE.TorusGeometry(0.09, 0.035, 8, 16), 0, 0.17, 0), c),
        ]),
        this.metal,
      ),
    );
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.2, -0.05, 0),
      new THREE.Vector3(0.27, -0.24, 0),
      new THREE.Vector3(0.14, -0.4, 0),
      new THREE.Vector3(0.05, -0.41, 0),
    ]);
    const tube = merge([paint(new THREE.TubeGeometry(curve, 14, 0.05, 8), c), paint(at(new THREE.ConeGeometry(0.055, 0.15, 8), 0.0, -0.405, 0, 0, 0, Math.PI / 2 + 0.1), c)]);
    for (let i = 0; i < 3; i++) {
      const arm = new THREE.Group();
      arm.rotation.y = (i / 3) * Math.PI * 2 + 0.35;
      const claw = this.mesh(tube, this.metal);
      claw.name = `claw${i}`;
      arm.add(claw);
      g.add(arm);
    }
    return g;
  }

  /** Zorra de madera sobre rieles. */
  cart(): THREE.Group {
    const g = new THREE.Group();
    const s = new THREE.Shape();
    s.moveTo(-0.78, 0.26);
    s.lineTo(0.78, 0.26);
    s.lineTo(1.02, 0.94);
    s.lineTo(-1.02, 0.94);
    s.closePath();
    const wood: THREE.BufferGeometry[] = [];
    for (const z of [0.42, -0.5]) {
      for (let i = 0; i < 4; i++) {
        const y = 0.34 + i * 0.17;
        const w = 1.62 + i * 0.118;
        wood.push(paint(at(new RoundedBoxGeometry(w, 0.155, 0.08, 1, 0.02), 0, y, z), i % 2 ? "#a8642f" : "#935526", 0.4));
      }
    }
    for (const x of [-1, 1]) wood.push(paint(at(new RoundedBoxGeometry(0.08, 0.72, 0.9, 1, 0.02), x * 0.92, 0.6, -0.04, 0, 0, -x * 0.34), "#9a5a29", 0.4));
    wood.push(paint(at(new THREE.BoxGeometry(1.6, 0.08, 0.9), 0, 0.28, -0.04), "#6b3d1c", 0.4));
    g.add(this.mesh(merge(wood), this.matte));
    const iron: THREE.BufferGeometry[] = [];
    for (const z of [0.47, -0.55]) iron.push(paint(at(new RoundedBoxGeometry(2.12, 0.1, 0.08, 1, 0.02), 0, 0.97, z), "#8a7f9c"));
    for (const x of [-1, 1]) iron.push(paint(at(new RoundedBoxGeometry(0.08, 0.1, 1.06, 1, 0.02), x * 1.04, 0.97, -0.04), "#8a7f9c"));
    for (const x of [-0.5, 0.5]) {
      for (const z of [0.44, -0.5]) {
        iron.push(paint(at(new THREE.CylinderGeometry(0.22, 0.22, 0.09, 22), x, 0.22, z, Math.PI / 2), "#5d5470"));
        iron.push(paint(at(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12), x, 0.22, z, Math.PI / 2), "#ffc24a"));
      }
    }
    g.add(this.mesh(merge(iron), this.metal));
    return g;
  }

  /** Torre, torno (`drum`) y polea (`pulley`). Pivote de la soga en (0, 0.7, 0). */
  rig(): THREE.Group {
    const g = new THREE.Group();
    const w: THREE.BufferGeometry[] = [];
    const pole = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number) => {
      const a = new THREE.Vector3(x0, y0, z0);
      const b = new THREE.Vector3(x1, y1, z1);
      const d = b.clone().sub(a);
      const c = new THREE.CylinderGeometry(r * 0.9, r, d.length(), 9);
      c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      c.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      w.push(paint(c, "#c08a4c", 0.5));
    };
    for (const s of [-1, 1]) {
      pole(s * 1.12, 0, -0.95, s * 0.12, 1.12, -0.32, 0.075);
      pole(s * 0.98, 0, -1.6, s * 0.1, 1.08, -0.42, 0.065);
    }
    pole(-0.74, 0.44, -0.72, 0.74, 0.44, -0.72, 0.05);
    pole(0, 1.02, -0.95, 0, 0.8, 0.12, 0.085);
    // Tablones del borde.
    for (let i = 0; i < 7; i++) {
      w.push(paint(at(new RoundedBoxGeometry(0.5, 0.1, 0.85, 1, 0.025), -1.62 + i * 0.54, 0.04, -0.82, 0, (i % 3) * 0.05 - 0.05), i % 2 ? "#a8743c" : "#8f5f2e", 0.5));
    }
    g.add(this.mesh(merge(w), this.matte));
    const pulley = this.mesh(
      merge([
        paint(at(new THREE.TorusGeometry(0.14, 0.05, 8, 20), 0, 0, 0), "#ffc24a"),
        paint(at(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 18), 0, 0, 0, Math.PI / 2), "#8a7f9c"),
      ]),
      this.metal,
    );
    pulley.name = "pulley";
    pulley.position.set(0, 0.72, 0.02);
    const drum = new THREE.Group();
    drum.name = "drum";
    drum.position.set(-0.86, 0.76, -0.5);
    drum.add(
      this.mesh(
        merge([
          paint(at(new THREE.CylinderGeometry(0.19, 0.19, 0.5, 18), 0, 0, 0, Math.PI / 2), "#d9b27a", 0.5),
          paint(at(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 20), 0, 0, 0.26, Math.PI / 2), "#a8743c", 0.3),
          paint(at(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 20), 0, 0, -0.26, Math.PI / 2), "#a8743c", 0.3),
          paint(at(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8), 0.12, 0, 0.36, 0, 0, Math.PI / 2), "#6b6280"),
          paint(at(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 8), 0.27, 0, 0.46, Math.PI / 2), "#e2402c"),
        ]),
        this.matte,
      ),
    );
    g.add(pulley, drum);
    return g;
  }
}

function diamondGeometry(): THREE.BufferGeometry {
  // Brillante de ocho lados: corona y pabellon, de frente a la camara.
  const pts: number[] = [];
  const n = 8;
  const ring = (r: number, y: number, off: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + off) / n) * Math.PI * 2;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    });
  const table = ring(0.58, 0.6, 0.5);
  const girdle = ring(1, 0.16, 0);
  const tri = (a: number[], b: number[], c: number[]) => pts.push(...a, ...b, ...c);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri([0, 0.64, 0], table[j], table[i]);
    tri(table[i], girdle[j], girdle[i]);
    tri(table[i], table[j], girdle[j]);
    tri(girdle[i], girdle[j], [0, -1, 0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pts.length / 3) * 2), 2));
  g.computeVertexNormals();
  g.rotateX(0.35);
  return g;
}

function rockGeometry(seed: number, detail: number, color: string): THREE.BufferGeometry {
  const g = lump(seed, detail, 0.5, 1.2, 1.06, 0.94, 0.9);
  paint(g, color, 0.35);
  // Claro arriba y oscuro abajo: apoya la luz y se lee de lejos.
  const p = g.attributes.position;
  const c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const k = 0.75 + 0.4 * (p.getY(i) * 0.5 + 0.5);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return g;
}

function bootGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.55, 0.95);
  s.lineTo(0.14, 0.95);
  s.quadraticCurveTo(0.06, 0.2, 0.26, -0.05);
  s.bezierCurveTo(0.75, -0.1, 1, -0.3, 0.98, -0.66);
  s.lineTo(-0.6, -0.66);
  s.quadraticCurveTo(-0.7, 0, -0.55, 0.95);
  const parts = [
    paint(at(new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelSize: 0.1, bevelThickness: 0.14, bevelSegments: 4 }), 0, 0, -0.18), "#a5683f", 0.5),
    paint(at(new RoundedBoxGeometry(1.76, 0.2, 0.74, 2, 0.06), 0.18, -0.8, 0), "#2f1a2c"),
    paint(at(new THREE.SphereGeometry(0.17, 12, 10), 1.02, -0.4, 0.05), "#ffc39d"),
    paint(at(new THREE.TorusGeometry(0.4, 0.09, 8, 18), -0.2, 0.95, 0, Math.PI / 2, 0, 0, 1, 0.8, 1), "#7a4526"),
  ];
  for (let i = 0; i < 3; i++) parts.push(paint(at(new THREE.CapsuleGeometry(0.035, 0.3, 3, 6), 0.02, 0.58 - i * 0.26, 0.33, 0, 0, 1.35), "#fff0d0"));
  return merge(parts);
}

/** El carpincho. Origen en el piso, 2 unidades de alto, mirando a +z. */
export class Miner {
  readonly root = new THREE.Group();
  private readonly fur: THREE.MeshStandardMaterial;
  private readonly scarf: THREE.MeshStandardMaterial;
  private readonly head = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly lids: THREE.Mesh[] = [];
  private readonly mouths: Record<string, THREE.Mesh> = {};
  private readonly tooth: THREE.Mesh;
  /** Punta del farol del casco (para el brillo). */
  readonly lamp = new THREE.Object3D();
  private static shared: Record<string, THREE.BufferGeometry> | null = null;

  constructor(kit: Kit, color: string, shadows: boolean) {
    const geo = (Miner.shared ??= Miner.build());
    this.fur = kit.fur.clone();
    const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => {
      const o = new THREE.Mesh(g, m);
      o.castShadow = shadows;
      o.receiveShadow = shadows;
      parent.add(o);
      return o;
    };
    this.scarf = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
    add(this.root, geo.body, this.fur);
    add(this.root, geo.scarf, this.scarf);
    this.head.position.set(0, 1.18, 0.04);
    this.root.add(this.head);
    add(this.head, geo.head, this.fur);
    add(this.head, geo.eyes, kit.shiny);
    add(this.head, geo.helmet, kit.metal);
    const lampMat = new THREE.MeshBasicMaterial({ color: "#fff2b8" });
    add(this.head, geo.lampGlass, lampMat);
    this.lamp.position.set(0, 0.84, 0.58);
    this.head.add(this.lamp);
    for (const s of [-1, 1]) {
      const lid = add(this.head, geo.lid, this.fur);
      lid.position.set(s * 0.25, 0.4, 0.36);
      this.lids.push(lid);
    }
    const dark = new THREE.MeshStandardMaterial({ color: "#2a1018", roughness: 0.8 });
    for (const k of ["calm", "happy", "sad"]) {
      const m = add(this.head, geo[`mouth_${k}`], dark);
      m.position.set(0, -0.1, 0.745);
      this.mouths[k] = m;
    }
    this.tooth = add(this.head, geo.tooth, kit.shiny);
    this.tooth.position.set(0, -0.15, 0.745);
    for (const [arm, s] of [[this.armL, -1], [this.armR, 1]] as const) {
      arm.position.set(s * 0.5, 0.98, 0.1);
      add(arm, geo.arm, this.fur);
      this.root.add(arm);
    }
  }

  setColor(color: string): void {
    this.scarf.color.set(color);
  }

  private static build(): Record<string, THREE.BufferGeometry> {
    const a = "#c98d4e";
    const b = "#8f5a2c";
    const light = "#efc98d";
    const box = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 6, r);
    const smile = (r: number, flip: boolean) => at(new THREE.TorusGeometry(r, 0.03, 6, 16, Math.PI * 0.8), 0, 0, 0, 0, 0, flip ? Math.PI * 0.1 : Math.PI * 1.1);
    const helmetTop = new THREE.SphereGeometry(0.56, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
    return {
      body: merge([
        paint(at(smooth(new THREE.IcosahedronGeometry(1, 4)), 0, 0.58, 0, 0, 0, 0, 0.64, 0.68, 0.56), a, 0.18),
        paint(at(smooth(new THREE.IcosahedronGeometry(1, 3)), 0, 0.5, 0.2, 0, 0, 0, 0.42, 0.44, 0.42), light, 0.1),
        paint(at(new THREE.SphereGeometry(0.24, 16, 10), -0.3, 0.08, 0.16, 0, 0, 0, 1, 0.55, 1.35), b, 0.2),
        paint(at(new THREE.SphereGeometry(0.24, 16, 10), 0.3, 0.08, 0.16, 0, 0, 0, 1, 0.55, 1.35), b, 0.2),
      ]),
      scarf: merge([
        at(new THREE.TorusGeometry(0.42, 0.11, 10, 26), 0, 1.13, 0.05, Math.PI / 2 - 0.12, 0, 0, 1, 1, 1.1),
        at(new THREE.ConeGeometry(0.25, 0.46, 4), 0, 0.9, 0.5, Math.PI + 0.25, Math.PI / 4, 0, 1, 1, 0.5),
      ]),
      head: merge([
        paint(at(box(1.04, 0.88, 0.86, 0.3), 0, 0.3, 0), a, 0.18),
        paint(at(box(0.78, 0.46, 0.56, 0.2), 0, 0.0, 0.46), light, 0.12),
        paint(at(box(0.5, 0.15, 0.2, 0.07), 0, 0.17, 0.69), "#5a3320", 0.1),
        paint(at(new THREE.SphereGeometry(0.045, 8, 6), -0.12, 0.17, 0.795), "#1c0c10"),
        paint(at(new THREE.SphereGeometry(0.045, 8, 6), 0.12, 0.17, 0.795), "#1c0c10"),
        paint(at(new THREE.SphereGeometry(0.15, 12, 10), -0.48, 0.56, -0.08, 0, 0, 0.3, 0.8, 1, 0.5), b),
        paint(at(new THREE.SphereGeometry(0.15, 12, 10), 0.48, 0.56, -0.08, 0, 0, -0.3, 0.8, 1, 0.5), b),
      ]),
      eyes: merge(
        [-1, 1].flatMap((s) => [
          paint(at(new THREE.SphereGeometry(0.155, 18, 14), s * 0.25, 0.4, 0.36), "#ffffff"),
          paint(at(new THREE.SphereGeometry(0.082, 14, 10), s * 0.235, 0.39, 0.468), "#1c0c10"),
          paint(at(new THREE.SphereGeometry(0.026, 8, 6), s * 0.235 - 0.03, 0.43, 0.54), "#ffffff"),
        ]),
      ),
      lid: paint(new THREE.SphereGeometry(0.172, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), b, 0.1).toNonIndexed(),
      helmet: merge([
        paint(at(helmetTop, 0, 0.62, -0.02, 0, 0, 0, 1.02, 0.86, 0.95), "#ffc02e"),
        paint(at(new THREE.CylinderGeometry(0.66, 0.68, 0.06, 28), 0, 0.63, 0.02), "#e89a1c"),
        paint(at(new THREE.TorusGeometry(0.53, 0.025, 6, 26, Math.PI), 0, 0.64, -0.02, 0, Math.PI / 2, 0, 0.98, 0.9, 1), "#e89a1c"),
        paint(at(new THREE.CylinderGeometry(0.17, 0.2, 0.16, 20), 0, 0.84, 0.44, Math.PI / 2 - 0.1), "#6b6280"),
      ]),
      lampGlass: at(new THREE.SphereGeometry(0.135, 16, 10), 0, 0.845, 0.52, 0, 0, 0, 1, 1, 0.5),
      arm: merge([
        paint(at(new THREE.CapsuleGeometry(0.135, 0.42, 6, 12), 0, -0.24, 0), b, 0.2),
        paint(at(new THREE.SphereGeometry(0.165, 12, 10), 0, -0.52, 0.02), "#6b3d1c", 0.2),
      ]),
      mouth_calm: at(new THREE.CapsuleGeometry(0.026, 0.24, 3, 8), 0, -0.02, 0, 0, 0, Math.PI / 2),
      mouth_happy: smile(0.17, false),
      mouth_sad: at(smile(0.14, true), 0, -0.16, 0),
      tooth: paint(at(new RoundedBoxGeometry(0.17, 0.14, 0.05, 2, 0.02), 0, 0, 0), "#fffbe8"),
    };
  }

  /** `crank`: angulo de la manivela; `look`: -1 a 1; `t`: segundos. */
  pose(mood: MinerMood, crank: number, look: number, t: number): void {
    const happy = mood === "happy";
    const strain = mood === "strain";
    this.root.children[0].scale.y = 1 + Math.sin(t * 2.3) * 0.012;
    this.head.position.y = 1.18 + Math.sin(t * 2.3) * 0.014 + (happy ? Math.abs(Math.sin(t * 8)) * 0.16 : 0);
    this.head.rotation.set(mood === "sad" ? 0.28 : strain ? -0.12 : 0.02, look * 0.24, strain ? Math.sin(t * 24) * 0.03 : mood === "sad" ? Math.sin(t * 3) * 0.12 : 0);
    if (happy) {
      const w = Math.sin(t * 13) * 0.25;
      this.armL.rotation.set(0, 0, -2.7 + w);
      this.armR.rotation.set(0, 0, 2.7 + w);
    } else if (mood === "sad" || mood === "soot") {
      this.armL.rotation.set(-0.15, 0, -0.3);
      this.armR.rotation.set(-0.15, 0, 0.3);
    } else {
      const c = Math.cos(crank);
      const s = Math.sin(crank);
      this.armL.rotation.set(-1.15 + s * 0.28, 0, 0.55 + c * 0.2);
      this.armR.rotation.set(-1.0 + s * 0.28, 0, 0.45 + c * 0.2);
    }
    // Parpado caido: la cara de nada. Tiznado, los ojos bien abiertos.
    const blink = (t % 3.7) < 0.13 ? 1.5 : 0;
    const lid = Math.max(blink, happy ? 0.95 : mood === "soot" ? -0.6 : strain ? 0.75 : 0.5);
    for (const l of this.lids) l.rotation.x = lid;
    this.mouths.calm.visible = !happy && mood !== "sad";
    this.mouths.happy.visible = happy;
    this.mouths.sad.visible = mood === "sad";
    this.tooth.visible = happy || strain;
    this.fur.color.setScalar(mood === "soot" ? 0.22 : 1);
  }
}
