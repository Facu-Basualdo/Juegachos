import { FIGURES } from "./figures";

const INK = "#2b1a14";

/** Estampa completa del frente: fondo, recuadro, figura y su nombre. */
export function frontSvg(figure: number): string {
  const f = FIGURES[figure % FIGURES.length];
  const n = (figure % FIGURES.length) + 1;
  return (
    `<svg class="card__art" viewBox="0 0 120 160" role="img" aria-label="${f.name}">` +
    `<rect x="8" y="8" width="104" height="144" rx="5" fill="${f.tint}"/>` +
    `<rect x="8" y="8" width="104" height="144" rx="5" fill="none" stroke="${INK}" stroke-width="1.7"/>` +
    `<path class="card__rule" d="M8 131H112" stroke="${INK}" stroke-width="1.3"/>` +
    `<g class="card__figure"><svg x="12" y="21" width="96" height="104" viewBox="-6 -6 112 112" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" overflow="visible">${f.art}</svg></g>` +
    `<g class="card__label" fill="${INK}"><text x="14" y="22" font-size="12">${n}</text><text x="60" y="145.5" font-size="11.5" text-anchor="middle" letter-spacing="0.6">${f.name.toUpperCase()}</text></g>` +
    `</svg>`
  );
}

/** Dorso del mazo: carmin y crema, simetrico a 180 grados. */
function backSvg(): string {
  const cream = "#f3e2bf";
  const petals = (n: number, d: string, fill: string, extra = ""): string =>
    Array.from({ length: n }, (_, i) => `<path transform="rotate(${(360 / n) * i})" d="${d}" fill="${fill}" ${extra}/>`).join("");

  let lattice = "";
  for (let k = -160; k <= 280; k += 14) lattice += `M${k} 0 ${k + 160} 160M${k} 0 ${k - 160} 160`;
  let knots = "";
  for (let y = 7; y < 160; y += 7) {
    for (let x = (y / 7) % 2 ? -3 : 4; x < 124; x += 14) knots += `<circle cx="${x}" cy="${y}" r="1.1"/>`;
  }
  const corner =
    `<path d="M0 0H33A33 33 0 0 1 0 33Z" fill="#8e1f22" stroke="${cream}" stroke-width="1.6"/>` +
    `<path d="M0 0 31 7M0 0 27 17M0 0 17 27M0 0 7 31M22 0A22 22 0 0 1 0 22M12 0A12 12 0 0 1 0 12" fill="none" stroke="${cream}" stroke-width="1.2"/>`;
  const corners = [
    "translate(12 12)",
    "translate(108 12) scale(-1 1)",
    "translate(12 148) scale(1 -1)",
    "translate(108 148) scale(-1 -1)",
  ]
    .map((t) => `<g transform="${t}">${corner}</g>`)
    .join("");

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 160"><defs><clipPath id="c"><rect x="12" y="12" width="96" height="136" rx="3"/></clipPath></defs>` +
    `<rect width="120" height="160" fill="#f6ead0"/><rect x="7" y="7" width="106" height="146" rx="6" fill="#a62b2a"/>` +
    `<g clip-path="url(#c)"><rect x="12" y="12" width="96" height="136" fill="#9a2526"/><path d="${lattice}" stroke="${cream}" stroke-width="0.9" opacity="0.62" fill="none"/><g fill="${cream}" opacity="0.8">${knots}</g>${corners}</g>` +
    `<rect x="12" y="12" width="96" height="136" rx="3" fill="none" stroke="${cream}" stroke-width="1.6"/>` +
    `<g transform="translate(60 80)" stroke-linejoin="round">` +
    `<path d="M0-52C7-40 20-36 30-27 40-17 41-9 41 0 41 9 40 17 30 27 20 36 7 40 0 52-7 40-20 36-30 27-40 17-41 9-41 0-41-9-40-17-30-27-20-36-7-40 0-52Z" fill="#8e1f22" stroke="${cream}" stroke-width="2.2"/>` +
    petals(16, "M0-33C4-29 4-24 0-20-4-24-4-29 0-33Z", cream) +
    `<circle r="21" fill="#a62b2a" stroke="${cream}" stroke-width="1.5"/>` +
    petals(8, "M0-19C7-14 6-7 0-2-6-7-7-14 0-19Z", cream, 'stroke="#8e1f22" stroke-width="1"') +
    `<circle r="5" fill="#d99a2e" stroke="#8e1f22" stroke-width="1.4"/>` +
    `<path d="M0-48C3-44 3-41 0-38-3-41-3-44 0-48ZM0 48C3 44 3 41 0 38-3 41-3 44 0 48Z" fill="${cream}"/></g></svg>`
  );
}

/** El dorso es el mismo en todas: va una sola vez, como imagen de fondo. */
export function backImageUrl(): string {
  return `url("data:image/svg+xml,${encodeURIComponent(backSvg())}")`;
}

/**
 * Que figuras salen esta vez: una permutacion de las 18 derivada de la mezcla. En
 * las salas la mezcla es la misma para todos, asi que todos ven las mismas figuras.
 */
export function figureOrder(cards: readonly number[]): number[] {
  let seed = 2166136261;
  for (const c of cards) seed = Math.imul(seed ^ (c + 1), 16777619) >>> 0;
  const order = FIGURES.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((seed / 4294967296) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
