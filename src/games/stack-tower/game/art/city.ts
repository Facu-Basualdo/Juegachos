import { curve, disc, join, noise, poly, rect, round, type Sheet, type SpriteDef } from "./paper";

/** Recortes de la calle y las azoteas. Origen de cada pieza: el medio de su apoyo. */

const INK = "#3a2b45";

function windows(s: Sheet, x: number, y: number, w: number, h: number, cols: number, rows: number, on: string, off: string, seed: number): void {
  const cw = w / cols;
  const rh = h / rows;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const lit = noise(seed + r * 31 + c * 7) > 0.62;
      s.ink(lit ? on : off, rect(x + c * cw + cw * 0.24, y + r * rh + rh * 0.2, cw * 0.52, rh * 0.56));
    }
}

/** Tira de ciudad lejana: siluetas lisas. Se repite cada `FAR_PERIOD`. */
export const FAR_PERIOD = 900;
export const farCity: SpriteDef = {
  box: [0, -250, FAR_PERIOD, 20],
  draw(s) {
    const tones = ["#a9d3c6", "#9bc9c0", "#b6dacb"];
    for (const row of [0, 1]) {
      let x = row * 30;
      let i = row * 40;
      while (x < FAR_PERIOD - 50) {
        const w = Math.min(50 + noise(i + 3) * 56, FAR_PERIOD - x);
        const h = (row ? 70 : 130) + noise(i + 9) * (row ? 80 : 110);
        const roof = noise(i + 5);
        const body = roof > 0.66
          ? poly(x, 20, x, -h, x + w / 2, -h - 20, x + w, -h, x + w, 20)
          : roof > 0.33
            ? poly(x, 20, x, -h, x + w * 0.3, -h, x + w * 0.3, -h - 16, x + w * 0.75, -h - 16, x + w * 0.75, -h, x + w, -h, x + w, 20)
            : rect(x, -h, w, h + 20);
        s.cut(row ? "#8dbfb8" : tones[i % 3], body, 3);
        windows(s, x + 6, -h + 8, w - 12, h - 20, Math.max(2, Math.round(w / 20)), Math.round(h / 24), "rgba(255,246,214,0.55)", "rgba(40,90,100,0.10)", i * 13);
        x += w - 4;
        i++;
      }
    }
  },
};

/** Frente de casas bajas del barrio. */
export const HOUSES_PERIOD = 1180;
export const houses: SpriteDef = {
  box: [0, -215, HOUSES_PERIOD, 10],
  draw(s) {
    const list: [number, number, string, string, string][] = [
      // ancho, alto, pared, zocalo, toldo
      [150, 150, "#f0b9a0", "#c9705c", "#2f7f78"],
      [120, 190, "#f4dca0", "#c98f3d", "#c9503f"],
      [170, 130, "#9fc6bd", "#4f8a86", "#f2e6cb"],
      [130, 172, "#e9967f", "#a94b43", "#f4dca0"],
      [160, 142, "#f3e5cd", "#b59a78", "#3f6f9a"],
      [124, 196, "#b9c7dd", "#6d7fa3", "#d9694f"],
      [176, 136, "#f2c7b0", "#b26a5a", "#4f8a86"],
      [150, 166, "#d8d59a", "#8f9250", "#a94b43"],
    ];
    let x = 0;
    list.forEach(([w, h, wall, base, awning], i) => {
      s.cut(wall, rect(x, -h, w, h + 10), 5);
      // Cornisa
      s.cut(base, poly(x - 3, -h - 2, x + w + 3, -h - 2, x + w + 1, -h + 11, x - 1, -h + 11), 3);
      if (i % 3 === 1) s.cut(wall, curve(`M${x + w / 2 - 30} ${-h} q30 -34 60 0 z`), 3);
      if (i % 3 === 2) for (let k = 0; k < 6; k++) s.cut(base, rect(x + 10 + (k * (w - 26)) / 5, -h - 14, 7, 13), 1.5);
      // Ventanas de arriba, con postigos
      if (h > 140) {
        for (const wx of [0.27, 0.73]) {
          const cx = x + w * wx;
          const cy = -h + 42;
          s.cut("#fff3d2", rect(cx - 12, cy - 14, 24, 32), 1.5);
          s.ink("#54707f", rect(cx - 9, cy - 11, 18, 26));
          s.cut(base, rect(cx - 21, cy - 14, 9, 32), 2);
          s.cut(base, rect(cx + 12, cy - 14, 9, 32), 2);
          s.ink("rgba(255,255,255,0.45)", poly(cx - 9, cy + 6, cx + 5, cy - 11, cx + 9, cy - 11, cx - 9, cy + 13));
        }
      }
      // Planta baja: puerta y vidriera con toldo
      const door = x + (i % 2 ? w * 0.74 : w * 0.24);
      const shop = x + (i % 2 ? w * 0.34 : w * 0.66);
      s.ink(base, rect(x, -14, w, 24));
      s.cut("#5a3b4a", rect(door - 13, -58, 26, 60), 1.5);
      s.ink(i % 2 ? "#d9694f" : "#3f7f86", rect(door - 9, -54, 18, 54));
      s.ink("#f6e2a8", disc(door + 5, -26, 1.8));
      s.cut("#fff3d2", rect(shop - 29, -58, 58, 42), 1.5);
      s.ink("#6e93a0", rect(shop - 25, -54, 50, 35));
      s.ink("rgba(255,255,255,0.35)", poly(shop - 25, -26, shop - 2, -54, shop + 10, -54, shop - 20, -19, shop - 25, -19));
      for (let k = 0; k < 6; k++) {
        const ax = shop - 36 + k * 12;
        s.cut(k % 2 ? "#fff6e0" : awning, curve(`M${ax} -66 h12 v17 a6 6 0 0 1 -12 0 z`), 2);
      }
      x += w;
    });
  },
};

/** Arbol de tres hojas de papel. */
export const tree: SpriteDef = {
  box: [-62, -176, 62, 2],
  draw(s) {
    s.cut("#7b4b3a", poly(-6, 2, -4, -84, 4, -84, 7, 2), 3);
    s.cut("#2f7d5f", disc(-20, -98, 38), 6);
    s.cut("#3f9a6a", disc(20, -106, 40), 6);
    s.cut("#62b573", disc(-4, -134, 38), 6);
    const leaves = [disc(-26, -106, 3), disc(10, -96, 3), disc(30, -118, 3), disc(-12, -140, 3), disc(8, -152, 3), disc(-4, -120, 3)];
    s.ink("rgba(255,255,255,0.28)", join(...leaves));
  },
};

export const lamp: SpriteDef = {
  box: [-24, -172, 24, 2],
  draw(s) {
    s.cut(INK, poly(-9, 2, -5, -10, -2.4, -14, -2, -134, 2, -134, 2.4, -14, 5, -10, 9, 2), 4);
    s.cut("#ffe9a8", poly(-10, -138, -14, -160, 14, -160, 10, -138), 3);
    s.cut(INK, poly(-17, -159, 0, -171, 17, -159), 3);
    s.ink(INK, join(rect(-11, -139, 22, 3.4), rect(-1, -160, 2, 22)));
  },
};

export const kiosk: SpriteDef = {
  box: [-62, -138, 62, 2],
  draw(s) {
    s.cut("#2f7f78", rect(-50, -94, 100, 96), 5);
    s.ink("#256660", rect(-50, -30, 100, 32));
    s.cut("#fff3d2", rect(-40, -80, 80, 44), 2);
    s.ink("#4d3a55", rect(-36, -76, 72, 36));
    const mags = ["#e9967f", "#f4dca0", "#9fc6bd", "#d9694f", "#b9c7dd", "#f3e5cd"];
    mags.forEach((c, i) => s.cut(c, rect(-33 + i * 11.4, -72 + (i % 2) * 3, 9, 15), 1));
    mags.forEach((c, i) => s.cut(c, rect(-43 + i * 15, -26, 11, 17), 1.5));
    for (let k = 0; k < 8; k++) s.cut(k % 2 ? "#fff6e0" : "#d9503f", curve(`M${-60 + k * 15} -104 h15 v15 a7.5 7.5 0 0 1 -15 0 z`), 2.5);
    s.cut("#d9503f", poly(-52, -104, -40, -122, 40, -122, 52, -104), 3);
    s.cut("#fff6e0", round(-30, -138, 60, 20, 3), 2.5);
    s.ink(INK, join(rect(-22, -131, 10, 3), rect(-8, -131, 16, 3), rect(12, -131, 10, 3), rect(-16, -125, 32, 2)));
  },
};

export const bench: SpriteDef = {
  box: [-40, -42, 40, 2],
  draw(s) {
    s.cut(INK, join(rect(-30, -20, 5, 22), rect(25, -20, 5, 22)), 2);
    s.cut("#b8704a", round(-38, -24, 76, 6, 2), 2.5);
    s.cut("#c98258", round(-36, -40, 72, 6, 2), 2.5);
    s.cut("#b8704a", round(-36, -32, 72, 5, 2), 2);
  },
};

export const bike: SpriteDef = {
  box: [-44, -56, 44, 2],
  draw(s) {
    for (const x of [-24, 24]) {
      s.cut(INK, join(disc(x, -16, 17), disc(x, -16, 13.4)), 2);
      s.line("rgba(58,43,69,0.5)", 0.9, curve(`M${x - 13} -16 h26 M${x} -29 v26 M${x - 9} -25 l18 18 M${x + 9} -25 l-18 18`));
    }
    s.line("#d9503f", 3.6, curve("M-24 -16 L-10 -40 L14 -40 L24 -16 M14 -40 L0 -16 L-10 -40 M0 -16 L-24 -16"));
    s.line(INK, 3, curve("M14 -40 L12 -50 L20 -52 M-10 -40 L-12 -46"));
    s.cut(INK, round(-20, -49, 16, 4.5, 2), 1.5);
  },
};

/** Mata del frente, delante de la vereda. */
export const bush: SpriteDef = {
  box: [-74, -52, 74, 16],
  draw(s) {
    s.cut("#2a6f57", join(disc(-42, -6, 28), disc(0, -16, 34), disc(42, -6, 30)), 6);
    s.cut("#3b8f68", join(disc(-22, 2, 24), disc(26, 2, 26)), 5);
    for (const [x, y] of [[-40, -12], [-6, -28], [30, -14], [48, -4], [-20, -2]]) {
      s.cut("#f4dca0", disc(x, y, 4.4), 1.5);
      s.ink("#d9503f", disc(x, y, 1.8));
    }
  },
};

// --- Azoteas ---

function facade(s: Sheet, w: number, h: number, wall: string, band: string, seed: number): void {
  s.cut(wall, rect(-w / 2, -h, w, h + 4), 7);
  s.cut(band, rect(-w / 2 - 5, -h - 8, w + 10, 15), 4);
  const cols = Math.round(w / 52);
  const rows = Math.floor((h - 30) / 62);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const cx = -w / 2 + ((c + 0.5) * w) / cols;
      const cy = -h + 50 + r * 62;
      const v = noise(seed + r * 17 + c * 5);
      s.cut("#fff3d2", rect(cx - 13, cy - 16, 26, 34), 1.5);
      s.ink(v > 0.7 ? "#f7d98c" : "#58788a", rect(cx - 10, cy - 13, 20, 28));
      if (v > 0.45) s.ink("rgba(255,255,255,0.38)", rect(cx - 10, cy - 13, 20, 8 + v * 10));
      if (v < 0.3) {
        s.cut(band, rect(cx - 18, cy + 15, 36, 7), 2);
        s.cut("#4b9a6c", join(disc(cx - 9, cy + 12, 6), disc(cx + 1, cy + 10, 7), disc(cx + 11, cy + 12, 5)), 1.5);
      }
    }
}

function waterTank(s: Sheet, x: number, y: number): void {
  s.cut("#6b4a58", join(rect(x - 20, y - 24, 5, 24), rect(x + 15, y - 24, 5, 24), rect(x - 20, y - 14, 40, 4)), 2.5);
  s.cut("#c9765a", rect(x - 25, y - 68, 50, 45), 5);
  for (const q of [-56, -42, -30]) s.ink("rgba(60,30,40,0.2)", rect(x - 25, y + q, 50, 2));
  s.cut("#a5563f", poly(x - 29, y - 66, x, y - 88, x + 29, y - 66), 3);
}

function antenna(s: Sheet, x: number, y: number): void {
  s.line(INK, 2.4, curve(`M${x} ${y} V${y - 74} M${x - 18} ${y - 66} H${x + 18} M${x - 13} ${y - 56} H${x + 13} M${x - 9} ${y - 46} H${x + 9}`));
}

function clothesline(s: Sheet, x: number, y: number, w: number): void {
  s.line(INK, 2.4, curve(`M${x} ${y} v-50 M${x + w} ${y} v-50`));
  s.line(INK, 1.2, curve(`M${x} ${y - 46} q${w / 2} 14 ${w} 0`));
  const wear = ["#fff6e0", "#d9503f", "#f4c75a", "#4f9ab0", "#fff6e0", "#e9967f"];
  const n = Math.floor((w - 16) / 22);
  for (let i = 0; i < n; i++) {
    const cx = x + 16 + i * 22;
    const cy = y - 40 + Math.sin(((i + 0.7) / n) * Math.PI) * 6;
    const c = wear[i % wear.length];
    if (i % 3 === 0) s.cut(c, poly(cx - 9, cy, cx + 9, cy, cx + 12, cy + 7, cx + 7, cy + 9, cx + 6, cy + 24, cx - 6, cy + 24, cx - 7, cy + 9, cx - 12, cy + 7), 2);
    else if (i % 3 === 1) s.cut(c, rect(cx - 9, cy, 18, 26), 2);
    else s.cut(c, poly(cx - 7, cy, cx + 7, cy, cx + 8, cy + 26, cx + 1.5, cy + 26, cx, cy + 9, cx - 1.5, cy + 26, cx - 8, cy + 26), 2);
  }
}

function cat(s: Sheet, x: number, y: number): void {
  s.cut(INK, curve(`M${x - 9} ${y} c-4 -18 2 -26 5 -28 l-1 -11 l6 5 h6 l6 -5 l-1 12 c4 6 5 18 4 27 z`), 2.5);
  s.line(INK, 3.4, curve(`M${x + 10} ${y - 2} q16 0 12 -18 q-1 -6 4 -7`));
  s.ink("#f7d98c", join(disc(x - 0.6, y - 29, 1.5), disc(x + 6, y - 29, 1.5)));
}

export const roofA: SpriteDef = {
  box: [-136, -690, 136, 4],
  draw(s) {
    waterTank(s, -72, -606);
    clothesline(s, -28, -606, 136);
    facade(s, 250, 600, "#eda98c", "#b85c4c", 3);
  },
};
export const roofB: SpriteDef = {
  box: [-120, -860, 120, 4],
  draw(s) {
    antenna(s, -64, -772);
    s.cut("#8fb5ad", rect(2, -810, 74, 44), 4);
    s.ink("#4f7a7d", rect(28, -796, 20, 30));
    cat(s, -24, -773);
    facade(s, 216, 766, "#a9ccc0", "#4f8a86", 41);
  },
};
export const roofC: SpriteDef = {
  box: [-156, -560, 156, 4],
  draw(s) {
    clothesline(s, -136, -472, 120);
    antenna(s, 12, -472);
    waterTank(s, 92, -472);
    facade(s, 290, 464, "#f2d79a", "#c08a3c", 77);
  },
};
export const roofD: SpriteDef = {
  box: [-116, -1010, 116, 4],
  draw(s) {
    waterTank(s, 42, -906);
    antenna(s, -52, -906);
    antenna(s, -82, -906);
    facade(s, 208, 900, "#b7bfdd", "#6b76a6", 90);
  },
};
