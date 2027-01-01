/** Ficha esmaltada de cada jugador: color + iniciales (o una estrella, la propia). */

export interface PlayerColor {
  base: string;
  /** Tinta de las iniciales sobre ese esmalte. */
  ink: string;
}

export const PLAYER_COLORS: readonly PlayerColor[] = [
  { base: "#c9342b", ink: "#fff" },
  { base: "#2563b4", ink: "#fff" },
  { base: "#eab02a", ink: "#2b1a14" },
  { base: "#7a3a9c", ink: "#fff" },
  { base: "#1d8f99", ink: "#fff" },
  { base: "#e8742a", ink: "#2b1a14" },
  { base: "#e57fa8", ink: "#2b1a14" },
  { base: "#3a3f46", ink: "#fff" },
];

export function playerColor(idx: number): PlayerColor {
  return PLAYER_COLORS[idx % PLAYER_COLORS.length];
}

const STAR =
  '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path fill="currentColor" d="M0-10.5 3-3.8 10.2-3.1 4.8 1.8 6.3 9 0 5.3-6.3 9-4.8 1.8-10.2-3.1-3-3.800Z"/></svg>';

/** Arma (o reescribe) la ficha de un jugador dentro de `el`. */
export function paintToken(el: HTMLElement, name: string, idx: number, isMe: boolean): void {
  const color = playerColor(idx);
  el.style.setProperty("--enamel", color.base);
  el.style.setProperty("--enamel-ink", color.ink);
  if (isMe) el.innerHTML = STAR;
  else el.textContent = Array.from(name.trim()).slice(0, 2).join("").toUpperCase();
}
