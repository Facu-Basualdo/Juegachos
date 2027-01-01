import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "neon-cylinder",
  title: "Neon Vortex",
  description:
    "Rodá por adentro de un túnel que cambia de mundo a cada rato: buscá la abertura de cada disco, girando o saltando al lado opuesto.",
  path: "/games/neon-cylinder/",
  controls: "Flechas o A/D para girar y Espacio para saltar al lado opuesto. En el celu: mantené un lado para girar y tocá SALTAR.",
  howTo: {
    intro: "Pasá por la abertura de cada disco. Los rombos suman 5, pero te sacan de la línea fácil.",
    actions: [
      { title: "Girar", icons: ["ad", "arrows-lr", "tap-sides"], note: "mantené apretado" },
      { title: "Saltar enfrente", icons: ["space", "btn:SALTAR"] },
    ],
  },
  accent: "#ff3f86",
  category: "Arcade",
  order: 10,
  added: "2026-07-03",
  mobile: true,
};

export const scoring: GameScoring = { direction: "higher", season: "2" };
