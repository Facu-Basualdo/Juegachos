import type { GameEntry } from "../../games";
import type { GameScoring } from "../../shared/scoring-core";
import { formatRun } from "./game/score";

export const meta: GameEntry = {
  id: "casi-imposible",
  title: "Casi Imposible",
  description:
    "Llevá el cuadradito rojo hasta la zona verde sin tocar una sola bolita azul. Son 30 niveles, las monedas son obligatorias y cada muerte queda marcada en el piso. Parece fácil. No es.",
  path: "/games/casi-imposible/",
  controls: "Movete con las flechas o WASD (en el celu, arrastrá el dedo). Juntá las monedas y llegá al verde.",
  howTo: {
    intro: "Llegá a la zona verde con todas las monedas y sin tocar las bolitas azules. El verde te guarda.",
    actions: [{ title: "Moverse", icons: ["arrows", "wasd", "swipe"] }],
  },
  accent: "#e5342b",
  category: "Precisión",
  order: 1120,
  added: "2027-01-02",
  mobile: true,
  /** Quieto en el verde no se muere nunca: sin tope, un jugador ausente frena la sala. */
  roomTimeLimitSec: 180,
  seo: {
    title: "Casi Imposible: el juego más difícil del mundo, online gratis",
  },
};

/**
 * Niveles pasados y, a igualdad, menos muertes (ver `score.ts`). La sala usa la misma
 * cuenta sobre 5 niveles sorteados: no es comparable con la campaña, asi que no va al
 * ranking global.
 */
export const scoring: GameScoring = {
  direction: "higher",
  format: formatRun,
  roomRanked: false,
};
