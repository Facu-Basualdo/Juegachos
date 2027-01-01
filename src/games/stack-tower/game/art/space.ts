import { curve, disc, join, noise, poly, rect, round, star, type Sheet, type SpriteDef } from "./paper";

/** Recortes del espacio. Las estrellas cuelgan de un hilo, como en un teatrito. */

function hangingStar(r: number, color: string, points: number, thread: number): SpriteDef {
  return {
    box: [-r, -thread - r, r, r],
    draw(s) {
      s.thread(0, -thread, -r * 0.7);
      s.cut(color, star(0, 0, r, points, points === 4 ? 0.34 : 0.46), 4);
    },
  };
}
export const starBig = hangingStar(17, "#fff1c9", 5, 120);
export const starMid = hangingStar(11, "#e6ddff", 4, 84);
export const starTiny = hangingStar(6.5, "#cfd6ff", 4, 44);

function panel(s: Sheet, x: number): void {
  s.cut("#3f74c9", rect(x, -15, 52, 30), 4);
  s.line("rgba(255,255,255,0.5)", 1, curve(`M${x + 13} -15 v30 M${x + 26} -15 v30 M${x + 39} -15 v30 M${x} 0 h52`));
}

export const satellite: SpriteDef = {
  box: [-84, -52, 84, 44],
  draw(s) {
    s.cut("#aab4c8", rect(-32, -3, 64, 6), 2);
    panel(s, -82);
    panel(s, 30);
    s.cut("#dfe4ee", round(-18, -24, 36, 48, 4), 5);
    s.ink("#f0785a", rect(-18, -6, 36, 7));
    s.cut("#fbf7ff", curve("M-15 -26 q15 -22 30 0 z"), 3);
    s.line("#fbf7ff", 2, curve("M0 -36 V-48"));
    s.cut("#f0785a", disc(0, -49, 3), 1);
    s.cut("#8d98b0", disc(0, 14, 5), 1);
  },
};

export const sputnik: SpriteDef = {
  box: [-62, -30, 34, 56],
  draw(s) {
    s.line("#dfe4ee", 2.4, curve("M-10 6 L-58 30 M-6 12 L-44 52 M-12 -4 L-60 4 M2 14 L-20 54"));
    s.cut("#dfe4ee", disc(6, 0, 24), 6);
    s.cut("#fbf7ff", curve("M-8 -10 q8 -12 22 -10 q-14 4 -20 16 z"), 0);
    s.ink("#8d98b0", join(disc(14, 8, 3.4), disc(2, 11, 2.4)));
  },
};

export const astronaut: SpriteDef = {
  box: [-46, -52, 46, 56],
  draw(s) {
    s.cut("#c3cadb", round(-22, -12, 44, 36, 6), 4);
    s.cut("#f4f1ea", poly(-15, -8, -36, -26, -44, -18, -20, 10), 4);
    s.cut("#f4f1ea", poly(15, -8, 38, -2, 42, 8, 18, 10), 4);
    s.cut("#f4f1ea", poly(-15, 16, -2, 18, -12, 52, -26, 48), 4);
    s.cut("#f4f1ea", poly(15, 16, 2, 18, 10, 54, 25, 50), 4);
    s.cut("#fffdf6", round(-18, -14, 36, 38, 9), 4);
    s.cut("#f0785a", rect(-9, 0, 18, 11), 1.5);
    s.ink("#fff3d2", join(disc(-4, 5.5, 2), disc(4, 5.5, 2)));
    s.cut("#fffdf6", disc(0, -28, 21), 5);
    s.cut("#39407e", round(-14, -38, 28, 20, 9), 1);
    s.ink("rgba(255,255,255,0.6)", curve("M-9 -28 q1 -7 8 -7 q-4 2 -5 8 z"));
  },
};

export const comet: SpriteDef = {
  box: [-120, -30, 30, 62],
  draw(s) {
    s.cut("#7f74d6", curve("M6 -14 Q-60 4 -118 60 Q-50 34 14 14 z"), 4);
    s.cut("#b9a8f2", curve("M6 -10 Q-46 4 -88 40 Q-36 24 12 10 z"), 3);
    s.cut("#fff1c9", star(8, 0, 21, 8, 0.66), 5);
  },
};

/** La luna: disco con crateres calados y el banderin de siempre. */
export const moon: SpriteDef = {
  box: [-216, -250, 216, 216],
  draw(s) {
    s.cut("#3b4384", disc(0, 0, 214), 8);
    s.cut("#565fa6", disc(0, 0, 196), 8);
    s.cut("#efe9da", disc(0, 0, 176), 9);
    const craters = [[-70, -60, 36], [44, -98, 20], [72, 8, 44], [-30, 52, 26], [-112, 26, 18], [20, 112, 30], [-78, 104, 16], [6, -30, 13], [122, -62, 15], [-16, -136, 13]];
    for (const [x, y, r] of craters) {
      s.cut("#d3ccbd", disc(x, y, r), 0);
      s.g.save();
      s.g.clip(disc(x, y, r));
      s.cut("#bdb6ab", disc(x + r * 0.16, y + r * 0.2, r), 0);
      s.g.restore();
    }
    // Bandera clavada en el borde de arriba
    s.cut("#4d3a55", rect(-62, -232, 3, 66), 2);
    s.cut("#d9503f", poly(-59, -232, -18, -222, -59, -208), 3);
  },
};

export const rocket: SpriteDef = {
  box: [-34, -66, 34, 74],
  draw(s) {
    s.cut("#f4a64a", curve("M-10 40 q10 44 10 30 q0 14 10 -30 z"), 2);
    s.cut("#d9503f", poly(-14, 12, -32, 44, -12, 38), 4);
    s.cut("#d9503f", poly(14, 12, 32, 44, 12, 38), 4);
    s.cut("#fffdf6", curve("M0 -64 C20 -40 20 10 12 42 H-12 C-20 10 -20 -40 0 -64 z"), 5);
    s.cut("#d9503f", curve("M0 -64 C9 -54 13 -44 15 -34 H-15 C-13 -44 -9 -54 0 -64 z"), 1);
    s.cut("#4f9ab0", disc(0, -12, 8), 1);
  },
};

function planet(body: string, band: string, ring: string | null, r: number): SpriteDef {
  const w = ring ? r * 1.9 : r;
  return {
    box: [-w, -r * 1.1, w, r * 1.1],
    draw(s) {
      const ringShape = (front: boolean): void => {
        if (!ring) return;
        s.g.save();
        s.g.rotate(-0.3);
        const clip = new Path2D();
        clip.rect(-w * 1.2, front ? 0 : -r * 2, w * 2.4, r * 2);
        s.g.clip(clip);
        s.cut(ring, join(disc(0, 0, r * 1.82, r * 0.5), disc(0, 0, r * 1.36, r * 0.32)), 4);
        s.g.restore();
      };
      ringShape(false);
      s.cut(body, disc(0, 0, r), 7);
      s.g.save();
      s.g.clip(disc(0, 0, r));
      s.g.rotate(-0.3);
      s.cut(band, curve(`M${-r * 1.2} ${-r * 0.44} q${r * 0.6} ${r * 0.2} ${r * 1.2} 0 t${r * 1.2} 0 v${r * 0.3} q${-r * 0.6} ${-r * 0.2} ${-r * 1.2} 0 t${-r * 1.2} 0 z`), 2);
      s.cut(band, curve(`M${-r * 1.2} ${r * 0.34} q${r * 0.6} ${-r * 0.2} ${r * 1.2} 0 t${r * 1.2} 0 v${r * 0.2} q${-r * 0.6} ${r * 0.2} ${-r * 1.2} 0 t${-r * 1.2} 0 z`), 2);
      s.g.restore();
      ringShape(true);
    },
  };
}
export const planetRing = planet("#f08a6c", "#d9607a", "#ffe2b0", 70);
export const planetTeal = planet("#3fa79a", "#7fd0b8", null, 54);
export const planetViolet = planet("#8a6fe0", "#b39af5", "#6fd0d8", 46);
export const planetSmall = planet("#e8c8f0", "#b886cf", null, 24);

/** Galaxia: espiral de dos brazos en tres hojas. */
export const galaxy: SpriteDef = {
  box: [-150, -96, 150, 96],
  draw(s) {
    s.g.rotate(-0.35);
    s.cut("#4a3f9e", disc(0, 0, 138, 52), 7);
    s.cut("#7a5fd0", curve("M-118 6 C-90 -46 40 -52 74 -12 C40 -30 -50 -24 -64 8 C-40 40 50 40 118 -6 C90 46 -40 52 -74 12 C-90 24 -110 20 -118 6 z"), 5);
    s.cut("#ffdff0", disc(0, 0, 24, 13), 4);
    const dots = [];
    for (let i = 0; i < 26; i++) {
      const a = noise(i + 200) * 6.283;
      const q = 0.45 + noise(i + 300) * 0.5;
      dots.push(disc(Math.cos(a) * 130 * q, Math.sin(a) * 48 * q, 1 + noise(i + 400) * 1.6));
    }
    s.ink("rgba(255,255,255,0.8)", join(...dots));
  },
};
