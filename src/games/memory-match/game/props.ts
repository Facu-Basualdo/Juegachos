import { frontSvg } from "./cardArt";

/** Pocillo de cafe visto de arriba. Decorado puro: no recibe toques. */
const CUP = `
<svg viewBox="0 0 300 300" aria-hidden="true">
  <circle cx="140" cy="150" r="128" fill="#eadfc9"/><circle cx="140" cy="150" r="128" fill="none" stroke="#fffaf0" stroke-width="3" opacity="0.7"/>
  <circle cx="140" cy="150" r="114" fill="none" stroke="#a62b2a" stroke-width="5"/><circle cx="140" cy="150" r="105" fill="none" stroke="#a62b2a" stroke-width="1.5"/>
  <circle cx="146" cy="158" r="76" fill="#8a7358" opacity="0.5"/>
  <path d="M196 116 238 84a16 16 0 0 1 22 22L214 146" fill="none" stroke="#c9b997" stroke-width="15" stroke-linecap="round"/><path d="M196 114 238 82a16 16 0 0 1 22 20" fill="none" stroke="#fff8ea" stroke-width="5" stroke-linecap="round"/>
  <circle cx="140" cy="150" r="72" fill="#f4ead6"/><circle cx="140" cy="150" r="63" fill="#3a2013"/><circle cx="141" cy="152" r="60" fill="#5b3419"/>
  <path d="M94 138a48 48 0 0 1 60-34" fill="none" stroke="#b98350" stroke-width="7" stroke-linecap="round"/><path d="M182 178a50 50 0 0 1-34 25" fill="none" stroke="#8d5a31" stroke-width="5" stroke-linecap="round"/><circle cx="168" cy="118" r="5" fill="#a87445"/><circle cx="180" cy="130" r="3" fill="#a87445"/>
  <g transform="rotate(38 140 150)"><rect x="20" y="226" width="170" height="8" rx="4" fill="#b9b4aa"/><rect x="20" y="226" width="170" height="3" rx="1.5" fill="#f5f2ea"/><ellipse cx="206" cy="230" rx="27" ry="14" fill="#a9a399"/><ellipse cx="204" cy="228" rx="21" ry="9" fill="#dcd8ce"/></g>
</svg>`;

export function buildProps(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "props";
  el.innerHTML = `<div class="props__cup">${CUP}</div>`;
  return el;
}

/** Cartas abiertas en abanico a los costados de la portada (pantalla de inicio). */
export function buildFan(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "fan";
  el.setAttribute("aria-hidden", "true");
  const figures: (number | null)[] = [null, 7, 0, 3, null, 1];
  el.innerHTML = figures
    .map((f, i) =>
      f === null
        ? `<div class="fan__card fan__card--${i} paper paper--back"></div>`
        : `<div class="fan__card fan__card--${i} paper">${frontSvg(f)}</div>`,
    )
    .join("");
  return el;
}
