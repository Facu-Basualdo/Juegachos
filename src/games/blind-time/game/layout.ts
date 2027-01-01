/** Donde va cada pieza. La comparten el canvas y el DOM (por variables CSS). */
export interface Layout {
  w: number;
  h: number;
  /** Una sola columna: ficha arriba, reloj al medio, nota abajo. */
  narrow: boolean;
  /** Centro y radio de la caja del reloj. */
  cx: number;
  cy: number;
  r: number;
  ticket: { x: number; y: number; w: number; h: number };
  note: { x: number; y: number; w: number; h: number };
}

/** Alto de la corona y la argolla por encima de la caja, en radios. */
const CROWN = 0.34;

export function computeLayout(w: number, h: number): Layout {
  const narrow = w < 1000 || w / h < 1.15;
  if (!narrow) {
    const r = Math.min(h * 0.37, w * 0.235);
    const cx = w * 0.365;
    const left = cx + r * 1.2;
    const cw = Math.min(430, w - left - 36);
    const x = left + (w - left - cw) / 2;
    const top = h * 0.5 - 225;
    return {
      w, h, narrow, r, cx, cy: h * 0.5 + r * CROWN * 0.42,
      ticket: { x, y: Math.max(56, top), w: cw, h: 300 },
      note: { x, y: Math.max(56, top) + 326, w: cw, h: 130 },
    };
  }
  const top = 54, ticketH = h < 740 ? 122 : 146, noteH = h < 740 ? 92 : 116;
  const free = h - top - ticketH - noteH - 30;
  const r = Math.min(w * 0.43, free / (2 + CROWN));
  const cw = Math.min(w - 24, 460);
  const cy = top + ticketH + 8 + r * (1 + CROWN) + (free - r * (2 + CROWN)) * 0.4;
  return {
    w, h, narrow, r, cx: w / 2, cy,
    ticket: { x: (w - cw) / 2, y: top, w: cw, h: ticketH },
    note: { x: (w - cw) / 2, y: cy + r + (h - cy - r - noteH) * 0.55, w: cw, h: noteH },
  };
}
