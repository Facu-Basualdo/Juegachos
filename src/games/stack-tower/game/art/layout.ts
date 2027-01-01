import { BANDS } from "../bands";
import type { SpriteDef } from "./paper";
import { noise } from "./paper";
import * as city from "./city";
import * as sky from "./sky";
import * as space from "./space";

/** Que pieza va en que lugar del viaje. */

export type Anim = "still" | "drift" | "sway" | "bob" | "fly" | "spin";

export interface Floater {
  def: SpriteDef;
  /** Segundo cuadro del aleteo. */
  alt?: SpriteDef;
  x: number;
  /** Piso en el que queda a media pantalla. */
  floor: number;
  /** 1 = a la distancia de la torre; menos = mas lejos. */
  depth: number;
  scale: number;
  anim: Anim;
  flip: boolean;
  phase: number;
}

/** Pieza apoyada en la calle. */
export interface Grounded {
  def: SpriteDef;
  x: number;
  depth: number;
  /** Cuanto mas arriba de la vereda apoya, en unidades de pantalla. */
  lift: number;
  scale: number;
  flip: boolean;
}

const g = (def: SpriteDef, x: number, depth: number, lift = 0, scale = 1, flip = false): Grounded => ({ def, x, depth, lift, scale, flip });

/** Medianeras altas: flanquean la calle y terminan en las azoteas. */
export const ROOFS: readonly Grounded[] = [
  g(city.roofD, -760, 0.62, 44, 0.8),
  g(city.roofC, 640, 0.62, 44, 0.86),
  g(city.roofB, -470, 0.72, 34, 0.84, true),
  g(city.roofD, 420, 0.72, 34, 0.76, true),
  g(city.roofA, -285, 0.82, 22, 0.84),
  g(city.roofC, 830, 0.82, 22, 1.02),
  g(city.roofB, -900, 0.82, 22, 0.98),
];

export const STREET: readonly Grounded[] = [
  g(city.tree, -218, 1, -4, 0.9),
  g(city.lamp, 196, 1, -4),
  g(city.kiosk, 330, 1, -6),
  g(city.bench, -352, 1, -6),
  g(city.tree, 478, 1, -4, 1.06, true),
  g(city.bike, -450, 1, -8),
  g(city.lamp, -560, 1, -4),
  g(city.tree, -690, 1, -4, 1.1),
  g(city.bench, 620, 1, -6),
  g(city.tree, 790, 1, -4),
  g(city.kiosk, -860, 1, -6, 1, true),
  g(city.lamp, 940, 1, -4),
];

export const FRONT: readonly Grounded[] = [
  g(city.bush, -236, 1.2, -104, 1.05),
  g(city.bush, 262, 1.2, -108, 1.1, true),
  g(city.bush, -560, 1.2, -102, 1.3),
  g(city.bush, 620, 1.2, -104, 1.3),
  g(city.bush, 980, 1.2, -104, 1.2),
  g(city.bush, -980, 1.2, -104, 1.2),
];

const list: Floater[] = [];
function f(def: SpriteDef, x: number, floor: number, depth: number, scale = 1, anim: Anim = "still", flip = false, alt?: SpriteDef): void {
  list.push({ def, alt, x, floor, depth, scale, anim, flip, phase: noise(list.length * 5 + 3) * 6.283 });
}

// --- Nubes lejanas sobre los techos ---
for (let i = 0; i < 9; i++) f(sky.cloudFar, -880 + i * 220, 15 + noise(i + 70) * 6, 0.56, 0.8 + noise(i + 80) * 0.5, "drift", i % 2 === 0);

// --- Entre nubes ---
f(sky.kiteA, -168, 20, 0.82, 1, "sway");
f(sky.kiteDiamond, 196, 23, 0.8, 0.95, "sway");
f(sky.balloon, -330, 25.5, 0.78, 1.25, "bob");
f(sky.kiteB, 380, 20.5, 0.84, 1.15, "sway");
f(sky.kiteDiamond, -560, 21, 0.8, 1.1, "sway", true);
f(sky.kiteA, 640, 26, 0.8, 1.1, "sway");
f(sky.balloon, 830, 22, 0.7, 1, "bob", true);
for (const [x, y, s, far] of [[-120, 22.5, 1, 1], [150, 28, 1.15, 1], [-430, 23.5, 1.5, 0], [470, 24.5, 1.5, 0], [-760, 27, 1.5, 0], [300, 30, 1.3, 1], [-240, 30.5, 1.4, 1], [760, 29, 1.6, 0], [20, 33, 1.3, 1]])
  f(far ? sky.cloudFar : sky.cloudDay, x, y, far ? 0.6 : 0.72, s, "drift", x > 0);
f(sky.cloudBig, -520, 29, 1.12, 1.1, "drift");
f(sky.cloudBig, 470, 20, 1.12, 1, "drift", true);
f(sky.cloudBig, 560, 33.5, 1.1, 1.15, "drift");
for (const [x, y, s] of [[90, 19.5, 0.8], [130, 20.2, 0.65], [58, 20.6, 0.6], [-96, 26.6, 0.8], [-140, 27.2, 0.66], [-470, 18.5, 0.9], [-520, 19.1, 0.7]])
  f(sky.birdUp, x, y, 0.76, s, "fly", x < 0, sky.birdDown);

// --- Atardecer ---
f(sky.sun, 96, 38, 0.56, 1.15, "spin");
for (const [x, y, s] of [[-210, 34.5, 1], [250, 36, 1.1], [-560, 37, 1.35], [620, 35, 1.3], [-60, 41.5, 1.15], [-380, 42, 1.2], [430, 41, 1.3], [820, 39, 1.3], [-850, 41, 1.2]])
  f(sky.streakDusk, x, y, 0.68, s, "drift", x > 0);
for (const [x, y, s] of [[-190, 38.5, 1.15], [206, 43, 1.1], [-540, 40, 1.5], [560, 39.5, 1.5], [850, 43, 1.4]])
  f(y < 40 ? sky.cloudDusk : sky.cloudPlum, x, y, 0.82, s, "drift", x > 0);
for (const [x, y, s] of [[-120, 35.8, 0.9], [-76, 36.4, 0.75], [-160, 36.7, 0.7], [-36, 37.1, 0.6], [330, 37.6, 0.95], [376, 38.2, 0.75], [-420, 35, 0.9], [-466, 35.6, 0.7]])
  f(sky.birdDarkUp, x, y, 0.78, s, "fly", x > 0, sky.birdDarkDown);
f(sky.plane, 330, 47, 0.84, 0.95, "fly");

// --- Estratosfera ---
f(sky.weatherBalloon, -172, 50, 0.86, 1.1, "bob");
f(sky.weatherBalloon, 410, 54, 0.8, 1, "bob");
f(sky.aurora, -330, 56, 0.66, 1.5, "drift");
f(sky.aurora, 330, 58.5, 0.64, 1.6, "drift", true);
f(sky.aurora, -880, 58, 0.66, 1.4, "drift");
f(sky.plane, -430, 52.5, 0.74, 0.8, "fly", true);
for (const [x, y, s] of [[-240, 47.5, 1.1], [260, 49, 1.2], [-620, 48.5, 1.3], [640, 50, 1.4], [60, 53.5, 1.1], [-70, 49.4, 0.8]])
  f(sky.streakNight, x, y, 0.66, s, "drift", x > 0);

// --- Satelites ---
f(space.satellite, 176, 63.5, 0.84, 0.9, "bob");
f(space.sputnik, -178, 67, 0.84, 1, "bob");
f(space.astronaut, 190, 71.5, 0.86, 1.1, "bob");
f(space.comet, -150, 73.5, 0.72, 1, "still");
f(space.satellite, -430, 62, 0.76, 1.1, "bob", true);
f(space.rocket, 440, 67.5, 0.84, 1.25, "bob");
f(space.astronaut, -480, 70.5, 0.8, 1.1, "bob", true);
f(space.comet, 640, 72, 0.7, 1.1, "still");
f(space.sputnik, 720, 64, 0.74, 1, "bob");
f(space.satellite, -800, 68, 0.7, 1, "bob");

// --- La luna ---
f(space.moon, -70, 87, 0.56, 1.12, "still");
f(space.rocket, 186, 82.5, 0.86, 1, "bob");
f(space.astronaut, -420, 84, 0.8, 1.2, "bob");
f(space.planetSmall, 410, 88, 0.68, 1.3, "still");
f(space.comet, 430, 79, 0.72, 1.1, "still");
f(space.satellite, 560, 92, 0.76, 1, "bob", true);

// --- Estrellas colgadas: aparecen de a poco desde la estratosfera ---
const FIRST_STAR = 48;
const LAST_FLOOR = 620;
for (let i = 0; i < 900; i++) {
  const t = i / 900;
  const floor = FIRST_STAR + (LAST_FLOOR - FIRST_STAR) * t + noise(i + 500) * 2;
  const x = (noise(i * 3 + 900) * 2 - 1) * 1000;
  const v = noise(i * 7 + 40);
  f(v > 0.8 ? space.starBig : v > 0.45 ? space.starMid : space.starTiny, x, floor, 0.48 + Math.round(v * 5) * 0.01, 0.9 + noise(i + 99) * 0.4, "sway");
}

// --- Mas alla: un tramo que se repite, corrido de lado en cada vuelta ---
const BEYOND = BANDS[BANDS.length - 1].from;
const LOOP = 30;
for (let n = 0; BEYOND + n * LOOP < LAST_FLOOR; n++) {
  const at = BEYOND + n * LOOP;
  const side = n % 2 === 0 ? 1 : -1;
  f(space.planetRing, 186 * side, at + 5, 0.72, 1.1, "bob");
  f(space.galaxy, -150 * side, at + 11, 0.58, 1.15, "still", side < 0);
  f(space.planetTeal, 200 * side, at + 17, 0.74, 1, "bob");
  f(space.planetViolet, -186 * side, at + 23, 0.72, 1.05, "bob");
  f(space.comet, 120 * side, at + 27, 0.66, 1, "still", side < 0);
  f(space.planetTeal, -480 * side, at + 3, 0.7, 1.5, "bob");
  f(space.planetRing, -560 * side, at + 18, 0.66, 1.3, "bob", true);
  f(space.galaxy, 560 * side, at + 12, 0.58, 1.3, "still");
  f(space.planetViolet, 500 * side, at + 24, 0.7, 1.3, "bob");
  f(space.planetSmall, 380 * side, at + 8, 0.66, 1, "bob");
  f(space.planetSmall, -330 * side, at + 28, 0.64, 1.2, "bob");
  f(space.astronaut, 430 * side, at + 29, 0.8, 1, "bob", side < 0);
}

/** De lo mas lejano a lo mas cercano: es el orden de dibujo. */
export const FLOATERS: readonly Floater[] = list.sort((a, b) => a.depth - b.depth);

/** Todo lo que se hornea al abrir el juego, en el orden en que va a hacer falta. */
export const ALL_SPRITES: readonly SpriteDef[] = [
  city.farCity,
  city.houses,
  ...new Set([...ROOFS, ...STREET, ...FRONT].map((p) => p.def)),
  ...new Set([...list].sort((a, b) => a.floor - b.floor).flatMap((p) => (p.alt ? [p.def, p.alt] : [p.def]))),
];
