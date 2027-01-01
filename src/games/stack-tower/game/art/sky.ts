import { curve, disc, join, poly, rect, round, type Sheet, type SpriteDef } from "./paper";

/** Recortes del aire: nubes, barriletes, globo, aves, sol, avion. Origen: su centro. */

const CLOUD =
  "M-90 14 q-4 -22 20 -24 q6 -26 34 -22 q16 -24 42 -8 q24 -14 38 8 q28 -2 26 24 q20 4 14 22 z";

function cloud(back: string, front: string): SpriteDef {
  return {
    box: [-100, -50, 102, 34],
    draw(s) {
      s.g.save();
      s.g.translate(8, -6);
      s.cut(back, curve(CLOUD), 6);
      s.g.restore();
      s.g.save();
      s.g.translate(-8, 12);
      s.g.scale(0.86, 0.86);
      s.cut(front, curve(CLOUD), 7);
      s.g.restore();
    },
  };
}

export const cloudDay = cloud("#dff0f2", "#fffaf0");
export const cloudFar = cloud("#b9dfe6", "#cdeaec");
export const cloudDusk = cloud("#e8795f", "#fbb18a");
export const cloudPlum = cloud("#9a4f7c", "#c8688a");

/** Nube larga, a contraluz. */
function streak(a: string, b: string): SpriteDef {
  return {
    box: [-170, -26, 170, 26],
    draw(s) {
      s.cut(a, curve("M-166 4 q10 -12 40 -10 q20 -16 70 -12 q50 -10 100 2 q50 -2 70 10 q34 -2 50 10 q-60 10 -160 8 q-120 4 -170 -8 z"), 6);
      s.cut(b, curve("M-110 14 q20 -10 60 -8 q50 -10 100 0 q40 -2 60 8 q-50 9 -120 7 q-60 2 -100 -7 z"), 5);
    },
  };
}
export const streakDusk = streak("#d9607a", "#f58f74");
export const streakNight = streak("#5b4b9c", "#7b66b8");

/** Nube grande del costado, mas cerca que la torre. */
export const cloudBig: SpriteDef = {
  box: [-190, -84, 190, 70],
  draw(s) {
    s.g.save();
    s.g.scale(1.9, 1.7);
    s.cut("#e9f5f3", curve(CLOUD), 6);
    s.g.restore();
    s.g.save();
    s.g.translate(-20, 24);
    s.g.scale(1.5, 1.4);
    s.cut("#fffdf6", curve(CLOUD), 7);
    s.g.restore();
  },
};

/** Ave de dos alas: `up` con las alas arriba, `down` abajo. Se alternan al volar. */
function bird(color: string, up: boolean): SpriteDef {
  const y = up ? -14 : 10;
  return {
    box: [-24, -18, 24, 16],
    draw(s) {
      s.cut(color, curve(`M-2 0 Q-10 ${y * 0.3} -23 ${y} Q-12 ${y * 0.9 - 2} 0 ${up ? -5 : -4} Q12 ${y * 0.9 - 2} 23 ${y} Q10 ${y * 0.3} 2 0 Q1 5 0 7 Q-1 5 -2 0 z`), 3);
    },
  };
}
export const birdUp = bird("#fffaf0", true);
export const birdDown = bird("#fffaf0", false);
export const birdDarkUp = bird("#5a2c55", true);
export const birdDarkDown = bird("#5a2c55", false);

function tail(s: Sheet, colors: string[], from: number): void {
  s.line("#4d3a55", 1.4, curve(`M0 ${from} q-16 22 0 44 t0 44`));
  const at = [[-7, 20], [0, 44], [7, 66], [0, 88]];
  at.forEach(([x, y], i) => {
    const q = from + y;
    s.cut(colors[i % colors.length], join(poly(x, q, x - 11, q - 6, x - 11, q + 6), poly(x, q, x + 11, q - 6, x + 11, q + 6)), 2);
  });
}

function kiteHex(a: string, b: string, c: string): SpriteDef {
  return {
    box: [-40, -42, 40, 142],
    draw(s) {
      tail(s, [a, b, c], 36);
      const r = 38;
      const v = Array.from({ length: 6 }, (_, i) => {
        const t = (i * Math.PI) / 3 - Math.PI / 2;
        return [Math.cos(t) * r, Math.sin(t) * r];
      });
      s.cut("#fff6e0", poly(...v.flat()), 6);
      v.forEach((p, i) => {
        const q = v[(i + 1) % 6];
        s.cut([a, b, c][i % 3], poly(0, 0, p[0] * 0.94, p[1] * 0.94, q[0] * 0.94, q[1] * 0.94), 1);
      });
      s.cut("#fff6e0", disc(0, 0, 7), 2);
    },
  };
}
export const kiteA = kiteHex("#d9443f", "#f4b93f", "#2f86a8");
export const kiteB = kiteHex("#8a4fa0", "#4fae8a", "#f0785a");

export const kiteDiamond: SpriteDef = {
  box: [-32, -46, 32, 146],
  draw(s) {
    tail(s, ["#f4b93f", "#d9443f"], 40);
    s.cut("#2f86a8", poly(0, -44, 30, -6, 0, 42, -30, -6), 6);
    s.cut("#f4b93f", poly(0, -44, 30, -6, 0, -6), 1);
    s.cut("#f4b93f", poly(0, 42, -30, -6, 0, -6), 1);
  },
};

export const balloon: SpriteDef = {
  box: [-62, -96, 62, 92],
  draw(s) {
    s.line("#5a4636", 1.5, curve("M-26 36 L-13 66 M26 36 L13 66 M-9 44 L-6 66 M9 44 L6 66"));
    s.cut("#d9503f", curve("M0 -94 C44 -94 60 -60 60 -34 C60 0 32 22 14 48 H-14 C-32 22 -60 0 -60 -34 C-60 -60 -44 -94 0 -94 z"), 7);
    s.cut("#fff3d2", curve("M0 -94 C26 -94 36 -60 36 -34 C36 0 20 22 9 48 H-9 C-20 22 -36 0 -36 -34 C-36 -60 -26 -94 0 -94 z"), 2);
    s.cut("#2f86a8", curve("M0 -94 C10 -94 14 -60 14 -34 C14 0 8 22 4 48 H-4 C-8 22 -14 0 -14 -34 C-14 -60 -10 -94 0 -94 z"), 2);
    s.cut("#b8704a", poly(-15, 64, 15, 64, 12, 88, -12, 88), 4);
    s.ink("rgba(60,30,20,0.3)", join(rect(-14, 71, 28, 1.6), rect(-13, 79, 26, 1.6)));
  },
};

/** El sol del atardecer: anillos de papel, uno adentro del otro. */
export const sun: SpriteDef = {
  box: [-210, -210, 210, 210],
  draw(s) {
    const rays: number[] = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r = i % 2 ? 176 : 206;
      rays.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    s.cut("#fbbf7c", poly(...rays), 7);
    s.cut("#f99a5e", disc(0, 0, 158), 7);
    s.cut("#f57d52", disc(0, 0, 122), 7);
    s.cut("#ffd996", disc(0, 0, 86), 7);
  },
};

export const plane: SpriteDef = {
  box: [-210, -38, 74, 34],
  draw(s) {
    // Cartel que remolca
    s.line("#4d3a55", 1.3, curve("M-56 2 L-84 0"));
    s.cut("#fff3d2", curve("M-84 -17 q-30 8 -60 0 t-62 2 l9 16 l-9 17 q32 -10 62 -1 t60 0 z"), 4);
    for (let i = 0; i < 6; i++) s.ink(i % 2 ? "#d9503f" : "#2f86a8", disc(-98 - i * 15, -1 + Math.sin(i) * 2, 4.4));
    s.cut("#d9503f", poly(-58, 2, -66, -26, -50, -26, -36, -4), 3);
    s.cut("#fffaf0", curve("M-60 2 q20 -16 84 -16 q38 2 44 14 q-6 14 -44 14 q-60 0 -84 -12 z"), 5);
    s.ink("#58788a", join(disc(6, -3, 4), disc(20, -3, 4), disc(34, -3, 4), disc(-8, -3, 4)));
    s.cut("#d9503f", poly(-6, 4, 24, 4, 4, 30, -12, 30), 4);
    s.cut("#4d3a55", round(68, -16, 3.6, 32, 1.8), 2);
  },
};

export const weatherBalloon: SpriteDef = {
  box: [-44, -62, 44, 86],
  draw(s) {
    s.line("rgba(255,255,255,0.7)", 1.2, curve("M0 34 V64"));
    s.cut("#e9e2f4", curve("M0 -60 C30 -60 42 -38 42 -16 C42 10 20 26 5 36 H-5 C-20 26 -42 10 -42 -16 C-42 -38 -30 -60 0 -60 z"), 7);
    s.cut("#fbf7ff", curve("M-8 -52 C-26 -48 -33 -30 -33 -16 C-33 0 -22 12 -12 20 C-20 -4 -20 -32 -8 -52 z"), 1);
    s.cut("#f0785a", rect(-10, 62, 20, 16), 4);
    s.ink("#fff3d2", rect(-6, 66, 12, 4));
  },
};

/** Cinta de papel de la aurora. */
export const aurora: SpriteDef = {
  box: [-190, -60, 190, 64],
  draw(s) {
    s.cut("rgba(88,196,176,0.75)", curve("M-188 6 C-120 -66 -70 30 0 -14 S 130 -60 188 -6 C130 -14 70 66 0 32 S -120 -10 -188 6 z"), 7);
    s.cut("rgba(150,226,190,0.7)", curve("M-176 12 C-120 -34 -70 52 0 8 S 130 -38 176 2 C130 -14 70 72 0 28 S -120 -14 -176 12 z"), 4);
  },
};
