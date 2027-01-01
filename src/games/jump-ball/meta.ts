import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "jump-ball",
  title: "Bounce Rush",
  description:
    "Saltá de isla en isla hacia el atardecer: elegí camino, usá los hongos, esquivá las zarzas y juntá gemas sin caerte al mar de nubes.",
  path: "/games/jump-ball/",
  controls: "Flechas o A/D para moverte a los costados; con el mouse o el dedo, la bola te sigue. Salta sola.",
  howTo: {
    intro: "La bola salta sola: llevala a los costados para caer siempre en una isla. Sumás metros y 10 por gema.",
    actions: [{ title: "Moverte", icons: ["ad", "arrows-lr", "mouse", "swipe"] }],
  },
  accent: "#ff8a3d",
  category: "Arcade",
  order: 50,
  added: "2026-07-03",
  mobile: true,
};

// Temporada 2: recorrido nuevo y puntaje en metros + gemas (antes eran filas).
export const scoring: GameScoring = { direction: "higher", season: "2" };
