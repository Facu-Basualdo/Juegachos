import type { Vec3 } from "./CamaleonProtocol";

/**
 * Las diez poses. Las extremidades se definen por hacia donde APUNTAN (en el marco del
 * torso o de la cadera), que se lee mejor que tres angulos: `dir` es hacia donde va el
 * brazo o el muslo, `front` hacia donde se flexiona el codo o hacia donde mira la
 * rodilla, y `bend` cuantos grados se dobla. El lado derecho es el espejo del izquierdo
 * salvo que se declare aparte.
 *
 * El cuerpo mira a +z, la izquierda es +x. La altura no se declara: cada pose se apoya
 * sola en su punto mas bajo (`Skeleton.ground`).
 */
export interface LimbPose {
  dir: Vec3;
  front: Vec3;
  bend: number;
  /** Mano o pie: grados que se quiebra la punta. */
  tip?: number;
}

export interface PoseDef {
  id: string;
  name: string;
  /** Giro del cuerpo entero (grados, orden XYZ). */
  root: Vec3;
  /** Flexion hacia adelante de cintura, pecho, cuello y cabeza (grados). */
  spine: number;
  chest: number;
  neck: number;
  head: number;
  arm: LimbPose;
  armR?: LimbPose;
  leg: LimbPose;
  legR?: LimbPose;
  /** Se pega de espaldas a la pared, si hay una cerca. */
  wall?: boolean;
}

export const POSES: PoseDef[] = [
  {
    id: "firme",
    name: "Firme",
    root: [0, 0, 0],
    spine: 0,
    chest: 0,
    neck: 0,
    head: 0,
    arm: { dir: [0.13, -1, 0.02], front: [0, 0, 1], bend: 8 },
    leg: { dir: [0.03, -1, 0], front: [0.12, 0, 1], bend: 0 },
  },
  {
    id: "estampilla",
    name: "Estampilla",
    root: [0, 0, 0],
    spine: 0,
    chest: 0,
    neck: 0,
    head: 0,
    arm: { dir: [0.05, -1, 0], front: [0.4, 0, 1], bend: 0 },
    leg: { dir: [0, -1, 0], front: [1, 0, 0.16], bend: 0 },
    wall: true,
  },
  {
    id: "estrella",
    name: "Estrella",
    root: [0, 0, 0],
    spine: 0,
    chest: 0,
    neck: 0,
    head: 0,
    arm: { dir: [1, 0.62, 0], front: [0, 0, 1], bend: 0 },
    leg: { dir: [0.52, -1, 0], front: [1, 0.4, 0.2], bend: 0 },
    wall: true,
  },
  {
    id: "bolita",
    name: "Bolita",
    root: [-6, 0, 0],
    spine: 30,
    chest: 26,
    neck: 26,
    head: 24,
    arm: { dir: [0.16, -0.62, 0.8], front: [-0.7, 0.3, 0.4], bend: 62 },
    leg: { dir: [0.1, 0.9, 1], front: [0, 1, -0.9], bend: 134, tip: 4 },
  },
  {
    id: "siesta",
    name: "Siesta",
    root: [-90, 0, 0],
    spine: 0,
    chest: 0,
    neck: 0,
    head: 0,
    arm: { dir: [0.1, -1, -0.02], front: [0.6, 0, 1], bend: 0 },
    leg: { dir: [0.05, -1, 0], front: [0.55, 0, 1], bend: 0, tip: 38 },
  },
  {
    id: "zocalo",
    name: "Zócalo",
    root: [0, 0, 90],
    spine: 0,
    chest: 0,
    neck: 0,
    head: 0,
    arm: { dir: [0.02, -1, 0.1], front: [0, 0, 1], bend: 4 },
    leg: { dir: [0.0, -1, 0], front: [0, 0, 1], bend: 0, tip: 50 },
    wall: true,
  },
  {
    id: "sentado",
    name: "Sentado",
    root: [0, 0, 0],
    spine: 0,
    chest: 2,
    neck: 0,
    head: 0,
    arm: { dir: [0.09, -1, 0.3], front: [0, 0, 1], bend: 26 },
    leg: { dir: [0.06, 0, 1], front: [0, 1, 0], bend: 0 },
  },
  {
    id: "mesita",
    name: "Mesita",
    root: [90, 0, 0],
    spine: 0,
    chest: 0,
    neck: 14,
    head: 22,
    arm: { dir: [0.03, 0.04, 1], front: [0, 1, 0], bend: 0, tip: -70 },
    leg: { dir: [0.03, 0.02, 1], front: [0, 1, 0], bend: 88, tip: 50 },
  },
  {
    id: "perchero",
    name: "Perchero",
    root: [0, 0, 0],
    spine: 0,
    chest: 0,
    neck: 0,
    head: 0,
    arm: { dir: [1, 0.02, 0], front: [0, 1, 0], bend: 88 },
    leg: { dir: [0, -1, 0], front: [0.08, 0, 1], bend: 0 },
  },
  {
    id: "pino",
    name: "Pino",
    root: [180, 0, 0],
    spine: 0,
    chest: 0,
    neck: -8,
    head: -14,
    arm: { dir: [0.12, 1, 0], front: [0, 0, 1], bend: 0, tip: -72 },
    leg: { dir: [0.03, -1, 0], front: [0, 0, 1], bend: 0, tip: 45 },
  },
];

export const POSE_FIRME = 0;
export const POSE_SENTADO = 6;
