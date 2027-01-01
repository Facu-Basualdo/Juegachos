/** Una tira del abanico: colores de afuera hacia el remache, con su rotulo. */
export interface FanStrip {
  colors: string[];
  label: string;
  code: string;
}

const NS = "http://www.w3.org/2000/svg";

// Medidas de una tira, en unidades del viewBox. El remache es el origen (0, 0).
const HALF_W = 48;
const LENGTH = 470;
const SWATCH_TOP = 424;
const SWATCH_BOTTOM = 96;
const SWATCH_GAP = 5;
const MARGIN = 7;
/** Angulo maximo entre tiras vecinas, en grados. */
const MAX_STEP = 15;
/** Cuanto sobresale la tira de arriba cuando se la destaca. */
const LIFT = 34;

function el(name: string, attrs: Record<string, string | number>): SVGElement {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function buildStrip(strip: FanStrip): SVGElement {
  const g = el("g", { class: "fan__strip" });
  g.append(
    el("rect", { class: "fan__shadow", x: -HALF_W + 2, y: -LENGTH + 3, width: HALF_W * 2, height: LENGTH + 34, rx: 5 }),
    el("rect", { class: "fan__card", x: -HALF_W, y: -LENGTH, width: HALF_W * 2, height: LENGTH + 34, rx: 5 }),
  );

  const n = strip.colors.length;
  const h = (SWATCH_TOP - SWATCH_BOTTOM - SWATCH_GAP * (n - 1)) / n;
  strip.colors.forEach((color, i) => {
    g.append(
      el("rect", { x: -HALF_W + MARGIN, y: -SWATCH_TOP + i * (h + SWATCH_GAP), width: (HALF_W - MARGIN) * 2, height: h, fill: color }),
    );
  });

  const label = el("text", { class: "fan__label", x: -HALF_W + MARGIN, y: -LENGTH + 20 });
  label.textContent = strip.label;
  const code = el("text", { class: "fan__code", x: -HALF_W + MARGIN, y: -LENGTH + 34 });
  code.textContent = strip.code;
  g.append(label, code);
  return g;
}

/**
 * Abanico de muestras: tiras de papel unidas por un remache, la ultima arriba de
 * todo. Se abre con CSS (`--a` es el angulo final de cada tira). `spread` es la
 * apertura total en grados y `liftLast` asoma la ultima tira por encima del resto.
 */
export function buildFanDeck(strips: FanStrip[], spread: number, liftLast = false): SVGSVGElement {
  const halfWidth = Math.ceil((LENGTH + LIFT) * Math.sin((spread / 2) * (Math.PI / 180)) + HALF_W);
  const height = LENGTH + LIFT + 46;
  const svg = el("svg", {
    class: "fan",
    viewBox: `${-halfWidth} ${-LENGTH - LIFT} ${halfWidth * 2} ${height}`,
    "aria-hidden": "true",
  }) as SVGSVGElement;
  const n = strips.length;
  const step = n > 1 ? Math.min(MAX_STEP, spread / (n - 1)) : 0;
  strips.forEach((strip, i) => {
    const g = buildStrip(strip);
    g.style.setProperty("--a", `${(i - (n - 1) / 2) * step}deg`);
    g.style.setProperty("--lift", liftLast && n > 1 && i === n - 1 ? `${-LIFT}px` : "0px");
    svg.append(g);
  });
  svg.append(
    el("circle", { class: "fan__rivet", r: 15 }),
    el("circle", { class: "fan__rivet-hole", r: 6 }),
  );
  return svg;
}

/** El muestrario completo de la pantalla de inicio: una tira cada tanto de matiz. */
export function catalogueStrips(name: (hue: number) => string): FanStrip[] {
  const strips: FanStrip[] = [];
  for (let hue = 0; hue < 360; hue += 30) {
    strips.push({
      colors: [86, 74, 62, 52, 40, 28].map((l) => `hsl(${hue}, 72%, ${l}%)`),
      label: name(hue),
      code: String(hue / 30 + 1).padStart(2, "0"),
    });
  }
  return strips;
}
