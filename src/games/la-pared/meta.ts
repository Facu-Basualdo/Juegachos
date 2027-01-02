import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "la-pared",
  title: "La Pared",
  description:
    "Sábado a la noche, estudio de televisión y una pared de goma espuma que se te viene encima con un agujero en forma de persona. Poné el cuerpo en esa pose antes de que llegue o terminás en la pileta con un patito inflable. Cada pared viene más rápido, y algunas hacen trampa: la pantalla se queda sin señal, el agujero viene tapado o te cambian la silueta por el camino.",
  path: "/games/la-pared/",
  controls: "Flechas: izquierda y derecha mueven cada brazo, arriba levanta una pierna, abajo abre las piernas. ESPACIO agacha.",
  howTo: {
    intro: "Poné el cuerpo como el agujero antes de que llegue la pared. Si no encajás, al agua.",
    actions: [
      { title: "Brazos", icons: ["arrows-lr"], note: "uno cada flecha: al costado, arriba, abajo" },
      { title: "Piernas", icons: ["arrows-ud"], note: "arriba levanta una, abajo las abre" },
      { title: "Agacharse", icons: ["space"], note: "otra vez y te parás" },
    ],
  },
  accent: "#ff5fa2",
  category: "Reflejos",
  order: 1210,
  added: "2026-12-23",
  mobile: false,
  // Quieto se cae en la primera pared; esto es la red si una pestaña se cuelga.
  roomTimeLimitSec: 170,
};

/** Paredes por mil, mas lo temprano que se clavo cada pose (desempata, no se muestra). */
export const scoring: GameScoring = {
  direction: "higher",
  format: (score) => {
    const n = Math.floor(score / 1000);
    return `${n} ${n === 1 ? "pared" : "paredes"}`;
  },
};
