import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "ring-runner",
  title: "Ring Runner",
  description:
    "La aguja de un reloj gira sin parar: tocá justo cuando cruza la ventana. Cada tanto se abre otra complicación: ventanas que se mueven, topes que la hacen rebotar y una segunda esfera.",
  path: "/games/ring-runner/",
  controls: "Espacio, clic o toque cuando la aguja pase por la ventana. El centro rojo vale más.",
  howTo: {
    intro: "Tocá cuando la aguja pasa por la ventana clara. El centro rojo vale doble.",
    actions: [{ title: "Tocar", icons: ["space", "click", "tap"] }],
  },
  accent: "#c69a52",
  category: "Precisión",
  order: 340,
  added: "2026-07-06",
  mobile: true,

  roomTimeLimitSec: 180,
};

export const scoring: GameScoring = { direction: "higher", season: "2" };
