/**
 * Los tramos, disenados a mano.
 *
 * **Las distancias van en PASOS (120 por segundo), no en px**: `[60, 130]` es "de
 * los 0.50 a los 1.08 segundos de entrar al tramo". Las alturas van en px, con
 * y = 0 en el medio del pasillo, el piso normal en 150 y el techo en -150 (un
 * numero mas chico = mas arriba). Cruzar el pasillo entero lleva ~41 pasos.
 *
 * Reglas para escribir uno (las verifica `scripts/patas-arriba/check-courses.ts`):
 * - Empieza y termina con piso Y techo a la altura normal: se puede entrar y salir
 *   por cualquiera de los dos lados, y cualquier tramo encadena con cualquier otro.
 * - Tiene que poder pasarse entrando por el piso y por el techo, en todas las
 *   escalas que le tocan, y equivocandose hasta 50 ms en cada inversion.
 * - Se usa tambien espejado (piso por techo): no hace falta escribir el reverso.
 */
export interface ChunkDef {
  id: string;
  /** Largo total, en pasos. */
  len: number;
  /** Niveles de dificultad en los que puede salir (0 a 5, uno cada 11 s). */
  from: number;
  to: number;
  /** Terrazas de abajo: [desde, hasta, altura?]. Lo que no se cubre es vacio. */
  floor: number[][];
  /** Terrazas de la ciudad de arriba. */
  ceil: number[][];
  /** Chimeneas y tanques: [desde, hasta, alto, base?]. Alto negativo cuelga del techo. */
  blocks?: number[][];
  /** Tablones flotantes: [desde, hasta, altura del medio]. Se corren por las dos caras. */
  slabs?: number[][];
  /** Andamios que suben y bajan: [desde, hasta, altura, amplitud, periodo, fase]. */
  movers?: number[][];
  /** Rejas con pinches: [desde, hasta, superficie, -1 apunta arriba | 1 apunta abajo]. */
  spikes?: number[][];
}

/** Siempre el primero: dos segundos de carrera, un hueco abajo y uno arriba. */
export const OPENING: ChunkDef = {
  id: "largada",
  len: 640,
  from: 0,
  to: 0,
  floor: [
    [0, 250],
    [375, 640],
  ],
  ceil: [
    [0, 450],
    [570, 640],
  ],
};

export const CHUNKS: ChunkDef[] = [
  // ------------------------------------------------ Nivel 0: una idea por vez
  {
    id: "hueco",
    len: 250,
    from: 0,
    to: 1,
    floor: [[0, 70], [165, 250]],
    ceil: [[0, 180], [230, 250]],
  },
  {
    id: "chimenea",
    len: 260,
    from: 0,
    to: 1,
    floor: [[0, 260]],
    ceil: [[0, 260]],
    blocks: [[75, 100, 62], [185, 210, -62]],
  },
  {
    id: "vaiven",
    len: 330,
    from: 0,
    to: 2,
    floor: [[0, 70], [150, 250], [310, 330]],
    ceil: [[0, 170], [235, 330]],
  },
  {
    id: "reja",
    len: 260,
    from: 0,
    to: 2,
    floor: [[0, 260]],
    ceil: [[0, 260]],
    spikes: [[80, 108, 150, -1], [185, 213, -150, 1]],
  },

  // ----------------------------------------- Nivel 1: islas, escalones, bajadas
  {
    id: "islas",
    len: 370,
    from: 1,
    to: 3,
    floor: [[0, 60], [130, 210], [285, 370]],
    ceil: [[0, 145], [195, 300], [345, 370]],
  },
  {
    id: "escalon",
    len: 280,
    from: 1,
    to: 3,
    floor: [[0, 70], [70, 200, 80], [200, 280]],
    ceil: [[0, 130], [195, 280]],
  },
  {
    id: "terraza-baja",
    len: 300,
    from: 1,
    to: 3,
    floor: [[0, 60], [60, 210, 205], [210, 300]],
    ceil: [[0, 95], [155, 300]],
  },
  {
    id: "chimeneas",
    len: 340,
    from: 1,
    to: 3,
    floor: [[0, 340]],
    ceil: [[0, 340]],
    blocks: [[65, 88, 70], [150, 173, -70], [235, 258, 70]],
  },
  {
    id: "salto",
    len: 230,
    from: 1,
    to: 4,
    floor: [[0, 85], [112, 230]],
    ceil: [[0, 85], [112, 230]],
    spikes: [[178, 200, 150, -1]],
  },

  // ----------------------------------- Nivel 2: pasillos, tablones y andamios
  {
    id: "pasillo",
    len: 340,
    from: 2,
    to: 4,
    floor: [[0, 60], [60, 300, 70], [300, 340]],
    ceil: [[0, 130], [130, 270, -70], [270, 340]],
    spikes: [[188, 208, 70, -1]],
  },
  {
    id: "tablon",
    len: 290,
    from: 2,
    to: 5,
    floor: [[0, 80], [215, 290]],
    ceil: [[0, 80], [215, 290]],
    slabs: [[45, 240, 0]],
  },
  {
    id: "ventanas",
    len: 330,
    from: 2,
    to: 4,
    floor: [[0, 330]],
    ceil: [[0, 330]],
    blocks: [[85, 125, -200], [205, 245, 200]],
  },
  {
    id: "rejas",
    len: 340,
    from: 2,
    to: 4,
    floor: [[0, 340]],
    ceil: [[0, 340]],
    spikes: [[60, 90, 150, -1], [140, 170, -150, 1], [220, 250, 150, -1]],
  },
  {
    id: "andamio",
    len: 330,
    from: 2,
    to: 5,
    floor: [[0, 85], [250, 330]],
    ceil: [[0, 85], [250, 330]],
    movers: [[50, 275, 0, 34, 240, 0]],
  },
  {
    id: "escalera",
    len: 380,
    from: 2,
    to: 4,
    floor: [[0, 70], [70, 170, 100], [170, 270, 50], [270, 380]],
    ceil: [[0, 120], [180, 215], [285, 380]],
  },

  // --------------------------------------------- Nivel 3: todo mas apretado
  {
    id: "doble-salto",
    len: 360,
    from: 3,
    to: 5,
    floor: [[0, 85], [110, 200], [225, 360]],
    ceil: [[0, 85], [110, 200], [225, 360]],
    blocks: [[295, 317, 62]],
  },
  {
    id: "tablones",
    len: 400,
    from: 3,
    to: 5,
    floor: [[0, 75], [320, 400]],
    ceil: [[0, 75], [320, 400]],
    slabs: [[45, 190, 40], [155, 345, -60]],
  },
  {
    id: "pasillo-con-rejas",
    len: 400,
    from: 3,
    to: 5,
    floor: [[0, 60], [60, 360, 70], [360, 400]],
    ceil: [[0, 130], [130, 330, -70], [330, 400]],
    spikes: [[185, 205, 70, -1], [245, 265, -70, 1]],
  },
  {
    id: "andamio-con-reja",
    len: 360,
    from: 3,
    to: 5,
    floor: [[0, 85], [165, 230], [290, 360]],
    ceil: [[0, 85], [290, 360]],
    movers: [[50, 320, -30, 30, 220, 40]],
    spikes: [[175, 200, 150, -1]],
  },
  {
    id: "islas-cortas",
    len: 400,
    from: 3,
    to: 5,
    floor: [[0, 62], [120, 184], [240, 304], [360, 400]],
    ceil: [[0, 124], [180, 244], [300, 400]],
  },
  {
    id: "chimenea-y-reja",
    len: 330,
    from: 3,
    to: 5,
    floor: [[0, 330]],
    ceil: [[0, 330]],
    blocks: [[62, 84, 90], [222, 244, 90]],
    spikes: [[142, 170, -150, 1]],
  },

  // ------------------------------------------------ Nivel 4: lo que mata
  {
    id: "zigzag",
    len: 400,
    from: 4,
    to: 5,
    floor: [[0, 400]],
    ceil: [[0, 400]],
    blocks: [[60, 80, 150], [130, 150, -150], [200, 220, 150], [270, 290, -150]],
  },
  {
    id: "dos-andamios",
    len: 430,
    from: 4,
    to: 5,
    floor: [[0, 75], [350, 430]],
    ceil: [[0, 75], [350, 430]],
    movers: [[45, 215, 40, 26, 200, 0], [175, 375, -50, 26, 200, 100]],
  },
  {
    id: "tunel",
    len: 440,
    from: 4,
    to: 5,
    floor: [[0, 60], [60, 390, 60], [390, 440]],
    ceil: [[0, 125], [125, 360, -60], [360, 440]],
    spikes: [[175, 192, 60, -1], [232, 249, -60, 1], [289, 306, 60, -1]],
  },
  {
    id: "triple-salto",
    len: 380,
    from: 4,
    to: 5,
    floor: [[0, 75], [100, 170], [195, 265], [290, 380]],
    ceil: [[0, 75], [100, 170], [195, 265], [290, 380]],
  },
];
