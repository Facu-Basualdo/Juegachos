import { between, type Rng } from "../sim/rng";
import { Brush, type Painting } from "./brush";
import { css, mix, shade, vary, type RGB } from "./color";
import type { Light } from "./light";
import { TILE } from "./landscapes/types";

/** Lado de la hoja de cielo; en pantalla se estira pareja hasta cubrir. */
export const SKY_SIZE = 900;
export const DISC_SIZE = 260;

/** Cielo a pinceladas anchas, del color de arriba al del horizonte. */
export function* paintSky(b: Brush, l: Light): Painting {
  const at = (t: number): RGB =>
    t < 0.55 ? mix(l.sky[0], l.sky[1], t / 0.55) : mix(l.sky[1], l.sky[2], (t - 0.55) / 0.45);
  for (let y = 0; y < SKY_SIZE; y += 6) {
    b.ctx.fillStyle = css(at(y / SKY_SIZE));
    b.ctx.fillRect(0, y, SKY_SIZE, 7);
  }
  for (let i = 0; i < 520; i++) {
    const t = b.rng();
    const tone = vary(b.rng, at(Math.min(1, Math.max(0, t + between(b.rng, -0.07, 0.07)))), 0.07);
    b.dry(b.rng() * SKY_SIZE, t * SKY_SIZE, between(b.rng, 90, 260), between(b.rng, 18, 46), between(b.rng, -0.1, 0.06), tone, 0.5);
    if (i % 80 === 79) yield;
  }
  if (l.stars) {
    for (let i = 0; i < 120; i++) {
      const x = b.rng() * SKY_SIZE;
      const y = Math.pow(b.rng(), 1.5) * SKY_SIZE * 0.62;
      const s = between(b.rng, 0.8, 2.3);
      b.dab(x, y, s * 1.6, s * 0.7, 0, [255, 246, 214], 0.85);
      b.dab(x, y, s * 1.6, s * 0.7, 1.57, [255, 246, 214], 0.85);
    }
  }
  b.grain();
  yield;
}

/** Sol o luna: un disco con aros de pincelada seca, sin halo difuso. */
export function paintDisc(b: Brush, l: Light): void {
  const c = DISC_SIZE / 2;
  const r = l.stars ? 30 : 40;
  for (let ring = 3; ring >= 1; ring--) {
    const rr = r + ring * 17;
    for (let i = 0; i < 26 + ring * 8; i++) {
      const a = b.rng() * Math.PI * 2;
      b.dry(c + Math.cos(a) * rr, c + Math.sin(a) * rr, 34, 15, a + Math.PI / 2, l.discGlow, 0.5 - ring * 0.11);
    }
  }
  b.oval(c, c, r, r, l.disc);
  for (let i = 0; i < 26; i++) {
    const a = b.rng() * Math.PI * 2;
    const d = Math.sqrt(b.rng()) * r * 0.78;
    b.dry(c + Math.cos(a) * d, c + Math.sin(a) * d, r * 0.6, 7, -0.5, vary(b.rng, l.disc, 0.1), 0.6);
  }
  if (l.stars) {
    for (const [x, y, s] of [[-9, -6, 7], [8, 9, 5], [10, -11, 4]]) b.oval(c + x, c + y, s, s * 0.85, shade(l.disc, -0.14), 0.7);
  }
  b.grain();
}

function cloud(b: Brush, y: number, w: number, l: Light): void {
  const h = w * 0.26;
  const puffs = Math.round(w / 9);
  for (let pass = 0; pass < 2; pass++) {
    const base = pass === 0 ? l.cloudShade : l.cloud;
    for (let i = 0; i < puffs * 2; i++) {
      const t = b.rng() * 2 - 1;
      const dome = Math.sqrt(1 - t * t);
      const up = b.rng();
      b.dab(
        (t * w) / 2 + (pass ? w * 0.02 : 0),
        y - up * dome * h - (pass ? h * 0.16 : -h * 0.04),
        between(b.rng, 0.1, 0.2) * w * (0.4 + dome * 0.6),
        between(b.rng, 0.09, 0.15) * w * (0.35 + dome * 0.75),
        between(b.rng, -0.25, 0.1),
        vary(b.rng, base, 0.05),
      );
    }
  }
  for (let i = 0; i < 9; i++) {
    b.dry(between(b.rng, -0.4, 0.45) * w, y - between(b.rng, 0.1, 0.9) * h, w * 0.24, w * 0.05, -0.12, shade(l.cloud, 0.5), 0.6);
  }
  b.dry(0, y + h * 0.1, w * 0.9, h * 0.2, 0, l.cloudShade, 0.5);
}

export const CLOUD_BAND = 300;

/** Nubes sueltas que van despacio por detras de todo. */
export function* paintClouds(b: Brush, l: Light, rng: Rng): Painting {
  for (let i = 0; i < 8; i++) {
    const x = ((i + between(rng, 0.1, 0.9)) * TILE) / 8;
    const y = 70 + ((i * 97) % 200) + between(rng, -12, 12);
    b.at(x, 120, () => cloud(b, y, between(b.rng, 90, 190) * (0.7 + y / 600), l));
    yield;
  }
  b.grain();
}

/** El techo del cielo: un banco de nubes donde el pajaro rebota sin morir. */
export const ROOF_TOP = -60;
export const ROOF_BOTTOM = 18;
export function* paintRoof(b: Brush, l: Light): Painting {
  for (let pass = 0; pass < 3; pass++) {
    const color = pass === 0 ? l.cloudShade : pass === 1 ? mix(l.cloud, l.cloudShade, 0.4) : l.cloud;
    for (let x = 0; x < TILE; x += 15) {
      b.at(x, 50, () => {
        const y = -4 - pass * 12 + between(b.rng, -7, 7);
        b.dab(0, y, between(b.rng, 20, 42), between(b.rng, 12, 22), between(b.rng, -0.2, 0.2), vary(b.rng, color, 0.06));
      });
    }
    yield;
  }
  b.grain();
}
