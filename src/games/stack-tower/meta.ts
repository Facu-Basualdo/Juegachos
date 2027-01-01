import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "stack-tower",
  title: "Torre Infinita",
  description:
    "Apilá bloques de papel desde la vereda hasta la luna. Lo que sobra se corta; encastrá perfecto varias veces seguidas y el bloque vuelve a crecer.",
  path: "/games/stack-tower/",
  controls: "Espacio, clic o toque para soltar cada bloque.",
  howTo: {
    intro: "Soltá cada bloque justo encima del otro: lo que sobra se corta. Tres perfectos seguidos y vuelve a crecer.",
    actions: [{ title: "Soltar", icons: ["space", "click", "tap"] }],
  },
  accent: "#e0573f",
  category: "Precisión",
  order: 30,
  added: "2026-07-03",
  mobile: true,

  roomTimeLimitSec: 180,
};

/** Temporada 2: el bonus por perfecto y la curva nueva no se comparan con las marcas viejas. */
export const scoring: GameScoring = { direction: "higher", season: "2" };
