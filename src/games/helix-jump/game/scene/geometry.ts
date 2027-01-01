import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  CELL,
  DANGER_COLOR,
  RING_INNER,
  RING_OUTER,
  RING_THICKNESS,
  SPIKE_COLOR,
  SPIKE_TIP_COLOR,
} from "../constants";

interface Profile {
  inner: number;
  outer: number;
  top: number;
  bottom: number;
  bevel: number;
}

const RING: Profile = {
  inner: RING_INNER, outer: RING_OUTER, top: 0, bottom: -RING_THICKNESS, bevel: 0.1,
};
/** Montura de goma que abraza el anillo: sobresale de todos lados. */
const SADDLE: Profile = {
  inner: RING_INNER, outer: RING_OUTER + 0.07, top: 0.035, bottom: -RING_THICKNESS - 0.05, bevel: 0.1,
};

const CORNER_STEPS = 3;
const END_STEPS = 4;
const ARC_STEP = THREE.MathUtils.degToRad(5);

/** Rectangulo de esquinas redondas en el plano (radio, altura), achicado `inset`. */
function crossSection(p: Profile, inset: number): [number, number][] {
  const r = Math.max(0.004, p.bevel - inset * 0.6);
  const x0 = p.inner + inset;
  const x1 = p.outer - inset;
  const y0 = p.bottom + inset;
  const y1 = p.top - inset;
  const corners: [number, number, number][] = [
    [x1 - r, y0 + r, -Math.PI / 2],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, Math.PI / 2],
    [x0 + r, y0 + r, Math.PI],
  ];
  const points: [number, number][] = [];
  for (const [cx, cy, from] of corners) {
    for (let i = 0; i <= CORNER_STEPS; i++) {
      const a = from + (i / CORNER_STEPS) * (Math.PI / 2);
      points.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  }
  return points;
}

/**
 * Arco macizo de bordes gordos, centrado en el angulo 0 (+Z). Las dos puntas tambien
 * se redondean: cada seccion se va achicando como un cuarto de circulo.
 */
function buildArc(p: Profile, span: number): THREE.BufferGeometry {
  const half = span / 2;
  const mid = (p.inner + p.outer) / 2;
  const closed = span > Math.PI * 2 - 1e-4;
  const sections: { angle: number; points: [number, number][] }[] = [];

  if (!closed) {
    for (let i = 0; i < END_STEPS; i++) {
      const a = (i / END_STEPS) * (Math.PI / 2);
      sections.push({
        angle: -half + (p.bevel * (1 - Math.cos(a))) / mid,
        points: crossSection(p, p.bevel * (1 - Math.sin(a))),
      });
    }
  }
  const pad = closed ? 0 : p.bevel / mid;
  const steps = Math.max(1, Math.round((span - pad * 2) / ARC_STEP));
  const full = crossSection(p, 0);
  for (let i = 0; i <= steps; i++) {
    sections.push({ angle: -half + pad + ((span - pad * 2) * i) / steps, points: full });
  }
  if (!closed) {
    for (let i = END_STEPS - 1; i >= 0; i--) {
      sections.push({ angle: -sections[i].angle, points: sections[i].points });
    }
  }

  const n = full.length;
  const positions: number[] = [];
  const indices: number[] = [];
  for (const s of sections) {
    const sin = Math.sin(s.angle);
    const cos = Math.cos(s.angle);
    for (const [r, y] of s.points) positions.push(r * sin, y, r * cos);
  }
  for (let s = 0; s < sections.length - 1; s++) {
    for (let k = 0; k < n; k++) {
      const a = s * n + k;
      const c = s * n + ((k + 1) % n);
      indices.push(a, a + n, c, a + n, c + n, c);
    }
  }
  if (!closed) {
    for (const end of [0, sections.length - 1]) {
      const s = sections[end];
      const center = positions.length / 3;
      const y = (p.top + p.bottom) / 2;
      positions.push(mid * Math.sin(s.angle), y, mid * Math.cos(s.angle));
      for (let k = 0; k < n; k++) {
        const a = end * n + k;
        const b = end * n + ((k + 1) % n);
        if (end === 0) indices.push(center, a, b);
        else indices.push(center, b, a);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function paint(geometry: THREE.BufferGeometry, colorAt: (y: number) => THREE.Color): void {
  const pos = geometry.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) colorAt(pos.getY(i)).toArray(colors, i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

/** Tira de puas: montura oscura con pinchos arriba y en el canto, en una sola malla. */
function buildDanger(span: number): THREE.BufferGeometry {
  const dark = new THREE.Color(DANGER_COLOR);
  const red = new THREE.Color(SPIKE_COLOR);
  const tip = new THREE.Color(SPIKE_TIP_COLOR);

  const saddle = buildArc(SADDLE, span);
  paint(saddle, () => dark);
  const parts = [saddle];

  const height = 0.3;
  const makeSpike = (): THREE.BufferGeometry => {
    const cone = new THREE.ConeGeometry(0.125, height, 9, 2);
    cone.translate(0, height / 2, 0);
    paint(cone, (y) => (y > height * 0.9 ? tip : red));
    cone.deleteAttribute("uv");
    return cone;
  };

  const columns = Math.max(1, Math.round(span / (CELL * 0.72)));
  const usable = span - 0.1;
  for (let c = 0; c < columns; c++) {
    const a = -usable / 2 + (usable * (c + 0.5)) / columns;
    for (const r of [1.1, 1.55, 2.0]) {
      const spike = makeSpike();
      spike.translate(r * Math.sin(a), SADDLE.top - 0.02, r * Math.cos(a));
      parts.push(spike);
    }
    // Los del canto: la silueta pincha aunque el piso se vea de costado.
    const rim = makeSpike();
    rim.scale(0.9, 0.75, 0.9);
    rim.rotateX(Math.PI / 2);
    rim.translate(0, (SADDLE.top + SADDLE.bottom) / 2, SADDLE.outer - 0.03);
    rim.rotateY(a);
    parts.push(rim);
  }

  const merged = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return merged;
}

/** Geometrias compartidas por ancho: los anchos posibles son pocos y se repiten. */
export class ArcLibrary {
  private readonly rings = new Map<number, THREE.BufferGeometry>();
  private readonly dangers = new Map<number, THREE.BufferGeometry>();

  ring(half: number): THREE.BufferGeometry {
    return cached(this.rings, half, () => buildArc(RING, half * 2));
  }

  danger(half: number): THREE.BufferGeometry {
    return cached(this.dangers, half, () => buildDanger(half * 2));
  }
}

function cached(
  map: Map<number, THREE.BufferGeometry>,
  half: number,
  build: () => THREE.BufferGeometry,
): THREE.BufferGeometry {
  const key = Math.round(half * 1000);
  let geometry = map.get(key);
  if (!geometry) {
    geometry = build();
    map.set(key, geometry);
  }
  return geometry;
}

/** Radio del centro de un pedazo de piso roto. */
export const SHARD_RADIUS = (RING_INNER + RING_OUTER) / 2;

/** Pedazo de anillo con el origen en su propio centro, para que gire sobre si mismo. */
export function buildShard(span: number): THREE.BufferGeometry {
  return buildArc(RING, span).translate(0, RING_THICKNESS / 2, -SHARD_RADIUS);
}
