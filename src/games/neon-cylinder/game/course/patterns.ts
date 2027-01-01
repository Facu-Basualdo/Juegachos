import type { PatternId, Step } from "./types";
import type { Rng } from "./rng";

/**
 * Los patrones: frases cortas que se leen de un vistazo y se resuelven con un gesto
 * (girar parejo, ir y venir, saltar a compas). Cada uno devuelve sus pasos relativos;
 * el `Course` les pone tiempos y se asegura de que se puedan pasar.
 *
 * `k` es la intensidad (0..1, ver `intensityAt`): abre las maniobras y alarga las frases.
 */
type Pattern = (rng: Rng, k: number) => Step[];

const repeat = (n: number, step: (i: number) => Step): Step[] => Array.from({ length: n }, (_, i) => step(i));

export const PATTERNS: Record<PatternId, Pattern> = {
  /** Respiro: puertas casi alineadas y seguidas. A mitad, un nucleo afuera de la linea. */
  pasillo: (rng, k) => {
    const n = rng.int(5, 7);
    const drift = rng.sign() * rng.range(0.1, 0.16 + 0.12 * k);
    const prize = rng.int(1, 2);
    const side = rng.sign() * rng.range(0.9, 1.3);
    return repeat(n, (i) => ({
      turn: drift,
      beats: 0.7,
      size: 1.05,
      detour: i === prize ? side : i === prize + 3 ? -side : undefined,
    }));
  },

  /** Girar siempre para el mismo lado, a ritmo parejo. */
  espiral: (rng, k) => {
    const dir = rng.sign();
    const turn = rng.range(0.6, 0.75) + 0.3 * k;
    const n = rng.int(6, 8);
    const prize = rng.chance(0.6) ? rng.int(3, n - 1) : -1;
    // El nucleo queda del lado del que se viene: hay que frenar la espiral para juntarlo.
    return repeat(n, (i) => ({ turn: dir * turn, beats: 0.85, detour: i === prize ? dir * -0.6 : undefined }));
  },

  /** Ida y vuelta entre dos lineas. */
  zigzag: (rng, k) => {
    const dir = rng.sign();
    const turn = rng.range(0.85, 1.05) + 0.35 * k;
    const n = rng.int(5, 7);
    const prize = rng.chance(0.6) ? rng.int(2, n - 1) : -1;
    return repeat(n, (i) => {
      const t = dir * (i % 2 ? -turn : turn);
      // El nucleo queda pasado de largo: hay que seguir girando un poco mas y volver.
      return { turn: t, detour: i === prize ? -t * 0.45 : undefined };
    });
  },

  /** Las aberturas caen justo enfrente: un salto por disco. */
  saltos: (rng, k) => {
    const lean = rng.sign() * rng.range(0, 0.25 * k);
    const n = rng.int(3, 4 + Math.round(2 * k));
    const prize = rng.chance(0.5) ? rng.int(1, n - 1) : -1;
    const side = rng.sign() * 0.75;
    return repeat(n, (i) => ({ turn: Math.PI + lean, detour: i === prize ? side : undefined }));
  },

  /** Dos pasos de espiral y un salto, y otra vez. */
  escalera: (rng, k) => {
    const dir = rng.sign();
    const turn = 0.55 + 0.25 * k;
    return repeat(rng.int(2, 3) * 3, (i) => (i % 3 === 2 ? { turn: Math.PI } : { turn: dir * turn, beats: 0.85 }));
  },

  /** Medio disco cerrado: cuartos de vuelta y saltos, rapido y ancho. */
  medias: (rng) => {
    const dir = rng.sign();
    return repeat(rng.int(5, 8), () => ({
      turn: rng.chance(0.35) ? Math.PI : dir * (Math.PI / 2) * (rng.chance(0.25) ? -1 : 1),
      shape: "half",
      beats: 0.85,
    }));
  },

  /** Dos puertas enfrentadas que giran un cuarto: se elige para que lado. */
  dobles: (rng, k) => {
    const turn = rng.sign() * (Math.PI / 2 - rng.range(0, 0.3));
    const n = rng.int(4, 6);
    const prize = rng.chance(0.5) ? rng.int(1, n - 1) : -1;
    // A contramano del cuarto de vuelta: para juntarlo conviene salir por la otra puerta.
    return repeat(n, (i) => ({
      turn,
      shape: "double",
      size: 0.95 - 0.05 * k,
      detour: i === prize ? -turn * 0.55 : undefined,
    }));
  },

  /** Tres puertas angostas que se corren media separacion. */
  triples: (rng) => {
    const dir = rng.sign();
    return repeat(rng.int(4, 6), () => ({ turn: (dir * Math.PI) / 3, shape: "triple", size: 0.9, beats: 0.95 }));
  },

  /** Discos que giran todos para el mismo lado, como engranajes de un mismo eje. */
  molino: (rng, k) => {
    const dir = rng.sign();
    const spin = dir * (rng.range(0.55, 0.75) + 0.45 * k);
    const turn = dir * rng.range(0.35, 0.8);
    return repeat(rng.int(4, 5), () => ({ turn, spin, beats: 1.1, size: 1.1 }));
  },

  /** Discos que giran uno para cada lado. */
  tijera: (rng, k) => {
    const dir = rng.sign();
    const spin = 0.7 + 0.5 * k;
    return repeat(rng.int(4, 6), (i) => ({
      turn: (i % 2 ? -dir : dir) * rng.range(0.7, 1),
      spin: (i % 2 ? -dir : dir) * spin,
      beats: 1.1,
      size: 1.1,
    }));
  },

  /** Una puerta ancha y una rendija con un nucleo del otro lado: elegi. */
  horquilla: (rng, k) => {
    const dir = rng.sign();
    return repeat(rng.int(3, 5), (i) =>
      i % 2 ? { turn: dir * (0.5 + 0.2 * k), beats: 0.95 } : { turn: dir * rng.range(0.6, 0.9), shape: "fork", beats: 1.1 },
    );
  },
};

/** Desde que segundo puede salir cada patron, y con cuanto peso. */
export const PATTERN_RULES: Record<PatternId, { from: number; weight: number }> = {
  pasillo: { from: 0, weight: 0.7 },
  espiral: { from: 0, weight: 1 },
  zigzag: { from: 0, weight: 1 },
  saltos: { from: 0, weight: 1 },
  medias: { from: 12, weight: 1 },
  horquilla: { from: 16, weight: 1 },
  dobles: { from: 18, weight: 1 },
  escalera: { from: 24, weight: 1 },
  molino: { from: 34, weight: 1 },
  triples: { from: 46, weight: 0.9 },
  tijera: { from: 55, weight: 0.9 },
};

/** Patrones propios de cada zona (indice modulo la cantidad de zonas): salen mucho mas seguido ahi. */
export const ZONE_PATTERNS: readonly (readonly PatternId[])[] = [
  ["espiral", "zigzag", "saltos"],
  ["medias", "horquilla", "saltos"],
  ["dobles", "escalera"],
  ["molino", "zigzag"],
  ["triples", "espiral", "horquilla"],
  ["tijera", "saltos", "escalera"],
];
