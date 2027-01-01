/** Cosas que quedaron sobre la mesa. Decorado puro: no reciben toques. */

const TEETH = [0, 60, 120, 180, 240, 300]
  .map((a) => `<rect x="-2" y="-13" width="4" height="6" transform="rotate(${a})" fill="#e9dfc8"/>`)
  .join("");

const REEL = `<circle r="17" fill="#1a171d"/><circle r="14" fill="#cfc4ab"/><circle r="9.5" fill="#1a171d"/>${TEETH}`;

const CASSETTE = `
<svg viewBox="0 0 320 206" aria-hidden="true">
  <rect x="3" y="3" width="314" height="200" rx="12" fill="#1d1a21"/>
  <rect x="3" y="3" width="314" height="200" rx="12" fill="none" stroke="#5b5565" stroke-width="2" opacity="0.7"/>
  <path d="M70 203 84 160H236L250 203Z" fill="#26222b" stroke="#0f0d12" stroke-width="2"/>
  <rect x="22" y="18" width="276" height="134" rx="7" fill="#e6d9ba"/>
  <rect x="22" y="58" width="276" height="9" fill="#c4512f"/>
  <rect x="22" y="71" width="276" height="9" fill="#cf8a2b"/>
  <rect x="22" y="84" width="276" height="9" fill="#4f7d78"/>
  <path d="M38 31H282M38 47H282" stroke="#b9a980" stroke-width="1.5"/>
  <path d="M44 42c6-14 10-14 9-3s8 2 11-4 6 9 12 3 5-11 11-5 5 7 12 2 8-9 14-2 9 3 16-1" fill="none" stroke="#35456d" stroke-width="2.6" stroke-linecap="round"/>
  <rect x="76" y="100" width="168" height="42" rx="21" fill="#2b2730"/>
  <rect x="122" y="106" width="76" height="30" rx="4" fill="#4b3a30"/>
  <g transform="translate(99 121)">${REEL}</g>
  <g transform="translate(221 121) rotate(22)">${REEL}</g>
  <g fill="#0f0d12"><circle cx="14" cy="14" r="4"/><circle cx="306" cy="14" r="4"/><circle cx="14" cy="192" r="4"/><circle cx="306" cy="192" r="4"/><circle cx="116" cy="184" r="6"/><circle cx="204" cy="184" r="6"/></g>
  <path d="M8 60V14a8 8 0 0 1 8-8H200" fill="none" stroke="#fff" stroke-opacity="0.16" stroke-width="3"/>
</svg>`;

const PENCIL = `
<svg viewBox="0 0 420 30" aria-hidden="true">
  <rect x="0" y="4" width="26" height="22" rx="5" fill="#b8655c"/>
  <rect x="24" y="3" width="24" height="24" fill="#9d9788"/><path d="M30 3v24M36 3v24M42 3v24" stroke="#6b665b" stroke-width="2"/>
  <rect x="48" y="3" width="300" height="8" fill="#e2a73c"/><rect x="48" y="11" width="300" height="9" fill="#c9862a"/><rect x="48" y="20" width="300" height="7" fill="#95601b"/>
  <path d="M348 3 398 13v4L348 27c5-4 5-8 0-8 5-2 5-6 0-8 5-2 5-6 0-8Z" fill="#dcb985"/>
  <path d="M390 11.5 412 15 390 18.500Z" fill="#26222b"/>
</svg>`;

export function buildProps(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "props";
  el.innerHTML = `<div class="props__cassette">${CASSETTE}</div><div class="props__pencil">${PENCIL}</div>`;
  return el;
}
