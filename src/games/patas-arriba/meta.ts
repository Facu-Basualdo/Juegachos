import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";

export const meta: GameEntry = {
  id: "patas-arriba",
  title: "Patas Arriba",
  description:
    "Un gato corre solo entre dos ciudades enfrentadas, una dada vuelta sobre la otra. Con un botón das vuelta la gravedad y pasás de una terraza a la de arriba: esquivá huecos, chimeneas y rejas sin caerte al vacío.",
  path: "/games/patas-arriba/",
  controls:
    "ESPACIO, click o un toque en la pantalla: da vuelta la gravedad. Solo funciona cuando el gato está apoyado.",
  howTo: {
    intro: "Corrés solo. Da vuelta la gravedad para pasar de una ciudad a la otra sin caerte ni chocar.",
    actions: [
      { title: "Dar vuelta", icons: ["space", "click", "tap"], note: "solo con las patas apoyadas" },
    ],
  },
  accent: "#13d3c0",
  category: "Arcade",
  order: 1100,
  added: "2026-12-23",
  mobile: true,
  // Una partida normal dura 30 a 90 s; esto es para que un experto no estire la ronda.
  roomTimeLimitSec: 150,
};

// Puntaje = metros recorridos (mayor es mejor).
export const scoring: GameScoring = {
  direction: "higher",
  format: (n) => `${n} m`,
};
