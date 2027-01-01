import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "reaction-time",
  title: "Reflex",
  description: "Cinco largadas frente al semáforo: reaccioná apenas se prendan las flechas verdes. El puntaje es tu tiempo de reacción promedio.",
  path: "/games/reaction-time/",
  controls: "Clic, toque o ENTER apenas se prendan las flechas verdes, lo más rápido que puedas.",
  howTo: {
    intro: "Esperá las flechas verdes y reaccioná lo más rápido que puedas. Son cinco rondas.",
    actions: [
      { title: "Reaccionar", icons: ["click", "enter", "tap"] },
    ],
  },
  accent: "#39ff14",
  category: "Reflejos",
  order: 60,
  added: "2026-07-03",
  mobile: true,

  roomTimeLimitSec: 90,
};

export const scoring: GameScoring = {
  direction: "lower",
  format: (n) => `${Math.round(n)} ms`,
};
