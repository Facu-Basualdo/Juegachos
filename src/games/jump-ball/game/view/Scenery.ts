import * as THREE from "three";
import { Rng } from "../rng";
import { env, SKY_GLSL } from "./atmosphere";
import { groveGeometry, lighthouseGeometry, spireGeometry } from "./landmarks";
import { Batch } from "./worldMaterial";

interface Item {
  kind: number;
  x: number;
  y: number;
  /** Metros de mundo (ya multiplicados por la parallax de su capa). */
  z: number;
  size: number;
  yaw: number;
  seed: number;
  layer: number;
}

/** Cada capa pasa a su ritmo. `far` reparte las islas en ese largo y las recicla. */
const LAYERS = [
  { count: 12, near: -12, far: 150, x0: 8.6, x1: 18, y0: -8.5, y1: -2.6, s0: 1.3, s1: 2.7, drift: 1 },
  { count: 14, near: -10, far: 230, x0: 22, x1: 78, y0: -13, y1: 4, s0: 3.5, s1: 7, drift: 0.8 },
  { count: 9, near: 120, far: 330, x0: 26, x1: 230, y0: -15, y1: 2, s0: 11, s1: 22, drift: 0.12 },
];

/** Islas vecinas y lejanas, y bancos de nube sueltos entre ellas. */
export class Scenery {
  readonly object = new THREE.Group();
  private readonly items: Item[] = [];
  private readonly batches: Batch[];
  private readonly puffs: Puffs = new Puffs();

  constructor(material: THREE.Material) {
    const total = LAYERS.reduce((s, l) => s + l.count, 0);
    this.batches = [groveGeometry(), spireGeometry(), lighthouseGeometry()].map((g) => new Batch(g, material, total));
    for (const b of this.batches) this.object.add(b.mesh);
    this.object.add(this.puffs.mesh);

    const rng = new Rng(90210);
    LAYERS.forEach((l, layer) => {
      for (let i = 0; i < l.count; i++) {
        const side = i % 2 ? 1 : -1;
        const span = l.far - l.near;
        this.items.push({
          kind: i % 5 === 2 ? 2 : i % 2 === Math.floor(i / 2) % 2 ? 0 : 1,
          x: side * rng.range(l.x0, l.x1),
          y: rng.range(l.y0, l.y1),
          z: l.near + ((i + rng.range(0.1, 0.9)) / l.count) * span,
          size: rng.range(l.s0, l.s1),
          yaw: rng.range(0, Math.PI * 2),
          seed: rng.next(),
          layer,
        });
      }
    });
  }

  update(distance: number, time: number): void {
    for (const b of this.batches) b.begin();
    for (const it of this.items) {
      const l = LAYERS[it.layer];
      const span = l.far - l.near;
      const ahead = l.near + ((((it.z - l.near - distance * l.drift) % span) + span) % span);
      // Las cercanas y medias nacen chicas en el fondo, ya metidas en la bruma.
      const grow = it.layer === 2 ? 1 : Math.min(1, (l.far - ahead) / 25);
      const bob = Math.sin(time * 0.5 + it.seed * 30) * 0.12 * it.size * 0.3;
      const s = it.size * grow;
      this.batches[it.kind].put(it.x, it.y + bob, -ahead, s, s, s, it.yaw, 0, 0, it.seed);
    }
    for (const b of this.batches) b.end();
    this.puffs.update(distance);
  }
}

const PUFFS = 22;
const PUFF_SPAN = 150;

/** Nubes sueltas: carteles que miran a camara, mas claros arriba. */
class Puffs {
  readonly mesh: THREE.InstancedMesh;
  private readonly spot: Float32Array;
  private readonly m = new THREE.Matrix4();

  constructor() {
    const rng = new Rng(555);
    this.spot = new Float32Array(PUFFS * 5);
    for (let i = 0; i < PUFFS; i++) {
      const w = rng.range(9, 20);
      this.spot.set(
        [(i % 2 ? 1 : -1) * rng.range(5, 46), rng.range(-12, -6.5), ((i + rng.next()) / PUFFS) * PUFF_SPAN, w, w * rng.range(0.34, 0.46)],
        i * 5,
      );
    }
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...env, uPuff: { value: puffTexture() } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vPos;
        void main() {
          vUv = uv;
          vec4 c = viewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec2 s = vec2(instanceMatrix[0][0], instanceMatrix[1][1]);
          c.xy += position.xy * s;
          vPos = (instanceMatrix * vec4(position.x, position.y, 0.0, 1.0)).xyz;
          gl_Position = projectionMatrix * c;
        }`,
      fragmentShader: /* glsl */ `
        ${SKY_GLSL}
        uniform vec3 uCloudLight, uCloudShade;
        uniform sampler2D uPuff;
        varying vec2 vUv;
        varying vec3 vPos;
        void main() {
          vec4 t = texture2D(uPuff, vUv);
          vec3 toPoint = vPos - cameraPosition;
          float a = t.a * 0.72 * smoothstep(7.0, 18.0, length(toPoint)) * smoothstep(150.0, 105.0, -vPos.z);
          vec3 c = mix(uCloudShade, uCloudLight, t.r) + uGlow * 0.1 * t.r;
          gl_FragColor = vec4(addFog(c, toPoint), a);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, PUFFS);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -8;
  }

  update(distance: number): void {
    for (let i = 0; i < PUFFS; i++) {
      const o = i * 5;
      const ahead = (((this.spot[o + 2] - distance) % PUFF_SPAN) + PUFF_SPAN) % PUFF_SPAN;
      this.m.makeScale(this.spot[o + 3], this.spot[o + 4], 1);
      this.m.setPosition(this.spot[o], this.spot[o + 1], 6 - ahead);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** r = cuanta luz recibe, a = opacidad. */
function puffTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  const rng = new Rng(3);
  const ball = (x: number, y: number, r: number): void => {
    const grd = g.createRadialGradient(x - r * 0.1, y - r * 0.45, r * 0.05, x, y, r);
    grd.addColorStop(0, "rgba(255,255,255,0.95)");
    grd.addColorStop(0.45, "rgba(190,190,190,0.7)");
    grd.addColorStop(1, "rgba(60,60,60,0)");
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  for (let i = 0; i < 22; i++) {
    const k = rng.range(-1, 1);
    const r = (1 - k * k * 0.7) * rng.range(24, 40);
    ball(128 + k * 88, 84 - (1 - k * k) * rng.range(0, 30), r);
  }
  const t = new THREE.CanvasTexture(c);
  t.premultiplyAlpha = false;
  return t;
}
