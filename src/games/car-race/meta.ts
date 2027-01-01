import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "car-race",
  title: "Neon Drift",
  description: "Carreras de derrape en una ciudad de noche y mojada: 6 circuitos, mini turbos por derrapar, fantasma de tu mejor carrera, ranking por pista y salas online.",
  path: "/games/car-race/",
  controls: "Flechas o WASD para manejar. Mantené Espacio o Shift al doblar para derrapar y soltá para largar el turbo.",
  howTo: {
    intro: "Derrapá en las curvas para cargar el turbo y soltá a la salida. Rozar la pared te frena.",
    actions: [
      { title: "Manejar", icons: ["arrows", "wasd", "tap"], note: "en el celu acelera solo" },
      { title: "Derrapar", icons: ["space", "key:SHIFT", "btn:DERRAPE"], note: "mantené al doblar, soltá: turbo" },
      { title: "Frenar", icons: ["arrow-down", "key:S", "btn:FRENO"] },
    ],
  },
  accent: "#00f0ff",
  category: "Carreras",
  order: 110,
  added: "2026-07-03",
  mobile: true,

  roomTimeLimitSec: 240,
};

export const scoring: GameScoring = {
  direction: "lower",
  // Temporada 2: con derrape y mini turbo los tiempos de antes no son comparables.
  season: "2",
  // Un ranking independiente por circuito (variante = id de la pista).
  variants: ["monaco", "shanghai", "silverstone", "red-dune", "glacier-loop", "magma-eight"],
  variantLabel: (v) =>
    ({
      monaco: "Mónaco",
      shanghai: "Shanghái",
      silverstone: "Silverstone",
      "red-dune": "Duna Roja",
      "glacier-loop": "Glaciar",
      "magma-eight": "Volcán",
    })[v] ?? v,
  format: (n) => {
    const m = Math.floor(n / 60000);
    const s = Math.floor((n % 60000) / 1000);
    const cs = Math.floor((n % 1000) / 10);
    return `${m}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
  },
};
