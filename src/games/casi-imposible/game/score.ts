/**
 * Puntaje de Casi Imposible en un solo numero (`higher`): los niveles pasados mandan y
 * las muertes desempatan (menos es mejor). Solo cuentan las muertes de niveles PASADOS:
 * asi, seguir intentando el siguiente nunca baja el puntaje. Modulo hoja: lo importa
 * `meta.ts`.
 */
const BASE = 100_000;

export function encodeRun(levels: number, deaths: number): number {
  if (levels <= 0) return 0;
  return levels * BASE + (BASE - 1 - Math.min(BASE - 1, Math.max(0, Math.round(deaths))));
}

export function decodeRun(score: number): { levels: number; deaths: number } {
  const levels = Math.floor(score / BASE);
  return { levels, deaths: levels > 0 ? BASE - 1 - (Math.round(score) % BASE) : 0 };
}

export function formatRun(score: number): string {
  const { levels, deaths } = decodeRun(score);
  if (levels === 0) return "0 niveles";
  return `${levels} ${levels === 1 ? "nivel" : "niveles"} · ${deaths} ${deaths === 1 ? "muerte" : "muertes"}`;
}
