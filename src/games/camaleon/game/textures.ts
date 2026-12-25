import * as THREE from "three";
import { MATERIALS } from "./materials";

/**
 * Los estampados de la casa, el almacen y el club, dibujados por codigo (DESIGN.md:
 * motivos de 10 a 40 cm, hasta cuatro colores planos, borde neto y grano por debajo del
 * 6%). Se generan solo los que usa el mapa cargado.
 *
 * Los `sheet` son hojas de 4 x 4 dibujos distintos (productos, cuadros, carteles): cada
 * cara usa su celda (ver `textures-cells.ts`).
 */

type Ctx = CanvasRenderingContext2D;
type Painter = (c: Ctx, s: number) => void;

// ---------- Ayudas ----------

function bg(c: Ctx, s: number, color: string): void {
  c.fillStyle = color;
  c.fillRect(0, 0, s, s);
}

/** Repite un motivo en los bordes para que la textura empalme. */
function wrap(s: number, x: number, y: number, r: number, draw: (x: number, y: number) => void): void {
  for (const dx of [-s, 0, s]) {
    for (const dy of [-s, 0, s]) {
      if (x + dx + r < 0 || x + dx - r > s || y + dy + r < 0 || y + dy - r > s) continue;
      draw(x + dx, y + dy);
    }
  }
}

function disc(c: Ctx, x: number, y: number, r: number, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function leaf(c: Ctx, x: number, y: number, len: number, wide: number, angle: number, color: string): void {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(len * 0.45, -wide, len, 0);
  c.quadraticCurveTo(len * 0.45, wide, 0, 0);
  c.fill();
  c.restore();
}

function flower(c: Ctx, x: number, y: number, r: number, petals: number, color: string, core: string, turn = 0): void {
  for (let i = 0; i < petals; i++) {
    const a = turn + (i / petals) * Math.PI * 2;
    disc(c, x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.46, color);
  }
  disc(c, x, y, r * 0.5, color);
  disc(c, x, y, r * 0.3, core);
}

function poly(c: Ctx, pts: number[][], color: string): void {
  c.fillStyle = color;
  c.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
  c.closePath();
  c.fill();
}

let rngState = 7;
function rng(): number {
  rngState = (rngState * 48271) % 2147483647;
  return rngState / 2147483647;
}

/** Grano parejo de +-`amt` (fraccion): rompe lo digital sin cambiar el color que se levanta. */
function grain(c: Ctx, s: number, amt: number): void {
  const img = c.getImageData(0, 0, s, s);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const k = 1 + (rng() - 0.5) * 2 * amt;
    d[i] *= k;
    d[i + 1] *= k;
    d[i + 2] *= k;
  }
  c.putImageData(img, 0, 0);
}

/** Vetas de madera a lo largo de x. */
function veins(c: Ctx, x: number, y: number, w: number, h: number, color: string, n: number): void {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.strokeStyle = color;
  for (let i = 0; i < n; i++) {
    const yy = y + ((i + 0.3 + rng() * 0.5) / n) * h;
    const a = (rng() - 0.5) * h * 0.12;
    c.lineWidth = 1 + rng() * 1.6;
    c.beginPath();
    c.moveTo(x - 4, yy);
    c.bezierCurveTo(x + w * 0.3, yy + a, x + w * 0.6, yy - a, x + w + 4, yy);
    c.stroke();
  }
  c.restore();
}

function text(c: Ctx, str: string, x: number, y: number, size: number, color: string, font = "Lilita One", max = 9999): void {
  c.fillStyle = color;
  c.font = `${size}px "${font}", "Arial Black", sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(str, x, y, max);
}

function sheet(cells: Painter[]): Painter {
  return (c, s) => {
    const k = s / 4;
    cells.forEach((draw, i) => {
      c.save();
      c.translate((i % 4) * k, Math.floor(i / 4) * k);
      c.beginPath();
      c.rect(0, 0, k, k);
      c.clip();
      draw(c, k);
      c.restore();
    });
  };
}

// ---------- Hojas ----------

/** Etiqueta de producto: fondo, franja, dibujo y nombre (marcas inventadas). */
function label(back: string, band: string, ink: string, name: string, sub: string, icon: Painter): Painter {
  return (c, s) => {
    bg(c, s, back);
    icon(c, s);
    c.fillStyle = band;
    c.fillRect(0, s * 0.58, s, s * 0.27);
    text(c, name, s / 2, s * 0.715, s * 0.2, ink, "Lilita One", s * 0.92);
    text(c, sub, s / 2, s * 0.925, s * 0.1, band, "Lilita One", s * 0.9);
  };
}

const sun: (color: string, core: string) => Painter = (color, core) => (c, s) => {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    poly(c, [
      [s / 2 + Math.cos(a - 0.14) * s * 0.13, s * 0.3 + Math.sin(a - 0.14) * s * 0.13],
      [s / 2 + Math.cos(a + 0.14) * s * 0.13, s * 0.3 + Math.sin(a + 0.14) * s * 0.13],
      [s / 2 + Math.cos(a) * s * 0.26, s * 0.3 + Math.sin(a) * s * 0.26],
    ], color);
  }
  disc(c, s / 2, s * 0.3, s * 0.14, core);
};

const PRODUCTS = sheet([
  label("#3f7a55", "#f8eed6", "#3f7a55", "LA TIA", "YERBA", (c, s) => {
    leaf(c, s * 0.5, s * 0.5, s * 0.42, s * 0.16, -Math.PI / 2 - 0.5, "#8fb36a");
    leaf(c, s * 0.5, s * 0.5, s * 0.42, s * 0.16, -Math.PI / 2 + 0.5, "#8fb36a");
  }),
  label("#c65a3c", "#f8eed6", "#c65a3c", "TITO", "FIDEOS", (c, s) => {
    c.strokeStyle = "#f3c766";
    c.lineWidth = s * 0.035;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(0, s * (0.12 + i * 0.12));
      c.bezierCurveTo(s * 0.3, s * (0 + i * 0.12), s * 0.7, s * (0.26 + i * 0.12), s, s * (0.12 + i * 0.12));
      c.stroke();
    }
  }),
  label("#dba236", "#7b2b34", "#f8eed6", "SIESTA", "GALLETITAS", (c, s) => {
    disc(c, s * 0.34, s * 0.3, s * 0.19, "#9a5f33");
    disc(c, s * 0.68, s * 0.32, s * 0.19, "#b8783f");
  }),
  label("#f8eed6", "#2f5f8f", "#f8eed6", "BLANCA", "HARINA", sun("#dba236", "#c65a3c")),
  label("#2f5f8f", "#f8eed6", "#2f5f8f", "PATO", "JABON", (c, s) => {
    disc(c, s * 0.44, s * 0.36, s * 0.17, "#f8eed6");
    disc(c, s * 0.62, s * 0.22, s * 0.1, "#f8eed6");
    poly(c, [[s * 0.7, s * 0.2], [s * 0.84, s * 0.24], [s * 0.7, s * 0.28]], "#dba236");
  }),
  label("#7b2b34", "#dba236", "#7b2b34", "NEGRO", "CAFE", (c, s) => {
    for (const [x, y] of [[0.3, 0.2], [0.62, 0.16], [0.46, 0.38], [0.78, 0.38], [0.16, 0.42]]) {
      c.save();
      c.translate(x * s, y * s);
      c.rotate(0.6);
      c.scale(1, 0.62);
      disc(c, 0, 0, s * 0.11, "#c98d52");
      c.restore();
    }
  }),
  label("#9ccad0", "#f8eed6", "#2f5f8f", "NUBE", "ARROZ", (c, s) => {
    disc(c, s * 0.34, s * 0.36, s * 0.13, "#ffffff");
    disc(c, s * 0.5, s * 0.28, s * 0.17, "#ffffff");
    disc(c, s * 0.67, s * 0.37, s * 0.12, "#ffffff");
  }),
  label("#f8eed6", "#c65a3c", "#f8eed6", "CHOLA", "TOMATE", (c, s) => {
    disc(c, s * 0.5, s * 0.34, s * 0.2, "#c65a3c");
    leaf(c, s * 0.5, s * 0.18, s * 0.17, s * 0.07, -0.4, "#3f7a55");
    leaf(c, s * 0.5, s * 0.18, s * 0.17, s * 0.07, Math.PI + 0.4, "#3f7a55");
  }),
  label("#7f8b48", "#f8eed6", "#4f5a26", "DON GIL", "ACEITE", (c, s) => {
    c.fillStyle = "#e9c455";
    c.beginPath();
    c.moveTo(s * 0.5, s * 0.08);
    c.quadraticCurveTo(s * 0.72, s * 0.36, s * 0.5, s * 0.5);
    c.quadraticCurveTo(s * 0.28, s * 0.36, s * 0.5, s * 0.08);
    c.fill();
  }),
  label("#dfa090", "#7b2b34", "#f8eed6", "ROSITA", "GELATINA", (c, s) => flower(c, s * 0.5, s * 0.3, s * 0.24, 6, "#f8eed6", "#dba236")),
  label("#23405f", "#dba236", "#23405f", "LUNA", "VELAS", (c, s) => {
    disc(c, s * 0.5, s * 0.3, s * 0.2, "#f3dc8d");
    disc(c, s * 0.59, s * 0.25, s * 0.17, "#23405f");
  }),
  label("#c65a3c", "#dba236", "#7b2b34", "FUEGO", "FOSFOROS", (c, s) => {
    poly(c, [[s * 0.5, s * 0.06], [s * 0.7, s * 0.38], [s * 0.6, s * 0.52], [s * 0.4, s * 0.52], [s * 0.3, s * 0.38]], "#dba236");
    poly(c, [[s * 0.5, s * 0.26], [s * 0.6, s * 0.44], [s * 0.5, s * 0.52], [s * 0.4, s * 0.44]], "#f8eed6");
  }),
  label("#f8eed6", "#3f7a55", "#f8eed6", "PAMPA", "DULCE", (c, s) => {
    c.fillStyle = "#b8783f";
    c.fillRect(s * 0.26, s * 0.14, s * 0.48, s * 0.36);
    c.fillStyle = "#8c5a34";
    c.fillRect(s * 0.26, s * 0.14, s * 0.48, s * 0.09);
  }),
  label("#dba236", "#f8eed6", "#c65a3c", "MAIZOL", "POLENTA", sun("#f8eed6", "#c65a3c")),
  label("#9ccad0", "#23405f", "#f8eed6", "MARINO", "ATUN", (c, s) => {
    c.save();
    c.translate(s * 0.46, s * 0.32);
    c.scale(1.7, 1);
    disc(c, 0, 0, s * 0.14, "#2f5f8f");
    c.restore();
    poly(c, [[s * 0.64, s * 0.32], [s * 0.82, s * 0.18], [s * 0.82, s * 0.46]], "#2f5f8f");
    disc(c, s * 0.32, s * 0.28, s * 0.025, "#ffffff");
  }),
  label("#7b2b34", "#f8eed6", "#7b2b34", "EL GAUCHO", "MATE COCIDO", (c, s) => {
    disc(c, s * 0.48, s * 0.34, s * 0.18, "#8c5a34");
    c.fillStyle = "#8c5a34";
    c.fillRect(s * 0.4, s * 0.12, s * 0.16, s * 0.12);
    c.strokeStyle = "#e6d6a8";
    c.lineWidth = s * 0.03;
    c.beginPath();
    c.moveTo(s * 0.5, s * 0.2);
    c.lineTo(s * 0.72, s * 0.02);
    c.stroke();
  }),
]);

function framed(border: string, inner: Painter): Painter {
  return (c, s) => {
    bg(c, s, border);
    const m = s * 0.1;
    c.save();
    c.translate(m, m);
    c.beginPath();
    c.rect(0, 0, s - 2 * m, s - 2 * m);
    c.clip();
    inner(c, s - 2 * m);
    c.restore();
  };
}

const PICTURES = sheet([
  // Pampa con ombu.
  framed("#8c5a34", (c, s) => {
    bg(c, s, "#9ccad0");
    disc(c, s * 0.78, s * 0.24, s * 0.1, "#f3dc8d");
    c.fillStyle = "#a9b565";
    c.fillRect(0, s * 0.62, s, s * 0.38);
    c.fillStyle = "#6b4429";
    c.fillRect(s * 0.3, s * 0.44, s * 0.07, s * 0.26);
    disc(c, s * 0.24, s * 0.4, s * 0.14, "#3f7a55");
    disc(c, s * 0.42, s * 0.38, s * 0.15, "#3f7a55");
    disc(c, s * 0.33, s * 0.27, s * 0.14, "#3f7a55");
  }),
  // Barquito.
  framed("#dba236", (c, s) => {
    bg(c, s, "#f0e0bd");
    c.fillStyle = "#2f5f8f";
    c.fillRect(0, s * 0.64, s, s * 0.36);
    poly(c, [[s * 0.2, s * 0.6], [s * 0.8, s * 0.6], [s * 0.68, s * 0.76], [s * 0.32, s * 0.76]], "#7b2b34");
    poly(c, [[s * 0.5, s * 0.1], [s * 0.5, s * 0.56], [s * 0.78, s * 0.56]], "#ffffff");
    poly(c, [[s * 0.46, s * 0.2], [s * 0.46, s * 0.56], [s * 0.24, s * 0.56]], "#c65a3c");
  }),
  // Florero.
  framed("#5d3a24", (c, s) => {
    bg(c, s, "#dfa090");
    c.fillStyle = "#7b2b34";
    c.fillRect(0, s * 0.8, s, s * 0.2);
    poly(c, [[s * 0.38, s * 0.52], [s * 0.62, s * 0.52], [s * 0.58, s * 0.86], [s * 0.42, s * 0.86]], "#2f5f8f");
    for (const [x, y, k] of [[0.34, 0.34, 0], [0.52, 0.24, 1], [0.68, 0.36, 2], [0.5, 0.42, 1]]) {
      flower(c, x * s, y * s, s * 0.13, 6, ["#f8eed6", "#dba236", "#c65a3c"][k], k === 1 ? "#7b2b34" : "#dba236");
    }
  }),
  // Perro.
  framed("#8c5a34", (c, s) => {
    bg(c, s, "#7f8b48");
    disc(c, s * 0.5, s * 0.52, s * 0.28, "#b8783f");
    leaf(c, s * 0.3, s * 0.32, s * 0.4, s * 0.12, Math.PI * 0.6, "#6b4429");
    leaf(c, s * 0.7, s * 0.32, s * 0.4, s * 0.12, Math.PI * 0.4, "#6b4429");
    disc(c, s * 0.4, s * 0.46, s * 0.04, "#2a1f1a");
    disc(c, s * 0.6, s * 0.46, s * 0.04, "#2a1f1a");
    disc(c, s * 0.5, s * 0.64, s * 0.12, "#f0e0bd");
    disc(c, s * 0.5, s * 0.58, s * 0.05, "#2a1f1a");
  }),
  // La abuela (silueta con rodete).
  framed("#dba236", (c, s) => {
    bg(c, s, "#9ccad0");
    disc(c, s * 0.5, s * 0.2, s * 0.12, "#e7e2d6");
    disc(c, s * 0.5, s * 0.4, s * 0.21, "#e7e2d6");
    disc(c, s * 0.5, s * 0.45, s * 0.16, "#dcab86");
    c.fillStyle = "#7b2b34";
    c.beginPath();
    c.ellipse(s * 0.5, s * 0.98, s * 0.38, s * 0.34, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#2a1f1a";
    c.lineWidth = s * 0.02;
    for (const x of [0.43, 0.57]) {
      c.beginPath();
      c.arc(s * x, s * 0.44, s * 0.05, 0, Math.PI * 2);
      c.stroke();
    }
  }),
  // Equipo del club.
  framed("#5d3a24", (c, s) => {
    bg(c, s, "#8fae5e");
    c.fillStyle = "#9ccad0";
    c.fillRect(0, 0, s, s * 0.34);
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 5; i++) {
        const x = s * (0.14 + i * 0.18);
        const y = s * (0.36 + r * 0.3);
        disc(c, x, y, s * 0.055, "#dcab86");
        c.fillStyle = "#7b2b34";
        c.fillRect(x - s * 0.07, y + s * 0.05, s * 0.14, s * 0.17);
        c.fillStyle = "#dba236";
        c.fillRect(x - s * 0.015, y + s * 0.05, s * 0.03, s * 0.17);
      }
    }
  }),
  // Naturaleza muerta.
  framed("#8c5a34", (c, s) => {
    bg(c, s, "#23405f");
    c.fillStyle = "#c98d52";
    c.fillRect(0, s * 0.68, s, s * 0.32);
    disc(c, s * 0.34, s * 0.58, s * 0.15, "#c65a3c");
    disc(c, s * 0.6, s * 0.6, s * 0.14, "#dba236");
    leaf(c, s * 0.34, s * 0.44, s * 0.2, s * 0.07, -0.7, "#7f8b48");
    c.fillStyle = "#3f7a55";
    c.fillRect(s * 0.74, s * 0.3, s * 0.12, s * 0.44);
    c.fillRect(s * 0.775, s * 0.14, s * 0.05, s * 0.2);
  }),
  // Caballo.
  framed("#7b2b34", (c, s) => {
    bg(c, s, "#f0e0bd");
    c.fillStyle = "#c65a3c";
    c.beginPath();
    c.ellipse(s * 0.48, s * 0.52, s * 0.24, s * 0.13, 0, 0, Math.PI * 2);
    c.fill();
    for (const x of [0.3, 0.38, 0.58, 0.66]) c.fillRect(s * x, s * 0.56, s * 0.05, s * 0.3);
    poly(c, [[s * 0.62, s * 0.5], [s * 0.72, s * 0.18], [s * 0.86, s * 0.28], [s * 0.88, s * 0.36], [s * 0.78, s * 0.36], [s * 0.74, s * 0.52]], "#c65a3c");
    c.fillStyle = "#7f8b48";
    c.fillRect(0, s * 0.86, s, s * 0.14);
  }),
  // Abstracto geometrico.
  framed("#2a1f1a", (c, s) => {
    bg(c, s, "#f0e0bd");
    c.fillStyle = "#c65a3c";
    c.fillRect(0, 0, s * 0.45, s * 0.6);
    c.fillStyle = "#2f5f8f";
    c.fillRect(s * 0.45, s * 0.6, s * 0.55, s * 0.4);
    disc(c, s * 0.68, s * 0.3, s * 0.2, "#dba236");
  }),
  // Girasoles.
  framed("#8c5a34", (c, s) => {
    bg(c, s, "#9ccad0");
    for (const [x, y] of [[0.28, 0.32], [0.7, 0.26], [0.5, 0.62]]) {
      c.fillStyle = "#3f7a55";
      c.fillRect(x * s - s * 0.02, y * s, s * 0.04, s);
      flower(c, x * s, y * s, s * 0.2, 9, "#dba236", "#6b4429");
    }
  }),
  // Retrato de carnaval.
  framed("#dba236", (c, s) => {
    bg(c, s, "#7b2b34");
    disc(c, s * 0.5, s * 0.5, s * 0.26, "#f8eed6");
    poly(c, [[s * 0.28, s * 0.36], [s * 0.72, s * 0.36], [s * 0.5, s * 0.02]], "#2f5f8f");
    disc(c, s * 0.5, s * 0.55, s * 0.06, "#c65a3c");
    disc(c, s * 0.4, s * 0.46, s * 0.035, "#2a1f1a");
    disc(c, s * 0.6, s * 0.46, s * 0.035, "#2a1f1a");
  }),
  // Montañas.
  framed("#5d3a24", (c, s) => {
    bg(c, s, "#f3dc8d");
    poly(c, [[0, s], [0, s * 0.5], [s * 0.3, s * 0.2], [s * 0.62, s * 0.6], [s * 0.62, s]], "#2f5f8f");
    poly(c, [[s * 0.3, s], [s * 0.72, s * 0.32], [s, s * 0.62], [s, s]], "#7b2b34");
    poly(c, [[s * 0.22, s * 0.28], [s * 0.3, s * 0.2], [s * 0.38, s * 0.3], [s * 0.3, s * 0.34]], "#ffffff");
  }),
  // Tele: barras de fin de transmision.
  (c, s) => {
    const bars = ["#e8e0cc", "#dba236", "#5fa9ad", "#3f7a55", "#b2577c", "#c65a3c", "#2f5f8f"];
    bars.forEach((color, i) => {
      c.fillStyle = color;
      c.fillRect((i * s) / 7, 0, s / 7 + 1, s * 0.74);
      c.fillStyle = bars[(i * 3 + 2) % 7];
      c.fillRect((i * s) / 7, s * 0.74, s / 7 + 1, s * 0.1);
    });
    c.fillStyle = "#23405f";
    c.fillRect(0, s * 0.84, s, s * 0.16);
  },
  // Reloj de pared.
  (c, s) => {
    bg(c, s, "#8c5a34");
    disc(c, s / 2, s / 2, s * 0.47, "#5d3a24");
    disc(c, s / 2, s / 2, s * 0.4, "#f8eed6");
    c.strokeStyle = "#2a1f1a";
    c.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.lineWidth = i % 3 === 0 ? s * 0.035 : s * 0.018;
      c.beginPath();
      c.moveTo(s / 2 + Math.cos(a) * s * 0.31, s / 2 + Math.sin(a) * s * 0.31);
      c.lineTo(s / 2 + Math.cos(a) * s * 0.36, s / 2 + Math.sin(a) * s * 0.36);
      c.stroke();
    }
    c.lineWidth = s * 0.045;
    c.beginPath();
    c.moveTo(s / 2 + s * 0.19, s / 2);
    c.lineTo(s / 2, s / 2);
    c.lineTo(s / 2, s / 2 - s * 0.29);
    c.stroke();
  },
  // Almanaque.
  (c, s) => {
    bg(c, s, "#f8eed6");
    c.fillStyle = "#c65a3c";
    c.fillRect(0, 0, s, s * 0.3);
    text(c, "ENERO", s / 2, s * 0.16, s * 0.19, "#f8eed6");
    for (let r = 0; r < 4; r++) {
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i === 5 ? "#c65a3c" : "#2a1f1a";
        c.fillRect(s * (0.1 + i * 0.14), s * (0.4 + r * 0.14), s * 0.08, s * 0.07);
      }
    }
  },
  // Pizarra con menu.
  (c, s) => {
    bg(c, s, "#5d3a24");
    c.fillStyle = "#2c3a33";
    c.fillRect(s * 0.06, s * 0.06, s * 0.88, s * 0.88);
    text(c, "HOY", s / 2, s * 0.2, s * 0.17, "#f3dc8d");
    text(c, "MILANESA", s / 2, s * 0.42, s * 0.14, "#f8eed6");
    text(c, "PURE", s / 2, s * 0.6, s * 0.14, "#f8eed6");
    text(c, "FLAN", s / 2, s * 0.78, s * 0.14, "#dfa090");
  },
]);

function sign(back: string, ink: string, lines: string[], size: number, edge = ink): Painter {
  return (c, s) => {
    bg(c, s, back);
    c.strokeStyle = edge;
    c.lineWidth = s * 0.035;
    c.strokeRect(s * 0.05, s * 0.05, s * 0.9, s * 0.9);
    lines.forEach((l, i) => text(c, l, s / 2, s * (0.5 + (i - (lines.length - 1) / 2) * size * 1.12), s * size, ink, "Lilita One", s * 0.82));
  };
}

const SIGNS = sheet([
  sign("#f3dc8d", "#7b2b34", ["HOY", "NO SE FIA", "MAÑANA SI"], 0.2),
  sign("#c65a3c", "#f8eed6", ["OFERTA"], 0.26),
  sign("#f8eed6", "#2f5f8f", ["PAN", "FRESCO"], 0.24),
  sign("#3f7a55", "#f8eed6", ["VERDURA", "DEL DIA"], 0.2),
  sign("#2f5f8f", "#f8eed6", ["BUFFET"], 0.25),
  sign("#7b2b34", "#dba236", ["CLUB", "LA SIESTA"], 0.21),
  sign("#f8eed6", "#7b2b34", ["TRUCO", "VIERNES 21"], 0.17),
  sign("#23405f", "#f8eed6", ["VESTUARIO"], 0.18),
  // Tablero de tantos.
  (c, s) => {
    bg(c, s, "#23405f");
    text(c, "LOCAL", s * 0.27, s * 0.2, s * 0.13, "#f8eed6");
    text(c, "VISITA", s * 0.73, s * 0.2, s * 0.13, "#f8eed6");
    for (const x of [0.27, 0.73]) {
      c.fillStyle = "#2a1f1a";
      c.fillRect(s * (x - 0.16), s * 0.34, s * 0.32, s * 0.46);
      text(c, x < 0.5 ? "2" : "1", s * x, s * 0.58, s * 0.4, "#f3dc8d");
    }
  },
  sign("#dba236", "#2a1f1a", ["CAFE", "LA PAZ"], 0.23),
  sign("#f8eed6", "#3f7a55", ["QUINIELA"], 0.2),
  // Heladera de bebidas (frente).
  (c, s) => {
    bg(c, s, "#c65a3c");
    text(c, "SODA", s / 2, s * 0.3, s * 0.27, "#f8eed6");
    text(c, "LA BURBUJA", s / 2, s * 0.56, s * 0.14, "#f3dc8d");
    for (const [x, y, r] of [[0.2, 0.78, 0.06], [0.42, 0.84, 0.045], [0.62, 0.76, 0.07], [0.82, 0.84, 0.05]]) disc(c, s * x, s * y, s * r, "#f8eed6");
  },
  // Cartel de helado.
  (c, s) => {
    bg(c, s, "#9ccad0");
    poly(c, [[s * 0.36, s * 0.5], [s * 0.64, s * 0.5], [s * 0.5, s * 0.92]], "#dba236");
    disc(c, s * 0.4, s * 0.42, s * 0.13, "#dfa090");
    disc(c, s * 0.6, s * 0.42, s * 0.13, "#f8eed6");
    disc(c, s * 0.5, s * 0.27, s * 0.13, "#7b2b34");
  },
  // Puerta de heladera de chapa (lisa con manija).
  (c, s) => {
    bg(c, s, "#f0e6cf");
    c.fillStyle = "#b7b0a2";
    c.fillRect(s * 0.08, s * 0.1, s * 0.09, s * 0.34);
    text(c, "FRIOLAR", s * 0.6, s * 0.16, s * 0.12, "#2f5f8f");
  },
  // Caratula de radio.
  (c, s) => {
    bg(c, s, "#8c5a34");
    c.fillStyle = "#f0e0bd";
    c.fillRect(s * 0.08, s * 0.12, s * 0.84, s * 0.44);
    c.fillStyle = "#c98d52";
    for (let i = 0; i < 7; i++) c.fillRect(s * (0.12 + i * 0.115), s * 0.16, s * 0.05, s * 0.36);
    disc(c, s * 0.26, s * 0.76, s * 0.1, "#f0e0bd");
    disc(c, s * 0.74, s * 0.76, s * 0.1, "#f0e0bd");
  },
  // Frente de horno / cocina.
  (c, s) => {
    bg(c, s, "#f0e6cf");
    c.fillStyle = "#3a3431";
    c.fillRect(s * 0.14, s * 0.4, s * 0.72, s * 0.46);
    c.fillStyle = "#b7b0a2";
    c.fillRect(s * 0.14, s * 0.3, s * 0.72, s * 0.05);
    for (let i = 0; i < 5; i++) disc(c, s * (0.18 + i * 0.16), s * 0.15, s * 0.055, "#2a1f1a");
  },
]);

// ---------- Estampados que se repiten ----------

const BOOK_COLORS = ["#7b2b34", "#2f5f8f", "#3f7a55", "#dba236", "#c65a3c", "#f0e0bd", "#23405f", "#7f8b48", "#8c5a34"];

export const PAINTERS: Record<string, Painter> = {
  liso: (c, s) => {
    bg(c, s, "#ffffff");
    grain(c, s, 0.018);
  },
  revoque: (c, s) => {
    bg(c, s, "#f6f6f6");
    for (let i = 0; i < 60; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const r = 8 + rng() * 26;
      wrap(s, x, y, r, (a, b) => disc(c, a, b, r, rng() < 0.5 ? "rgba(255,255,255,0.22)" : "rgba(196,196,196,0.13)"));
    }
    grain(c, s, 0.02);
  },
  // Flores grandes a medio salto: el empapelado del living.
  empapelado: (c, s) => {
    bg(c, s, "#ecd9ae");
    const spots = [[0.25, 0.25, 0], [0.75, 0.75, 0], [0.75, 0.25, 1], [0.25, 0.75, 1]];
    for (const [x, y, k] of spots) {
      if (k === 0) {
        wrap(s, x * s, y * s, s * 0.3, (a, b) => {
          for (const t of [0.7, 2.4, 3.9, 5.5]) leaf(c, a, b, s * 0.235, s * 0.07, t, "#4c7d57");
          flower(c, a, b, s * 0.135, 6, "#8c2f38", "#dba236", 0.3);
        });
      } else {
        wrap(s, x * s, y * s, s * 0.1, (a, b) => {
          flower(c, a, b, s * 0.062, 5, "#c9684a", "#f8eed6", 0.6);
        });
      }
    }
    grain(c, s, 0.012);
  },
  // Rayas anchas con filete: el dormitorio.
  rayas: (c, s) => {
    bg(c, s, "#f3e6c8");
    c.fillStyle = "#9cc4c4";
    c.fillRect(0, 0, s * 0.42, s);
    c.fillStyle = "#d4a045";
    c.fillRect(s * 0.68, 0, s * 0.045, s);
    c.fillStyle = "#c65a3c";
    for (const y of [0.25, 0.75]) disc(c, s * 0.21, s * y, s * 0.045, "#f3e6c8");
    grain(c, s, 0.012);
  },
  azulejo: (c, s) => {
    bg(c, s, "#f1efe4");
    const k = s / 2;
    const motif = (x: number, y: number): void => {
      poly(c, [[x + k / 2, y + k * 0.1], [x + k * 0.9, y + k / 2], [x + k / 2, y + k * 0.9], [x + k * 0.1, y + k / 2]], "#8fc3cb");
      poly(c, [[x + k / 2, y + k * 0.27], [x + k * 0.73, y + k / 2], [x + k / 2, y + k * 0.73], [x + k * 0.27, y + k / 2]], "#f1efe4");
      disc(c, x + k / 2, y + k / 2, k * 0.12, "#2f5f8f");
    };
    motif(0, 0);
    motif(k, k);
    c.strokeStyle = "#cfcabb";
    c.lineWidth = s * 0.014;
    for (const v of [0, k, s]) {
      c.beginPath();
      c.moveTo(v, 0);
      c.lineTo(v, s);
      c.moveTo(0, v);
      c.lineTo(s, v);
      c.stroke();
    }
    grain(c, s, 0.01);
  },
  "azulejo-verde": (c, s) => {
    bg(c, s, "#d8d6bd");
    const h = s / 4;
    const w = s / 2;
    const g = s * 0.012;
    const greens = ["#6fa386", "#5f9478", "#6fa386", "#7fb094"];
    for (let r = 0; r < 4; r++) {
      for (let i = -1; i < 2; i++) {
        c.fillStyle = greens[(r * 2 + i + 4) % 4];
        c.fillRect(i * w + (r % 2) * (w / 2) + g, r * h + g, w - 2 * g, h - 2 * g);
      }
    }
    grain(c, s, 0.012);
  },
  // Baldosa calcarea: cuatro cuartos que arman una estrella y un circulo.
  calcarea: (c, s) => {
    bg(c, s, "#e9dab4");
    const k = s / 2;
    for (const [x, y] of [[0, 0], [k, 0], [0, k], [k, k]]) {
      const cx = x === 0 ? 0 : s;
      const cy = y === 0 ? 0 : s;
      c.save();
      c.beginPath();
      c.rect(x, y, k, k);
      c.clip();
      disc(c, cx, cy, k * 0.62, "#b9533a");
      disc(c, cx, cy, k * 0.4, "#e9dab4");
      disc(c, cx, cy, k * 0.22, "#4a4440");
      c.restore();
    }
    poly(c, [[k, k * 0.42], [k * 1.2, k * 0.8], [k * 1.58, k], [k * 1.2, k * 1.2], [k, k * 1.58], [k * 0.8, k * 1.2], [k * 0.42, k], [k * 0.8, k * 0.8]], "#4a4440");
    disc(c, k, k, k * 0.13, "#e9dab4");
    c.strokeStyle = "rgba(90,70,50,0.35)";
    c.lineWidth = s * 0.008;
    c.strokeRect(0, 0, k, k);
    c.strokeRect(k, k, k, k);
    grain(c, s, 0.016);
  },
  hexagonos: (c, s) => {
    // Hexagonos de lado r en una celda que empalma: 2 columnas x 2 filas.
    bg(c, s, "#efe4c9");
    const r = s / 3;
    const h = s / 2;
    const hex = (x: number, y: number, k: number, color: string): void => {
      const pts: number[][] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        pts.push([x + Math.cos(a) * r * k, y + (Math.sin(a) * h * k) / Math.sin(Math.PI / 3) / 1]);
      }
      poly(c, pts, color);
    };
    const put = (x: number, y: number, a: string, b: string): void =>
      wrap(s, x, y, s * 0.4, (px, py) => {
        hex(px, py, 0.96 / 1.0, a);
        hex(px, py, 0.46, b);
      });
    put(0, 0, "#efe4c9", "#2f5f8f");
    put(s / 2, s / 2, "#2f5f8f", "#efe4c9");
    grain(c, s, 0.012);
  },
  damero: (c, s) => {
    bg(c, s, "#ead9b1");
    c.fillStyle = "#8a3f38";
    c.fillRect(0, 0, s / 2, s / 2);
    c.fillRect(s / 2, s / 2, s / 2, s / 2);
    c.strokeStyle = "rgba(60,30,20,0.28)";
    c.lineWidth = s * 0.008;
    c.strokeRect(0, 0, s / 2, s / 2);
    c.strokeRect(s / 2, s / 2, s / 2, s / 2);
    grain(c, s, 0.02);
  },
  parquet: (c, s) => {
    const k = s / 2;
    const tones = ["#c08a4e", "#b27c42", "#cb965a", "#a87238"];
    for (let by = 0; by < 2; by++) {
      for (let bx = 0; bx < 2; bx++) {
        for (let i = 0; i < 4; i++) {
          const flat = (bx + by) % 2 === 0;
          const x = bx * k + (flat ? 0 : (i * k) / 4);
          const y = by * k + (flat ? (i * k) / 4 : 0);
          const w = flat ? k : k / 4;
          const h = flat ? k / 4 : k;
          c.fillStyle = tones[(i + bx * 2 + by) % 4];
          c.fillRect(x, y, w, h);
          c.strokeStyle = "#7d5228";
          c.lineWidth = s * 0.007;
          c.strokeRect(x, y, w, h);
        }
      }
    }
    grain(c, s, 0.02);
  },
  tablones: (c, s) => {
    const n = 6;
    const tones = ["#e8e8e8", "#dadada", "#f1f1f1", "#d2d2d2", "#e4e4e4", "#ededed"];
    for (let i = 0; i < n; i++) {
      const y = (i * s) / n;
      c.fillStyle = tones[i];
      c.fillRect(0, y, s, s / n);
      veins(c, 0, y, s, s / n, "rgba(120,110,100,0.16)", 3);
      c.fillStyle = "#8d8378";
      c.fillRect(0, y, s, s * 0.01);
      const cut = ((i * 0.37 + 0.12) % 1) * s;
      c.fillRect(cut, y, s * 0.01, s / n);
    }
    grain(c, s, 0.015);
  },
  madera: (c, s) => {
    bg(c, s, "#f0f0f0");
    veins(c, 0, 0, s, s, "rgba(130,120,110,0.2)", 17);
    veins(c, 0, 0, s, s, "rgba(255,255,255,0.35)", 11);
    grain(c, s, 0.012);
  },
  machimbre: (c, s) => {
    bg(c, s, "#efefef");
    for (let i = 0; i < 4; i++) {
      const x = (i * s) / 4;
      c.fillStyle = ["#f6f6f6", "#e8e8e8", "#f1f1f1", "#e3e3e3"][i];
      c.fillRect(x, 0, s / 4, s);
      c.fillStyle = "#a59d92";
      c.fillRect(x, 0, s * 0.018, s);
    }
    grain(c, s, 0.014);
  },
  mantel: (c, s) => {
    bg(c, s, "#f6ecd8");
    c.fillStyle = "#d98a78";
    c.fillRect(0, 0, s / 2, s);
    c.fillRect(0, 0, s, s / 2);
    c.fillStyle = "#b83e35";
    c.fillRect(0, 0, s / 2, s / 2);
    grain(c, s, 0.012);
  },
  // Cuadraditos de crochet: cuatro combinaciones.
  colcha: (c, s) => {
    const k = s / 2;
    const sets = [
      ["#c65a3c", "#f3dc8d", "#7b2b34"],
      ["#2f5f8f", "#f0e0bd", "#dba236"],
      ["#dba236", "#7b2b34", "#f0e0bd"],
      ["#3f7a55", "#dfa090", "#f3dc8d"],
    ];
    [[0, 0], [k, 0], [0, k], [k, k]].forEach(([x, y], i) => {
      c.fillStyle = "#3b2c28";
      c.fillRect(x, y, k, k);
      [0.88, 0.62, 0.34].forEach((f, j) => {
        c.fillStyle = sets[i][j];
        const m = (k * (1 - f)) / 2;
        c.fillRect(x + m, y + m, k * f, k * f);
      });
    });
    grain(c, s, 0.02);
  },
  // Tapizado de los setenta: circulos concentricos.
  tapizado: (c, s) => {
    bg(c, s, "#6d7a3f");
    for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) {
      disc(c, x * s, y * s, s * 0.23, "#dba236");
      disc(c, x * s, y * s, s * 0.15, "#8c3a30");
      disc(c, x * s, y * s, s * 0.07, "#f0e0bd");
    }
    for (const [x, y] of [[0.75, 0.25], [0.25, 0.75]]) disc(c, x * s, y * s, s * 0.09, "#4f5c2c");
    grain(c, s, 0.022);
  },
  corderoy: (c, s) => {
    bg(c, s, "#f2f2f2");
    for (let i = 0; i < 8; i++) {
      c.fillStyle = "#cfcac2";
      c.fillRect((i * s) / 8, 0, s / 22, s);
    }
    grain(c, s, 0.02);
  },
  cortina: (c, s) => {
    bg(c, s, "#f7eed9");
    for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) {
      leaf(c, x * s, y * s, s * 0.2, s * 0.06, 0.7, "#7f8b48");
      leaf(c, x * s, y * s, s * 0.2, s * 0.06, 2.5, "#7f8b48");
      flower(c, x * s, y * s, s * 0.11, 5, "#d5803f", "#f7eed9");
    }
    for (const [x, y] of [[0.75, 0.25], [0.25, 0.75]]) disc(c, x * s, y * s, s * 0.035, "#d5803f");
    grain(c, s, 0.012);
  },
  sabana: (c, s) => {
    bg(c, s, "#f4eee0");
    c.fillStyle = "#9cbfd0";
    for (let i = 0; i < 3; i++) c.fillRect((i * s) / 3, 0, s / 8, s);
    grain(c, s, 0.01);
  },
  toalla: (c, s) => {
    bg(c, s, "#f4e7cb");
    c.fillStyle = "#3f7a55";
    c.fillRect(0, s * 0.1, s, s * 0.24);
    c.fillStyle = "#c65a3c";
    c.fillRect(0, s * 0.46, s, s * 0.1);
    c.fillStyle = "#dba236";
    c.fillRect(0, s * 0.7, s, s * 0.16);
    grain(c, s, 0.02);
  },
  // Alfombra entera (se estira a la pieza).
  alfombra: (c, s) => {
    bg(c, s, "#7b2b34");
    c.fillStyle = "#e6cf98";
    c.fillRect(s * 0.05, s * 0.07, s * 0.9, s * 0.86);
    c.fillStyle = "#23405f";
    c.fillRect(s * 0.08, s * 0.11, s * 0.84, s * 0.78);
    c.fillStyle = "#e6cf98";
    for (let i = 0; i < 12; i++) {
      const x = s * (0.11 + i * 0.0709);
      for (const y of [0.15, 0.85]) poly(c, [[x, s * y - s * 0.028], [x + s * 0.028, s * y], [x, s * y + s * 0.028], [x - s * 0.028, s * y]], "#e6cf98");
    }
    c.fillStyle = "#a63b35";
    c.fillRect(s * 0.14, s * 0.2, s * 0.72, s * 0.6);
    for (let i = 0; i < 3; i++) {
      const x = s * (0.26 + i * 0.24);
      const y = s * 0.5;
      poly(c, [[x, y - s * 0.24], [x + s * 0.11, y], [x, y + s * 0.24], [x - s * 0.11, y]], "#e6cf98");
      poly(c, [[x, y - s * 0.17], [x + s * 0.078, y], [x, y + s * 0.17], [x - s * 0.078, y]], "#23405f");
      poly(c, [[x, y - s * 0.09], [x + s * 0.042, y], [x, y + s * 0.09], [x - s * 0.042, y]], "#dba236");
    }
    grain(c, s, 0.022);
  },
  persiana: (c, s) => {
    bg(c, s, "#f4f4f4");
    for (let i = 0; i < 4; i++) {
      c.fillStyle = "#b8b8b8";
      c.fillRect(0, (i * s) / 4, s, s * 0.05);
      c.fillStyle = "#dedede";
      c.fillRect(0, (i * s) / 4 + s * 0.05, s, s * 0.05);
    }
    grain(c, s, 0.01);
  },
  chapa: (c, s) => {
    for (let x = 0; x < s; x++) {
      const v = 226 + Math.round(24 * Math.sin((x / s) * Math.PI * 4));
      c.fillStyle = `rgb(${v},${v},${v})`;
      c.fillRect(x, 0, 1, s);
    }
    grain(c, s, 0.012);
  },
  ladrillo: (c, s) => {
    bg(c, s, "#cdbb9c");
    const rows = 4;
    const h = s / rows;
    const tones = ["#b5563c", "#a84c35", "#c0634a", "#b05a43"];
    for (let r = 0; r < rows; r++) {
      for (let i = -1; i < 2; i++) {
        c.fillStyle = tones[(r * 3 + i + 5) % 4];
        c.fillRect(i * (s / 2) + (r % 2) * (s / 4) + s * 0.012, r * h + s * 0.014, s / 2 - s * 0.024, h - s * 0.028);
      }
    }
    grain(c, s, 0.03);
  },
  cemento: (c, s) => {
    bg(c, s, "#efece6");
    for (let i = 0; i < 26; i++) {
      const r = 14 + rng() * 40;
      wrap(s, rng() * s, rng() * s, r, (a, b) => disc(c, a, b, r, "rgba(150,140,128,0.07)"));
    }
    grain(c, s, 0.03);
  },
  // Granito: piedras grandes de cuatro colores.
  granito: (c, s) => {
    bg(c, s, "#e6dcc6");
    const cols = ["#8a7f72", "#c98f6a", "#5f7f78", "#f7f1e2"];
    for (let i = 0; i < 64; i++) {
      const x = ((i % 8) + 0.5 + (rng() - 0.5) * 0.8) * (s / 8);
      const y = (Math.floor(i / 8) + 0.5 + (rng() - 0.5) * 0.8) * (s / 8);
      const r = s * (0.018 + rng() * 0.026);
      const a = rng() * 3;
      const color = cols[Math.floor(rng() * 4)];
      wrap(s, x, y, r * 1.5, (px, py) => {
        c.save();
        c.translate(px, py);
        c.rotate(a);
        c.scale(1.3, 0.8);
        c.fillStyle = color;
        c.fillRect(-r, -r, 2 * r, 2 * r);
        c.restore();
      });
    }
    grain(c, s, 0.012);
  },
  pasto: (c, s) => {
    bg(c, s, "#8fa253");
    for (let i = 0; i < 46; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const color = rng() < 0.5 ? "#7a8f45" : "#a5b566";
      wrap(s, x, y, 20, (a, b) => {
        for (const t of [-2.1, -1.57, -1.0]) leaf(c, a, b, s * 0.075, s * 0.016, t, color);
      });
    }
    grain(c, s, 0.02);
  },
  libros: (c, s) => {
    let x = 0;
    let i = 0;
    while (x < s - 1) {
      const w = Math.min(s - x, s * (0.055 + 0.028 * ((i * 7) % 4)));
      c.fillStyle = BOOK_COLORS[(i * 5 + 2) % BOOK_COLORS.length];
      c.fillRect(x, 0, w, s);
      c.fillStyle = BOOK_COLORS[(i * 4 + 5) % BOOK_COLORS.length];
      c.fillRect(x, s * (0.14 + 0.06 * (i % 3)), w, s * 0.1);
      c.fillStyle = "rgba(30,20,15,0.4)";
      c.fillRect(x, 0, s * 0.007, s);
      x += w;
      i++;
    }
    grain(c, s, 0.015);
  },
  diario: (c, s) => {
    bg(c, s, "#ece4d0");
    text(c, "LA SIESTA", s / 2, s * 0.09, s * 0.12, "#3a332d");
    c.fillStyle = "#8f877a";
    c.fillRect(s * 0.06, s * 0.2, s * 0.42, s * 0.3);
    c.fillStyle = "#b9b1a1";
    for (let col = 0; col < 3; col++) {
      for (let r = 0; r < 16; r++) {
        const y = 0.2 + r * 0.048;
        if (col < 2 && y < 0.54) {
          if (col === 1 && y < 0.5) continue;
          if (col === 0) continue;
        }
        c.fillRect(s * (0.06 + col * 0.31), s * y, s * 0.26, s * 0.018);
      }
    }
    grain(c, s, 0.012);
  },
  arpillera: (c, s) => {
    bg(c, s, "#efe9dd");
    c.fillStyle = "rgba(120,95,60,0.13)";
    for (let i = 0; i < 24; i += 2) {
      c.fillRect((i * s) / 24, 0, s / 24, s);
      c.fillRect(0, (i * s) / 24, s, s / 24);
    }
    grain(c, s, 0.03);
  },
  mimbre: (c, s) => {
    bg(c, s, "#8f6231");
    const n = 4;
    const k = s / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const flat = (x + y) % 2 === 0;
        c.fillStyle = flat ? "#d3a462" : "#bd8b49";
        if (flat) c.fillRect(x * k - k * 0.05, y * k + k * 0.14, k * 1.1, k * 0.72);
        else c.fillRect(x * k + k * 0.14, y * k - k * 0.05, k * 0.72, k * 1.1);
      }
    }
    grain(c, s, 0.02);
  },
  cajon: (c, s) => {
    bg(c, s, "#4b3524");
    for (let i = 0; i < 3; i++) {
      const y = (i * s) / 3 + s * 0.028;
      c.fillStyle = ["#d2a468", "#c4935a", "#cc9c60"][i];
      c.fillRect(0, y, s, s / 3 - s * 0.056);
      veins(c, 0, y, s, s / 3 - s * 0.056, "rgba(120,80,40,0.2)", 3);
    }
    grain(c, s, 0.02);
  },
  hojas: (c, s) => {
    bg(c, s, "#f4f4f4");
    c.fillStyle = "#cfcfcf";
    c.fillRect(s * 0.47, 0, s * 0.06, s);
    grain(c, s, 0.03);
  },
  // Puerta de locker (se estira a cada puerta).
  locker: (c, s) => {
    bg(c, s, "#f3f3f3");
    c.strokeStyle = "#9b958c";
    c.lineWidth = s * 0.03;
    c.strokeRect(0, 0, s, s);
    c.fillStyle = "#8f897f";
    for (let i = 0; i < 4; i++) c.fillRect(s * 0.26, s * (0.1 + i * 0.045), s * 0.48, s * 0.018);
    c.fillStyle = "#6f695f";
    c.fillRect(s * 0.78, s * 0.48, s * 0.08, s * 0.1);
    grain(c, s, 0.012);
  },
  cajones: (c, s) => {
    bg(c, s, "#efefef");
    c.strokeStyle = "#9a9186";
    c.lineWidth = s * 0.03;
    c.strokeRect(s * 0.03, s * 0.06, s * 0.94, s * 0.88);
    disc(c, s * 0.28, s * 0.5, s * 0.055, "#dba236");
    disc(c, s * 0.72, s * 0.5, s * 0.055, "#dba236");
    grain(c, s, 0.012);
  },
  cielo: (c, s) => {
    const g = c.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, "#a9d3e4");
    g.addColorStop(1, "#fbf0d2");
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  },
  tulipa: (c, s) => bg(c, s, "#ffedc4"),
  canto: (c, s) => bg(c, s, "#efe3c8"),
  // Baldosa vainilla, la de la vereda.
  vereda: (c, s) => {
    bg(c, s, "#b8ab8b");
    const k = s / 4;
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        c.fillStyle = (i + j) % 2 ? "#d2c5a4" : "#cabd9b";
        c.fillRect(i * k + 2, j * k + 2, k - 4, k - 4);
        c.fillStyle = "#b8ab8b";
        for (let q = 1; q < 4; q++) {
          if ((i + j) % 2) c.fillRect(i * k + (q * k) / 4 - 1, j * k + 2, 2, k - 4);
          else c.fillRect(i * k + 2, j * k + (q * k) / 4 - 1, k - 4, 2);
        }
      }
    }
  },
  productos: PRODUCTS,
  cuadros: PICTURES,
  carteles: SIGNS,
};

const cache = new Map<string, THREE.CanvasTexture>();

/** Lado del canvas: las hojas llevan 16 dibujos y necesitan mas. */
function sideOf(id: string): number {
  if (id === "productos" || id === "cuadros" || id === "carteles") return 1024;
  return id === "alfombra" || id === "empapelado" ? 512 : 256;
}

export function paintCanvas(id: string): HTMLCanvasElement {
  const side = sideOf(id);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  rngState = 7;
  for (const ch of id) rngState = (rngState * 31 + ch.charCodeAt(0)) % 2147483646 || 1;
  PAINTERS[id](c, side);
  return canvas;
}

export function texture(id: string, anisotropy: number): THREE.CanvasTexture {
  let t = cache.get(id);
  if (!t) {
    if (!MATERIALS[id]) throw new Error(`Camaleon: textura desconocida "${id}"`);
    t = new THREE.CanvasTexture(paintCanvas(id));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
    cache.set(id, t);
  }
  return t;
}
