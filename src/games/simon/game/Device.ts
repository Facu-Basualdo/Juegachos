import { PAD_COUNT, PRESS_MS } from "./constants";
import { CENTER, PAD_RISE, padPoint, wedgePath } from "./geometry";
import { LedDisplay } from "./led";
import { logoSvg } from "./logo";

interface PadPaint {
  name: string;
  /** Plastico apagado: lado de la lampara, lado de sombra y canto. */
  off: [string, string, string];
  /** Encendido: centro quemado, color pleno y borde. */
  lit: [string, string, string];
  /** Luz que se derrama (r, g, b). */
  spill: string;
  /** Marca moldeada en relieve, centrada en 0,0. */
  mark: string;
}

const PADS: readonly PadPaint[] = [
  {
    name: "verde",
    off: ["#155c37", "#07301b", "#041a0f"],
    lit: ["#fbfff4", "#6dffa0", "#14d160"],
    spill: "58, 255, 132",
    mark: '<circle r="19"/>',
  },
  {
    name: "rojo",
    off: ["#7d1c21", "#3f090d", "#260508"],
    lit: ["#fff8f0", "#ff8a70", "#f5262b"],
    spill: "255, 76, 58",
    mark: '<path d="M0-22 22 17H-22Z"/>',
  },
  {
    name: "azul",
    off: ["#1a4183", "#081f4b", "#05122d"],
    lit: ["#f6fbff", "#7cc0ff", "#1c74ff"],
    spill: "74, 150, 255",
    mark: '<rect x="-18" y="-18" width="36" height="36" rx="3"/>',
  },
  {
    name: "amarillo",
    off: ["#7f5d0e", "#452f04", "#2a1d02"],
    lit: ["#fffef4", "#fff07a", "#ffbe0a"],
    spill: "255, 208, 64",
    mark: '<path d="M-8-22H8V-8H22V8H8V22H-8V8H-22V-8H-8Z"/>',
  },
];

/**
 * Grano del plastico: un mosaico de ruido dibujado una sola vez. No es un
 * feTurbulence porque ese filtro se volveria a calcular con cada destello.
 */
function grainUrl(): string {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random();
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v > 0.5 ? 255 : 0;
    img.data[i + 3] = Math.abs(v - 0.5) * 34;
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

const SCREWS = [0, 90, 180, 270];

function defs(): string {
  const perPad = PADS.map((p, i) => {
    const bulb = padPoint(i, 318);
    const stops = (c: [string, string, string], at: number[]): string =>
      c.map((color, k) => `<stop offset="${at[k]}" stop-color="${color}"/>`).join("");
    return `
      <linearGradient id="off${i}" gradientUnits="userSpaceOnUse" x1="${bulb.x - 130}" y1="${bulb.y - 150}" x2="${bulb.x + 130}" y2="${bulb.y + 150}">
        <stop offset="0" stop-color="${p.off[0]}"/><stop offset="1" stop-color="${p.off[1]}"/>
      </linearGradient>
      <radialGradient id="lit${i}" gradientUnits="userSpaceOnUse" cx="${bulb.x}" cy="${bulb.y}" r="215">${stops(p.lit, [0.16, 0.56, 1])}</radialGradient>
      <radialGradient id="spill${i}" gradientUnits="userSpaceOnUse" cx="${bulb.x}" cy="${bulb.y}" r="390">
        <stop offset="0.3" stop-color="rgb(${p.spill})" stop-opacity="0.95"/><stop offset="0.62" stop-color="rgb(${p.spill})" stop-opacity="0.3"/><stop offset="1" stop-color="rgb(${p.spill})" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="ridge${i}" gradientUnits="userSpaceOnUse" cx="${CENTER}" cy="${CENTER}" r="15" spreadMethod="repeat">
        <stop offset="0" stop-color="#fff" stop-opacity="0.1"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="0.55" stop-color="#000" stop-opacity="0.16"/><stop offset="1" stop-color="#000" stop-opacity="0"/>
      </radialGradient>`;
  }).join("");
  return `<defs>${perPad}
    <radialGradient id="casing" cx="0.34" cy="0.26" r="0.85"><stop offset="0" stop-color="#4d4955"/><stop offset="0.45" stop-color="#2e2b34"/><stop offset="1" stop-color="#19171d"/></radialGradient>
    <linearGradient id="rim" x1="0.15" y1="0.05" x2="0.85" y2="0.95"><stop offset="0" stop-color="#8d8798"/><stop offset="0.3" stop-color="#45414c"/><stop offset="1" stop-color="#0d0c10"/></linearGradient>
    <linearGradient id="edge" x1="0.1" y1="0" x2="0.75" y2="0.9"><stop offset="0" stop-color="#fff" stop-opacity="0.72"/><stop offset="0.4" stop-color="#fff" stop-opacity="0.12"/><stop offset="1" stop-color="#fff" stop-opacity="0.04"/></linearGradient>
    <linearGradient id="gloss" x1="0.1" y1="0" x2="0.6" y2="0.7"><stop offset="0" stop-color="#fff" stop-opacity="0.24"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="window" x1="0" y1="0" x2="0.5" y2="1"><stop offset="0" stop-color="#3b1114"/><stop offset="1" stop-color="#150506"/></linearGradient>
    <radialGradient id="screw" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#d8d3de"/><stop offset="1" stop-color="#5d5866"/></radialGradient>
    <pattern id="grain" width="128" height="128" patternUnits="userSpaceOnUse"><image href="${grainUrl()}" width="128" height="128"/></pattern>
    <clipPath id="face"><circle cx="500" cy="500" r="474"/></clipPath>
  </defs>`;
}

function speaker(): string {
  let holes = "";
  const rows = [
    [556, 5],
    [576, 6],
    [596, 5],
    [616, 4],
  ];
  for (const [y, n] of rows) {
    for (let k = 0; k < n; k++) holes += `<circle cx="${500 + (k - (n - 1) / 2) * 21}" cy="${y}" r="5.6"/>`;
  }
  return `<g fill="#fff" fill-opacity="0.13" transform="translate(1 1.8)">${holes}</g><g fill="#08070a">${holes}</g>`;
}

function padMarkup(i: number): string {
  const p = PADS[i];
  const cap = wedgePath(i);
  const mark = padPoint(i, 318);
  return `
    <path d="${wedgePath(i, 9)}" fill="#0a090c"/>
    <path d="${wedgePath(i, 9)}" fill="none" stroke="#fff" stroke-opacity="0.09" stroke-width="2" transform="translate(1.5 2)"/>
    <path d="${cap}" fill="${p.off[2]}" transform="translate(0 ${PAD_RISE})"/>
    <g class="pad__cap">
      <path d="${cap}" fill="url(#off${i})"/>
      <path d="${cap}" fill="url(#ridge${i})"/>
      <g class="pad__lit" data-glow="${i}">
        <path d="${cap}" fill="url(#lit${i})"/>
        <path d="${cap}" fill="url(#ridge${i})" opacity="0.55"/>
      </g>
      <g transform="translate(${mark.x} ${mark.y})" stroke-linejoin="round">
        <g fill="#000" fill-opacity="0.26" transform="translate(-1.5 -2)">${p.mark}</g>
        <g class="pad__mark">${p.mark}</g>
      </g>
      <path d="${cap}" fill="url(#gloss)"/>
      <path d="${wedgePath(i, -4)}" fill="none" stroke="url(#edge)" stroke-width="5"/>
      <g class="pad__cross" transform="translate(${mark.x} ${mark.y})"><path d="M-46-46 46 46M46-46-46 46"/><path d="M-46-46 46 46M46-46-46 46"/></g>
    </g>`;
}

/**
 * El juguete: un SVG estatico donde lo unico que cambia en la partida son clases
 * (opacidad y transform), asi prender un pulsador no vuelve a dibujar nada caro.
 */
export class Device {
  readonly root: HTMLDivElement;
  private readonly pads: SVGGElement[] = [];
  private readonly hits: SVGGElement[] = [];
  /** Todo lo que se prende con cada pulsador: gajo, carcasa y mesa. */
  private readonly glows: Element[][] = [];
  private readonly litTimers: number[] = new Array<number>(PAD_COUNT).fill(0);
  private readonly pressTimers: number[] = new Array<number>(PAD_COUNT).fill(0);
  private readonly roundLed = new LedDisplay(2);
  private readonly bestLed = new LedDisplay(2);

  constructor() {
    this.root = document.createElement("div");
    this.root.className = "device is-locked";

    const spills = PADS.map(
      (p, i) => `<i class="table-glow table-glow--${i}" data-glow="${i}" style="--spill: ${p.spill}"></i>`,
    ).join("");
    const caseSpills = PADS.map(
      (_, i) => `<circle class="case-glow" data-glow="${i}" cx="500" cy="500" r="474" fill="url(#spill${i})"/>`,
    ).join("");
    const screws = SCREWS.map((a) => {
      const rad = (a * Math.PI) / 180;
      const x = 500 + Math.cos(rad) * 449;
      const y = 500 + Math.sin(rad) * 449;
      return `<g transform="translate(${x} ${y})"><circle r="15" fill="#0b0a0d"/><circle r="12" fill="url(#screw)"/><path d="M-7 0H7M0-7V7" stroke="#26222b" stroke-width="3.5" transform="rotate(${a * 0.7 + 20})"/></g>`;
    }).join("");
    const padGroups = PADS.map((_, i) => `<g class="pad pad--${i}">${padMarkup(i)}</g>`).join("");
    const hits = PADS.map(
      (p, i) =>
        `<g class="pad-hit" data-pad="${i}" role="button" aria-label="Pulsador ${p.name}"><path d="${wedgePath(i)}"/><path d="${wedgePath(i)}" transform="translate(0 ${PAD_RISE})"/></g>`,
    ).join("");

    this.root.innerHTML = `
      <div class="device__shadow"></div>${spills}
      <svg class="device__svg" viewBox="0 0 1000 1000">
        ${defs()}
        <circle cx="500" cy="500" r="496" fill="url(#rim)"/>
        <circle cx="500" cy="500" r="480" fill="#121015"/>
        <circle cx="500" cy="500" r="474" fill="url(#casing)"/>
        <g clip-path="url(#face)">${caseSpills}<rect width="1000" height="1000" fill="url(#grain)"/></g>
        ${screws}${padGroups}
        <circle cx="503" cy="508" r="178" fill="#000" fill-opacity="0.55"/>
        <circle cx="500" cy="500" r="176" fill="url(#rim)"/>
        <circle class="hub-ring" cx="500" cy="500" r="169"/>
        <circle cx="500" cy="500" r="160" fill="#121015"/>
        <circle cx="500" cy="500" r="157" fill="url(#casing)"/>
        <g class="hub-logo" transform="translate(437 364) scale(0.275)"></g>
        <rect x="380" y="412" width="240" height="94" rx="12" fill="#08070a"/>
        <rect x="385" y="417" width="230" height="84" rx="8" fill="url(#window)"/>
        <g class="led-slot" data-led="round" transform="translate(402 428) scale(0.870)"></g>
        <g class="led-slot" data-led="best" transform="translate(518 428) scale(0.870)"></g>
        <path d="M385 425a8 8 0 0 1 8-8H607a8 8 0 0 1 8 8V442L385 470Z" fill="#fff" fill-opacity="0.07"/>
        <g class="hub-print"><text x="440" y="529">RONDA</text><text x="558" y="529">MEJOR</text></g>
        ${speaker()}
        <g class="pad-hits">${hits}</g>
      </svg>`;

    const q = <T extends Element>(sel: string): T => this.root.querySelector<T>(sel)!;
    q(".hub-logo").innerHTML = logoSvg("hub-logo__svg");
    q('[data-led="round"]').append(this.roundLed.root);
    q('[data-led="best"]').append(this.bestLed.root);
    for (let i = 0; i < PAD_COUNT; i++) {
      this.pads.push(q(`.pad--${i}`));
      this.hits.push(q(`[data-pad="${i}"]`));
      this.glows.push([...this.root.querySelectorAll(`[data-glow="${i}"]`)]);
    }
  }

  /** El pulsador se hunde en el mismo toque y despues avisa cual fue. */
  bindPads(onPress: (index: number) => void): void {
    this.hits.forEach((hit, i) => {
      hit.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.press(i);
        onPress(i);
      });
    });
  }

  private press(i: number): void {
    window.clearTimeout(this.pressTimers[i]);
    this.pads[i].classList.add("is-pressed");
    this.pressTimers[i] = window.setTimeout(() => this.pads[i].classList.remove("is-pressed"), PRESS_MS);
  }

  private setGlow(i: number, on: boolean): void {
    for (const el of this.glows[i]) el.classList.toggle("is-lit", on);
  }

  flash(i: number, durationMs: number): void {
    window.clearTimeout(this.litTimers[i]);
    this.setGlow(i, true);
    this.litTimers[i] = window.setTimeout(() => this.setGlow(i, false), durationMs);
  }

  setInputEnabled(enabled: boolean): void {
    this.root.classList.toggle("is-locked", !enabled);
  }

  revealMistake(correct: number, pressed: number): void {
    window.clearTimeout(this.litTimers[correct]);
    for (const el of this.glows[correct]) el.classList.add("is-lit", "is-correct");
    if (pressed === correct) return;
    window.clearTimeout(this.litTimers[pressed]);
    window.clearTimeout(this.pressTimers[pressed]);
    this.setGlow(pressed, false);
    this.pads[pressed].classList.add("is-pressed", "is-wrong");
    this.root.classList.add("is-shaking");
  }

  clear(): void {
    for (let i = 0; i < PAD_COUNT; i++) {
      window.clearTimeout(this.litTimers[i]);
      window.clearTimeout(this.pressTimers[i]);
      for (const el of this.glows[i]) el.classList.remove("is-lit", "is-correct");
      this.pads[i].classList.remove("is-pressed", "is-wrong");
    }
    this.root.classList.remove("is-shaking");
    this.root.classList.add("is-locked");
  }

  setRound(score: number): void {
    this.roundLed.set(String(score));
  }

  setBest(best: number | null): void {
    this.bestLed.set(best === null ? "--" : String(best));
  }
}
