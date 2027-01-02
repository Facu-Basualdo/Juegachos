import type { Bird, Foe, Food, PowerKind } from "./World";

/** Paleta de DESIGN.md ("Barro cocido"). */
export const C = {
  ink: "#3a2115",
  dirt: "#ecd3a2",
  dirt2: "#e5c892",
  grass: "#86a94f",
  grass2: "#779a45",
  fresh: "#7a4d30",
  freshTop: "#94623f",
  baked: "#b9552c",
  bakedTop: "#d9753f",
  stone: "#77818f",
  stoneTop: "#a4adb8",
  water: "#6cc0c4",
  rufous: "#b8642c",
  cream: "#f8e6c3",
  /** Pañuelos: uno por jugador, hasta ocho. */
  scarf: ["#1f9aa0", "#d8344a", "#f3b83a", "#7a4fc0", "#5e8f35", "#ef7fb0", "#2f62b8", "#f8f4ea"],
};

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

function blob(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string, rot = 0, line = true): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
  c.fillStyle = fill;
  c.fill();
  if (line) c.stroke();
}

function poly(c: Ctx, pts: number[], fill: string, line = true): void {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (line) c.stroke();
}

function eye(c: Ctx, x: number, y: number, r: number, closed: boolean, iris = "#1d110b"): void {
  if (closed) {
    c.beginPath();
    c.arc(x, y - r * 0.2, r, 0.15 * Math.PI, 0.85 * Math.PI);
    c.stroke();
    return;
  }
  c.fillStyle = "#fffaf0";
  c.beginPath();
  c.arc(x, y, r * 1.25, 0, TAU);
  c.fill();
  c.fillStyle = iris;
  c.beginPath();
  c.arc(x, y, r * 0.85, 0, TAU);
  c.fill();
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(x + r * 0.3, y - r * 0.35, r * 0.32, 0, TAU);
  c.fill();
}

export function shadow(c: Ctx, w: number, alpha = 0.2): void {
  c.fillStyle = `rgba(70, 36, 14, ${alpha})`;
  c.beginPath();
  c.ellipse(0, 0.03, w, w * 0.42, 0, 0, TAU);
  c.fill();
}

/**
 * Los personajes se dibujan en unidades de celda, con el origen en los pies. El que
 * llama ya traslado y escalo. `look`: 0 de espaldas, 1 de costado, 2 de frente.
 */
export function drawBird(c: Ctx, b: Bird, moving: boolean, time: number): void {
  const step = Math.sin(b.walk * Math.PI * 2);
  const hop = moving ? Math.abs(step) * 0.07 : Math.sin(time * 3 + b.id) * 0.012;
  const peck = b.peckT > 0 ? Math.sin((1 - b.peckT / 0.13) * Math.PI) * 0.14 : 0;
  const scarf = C.scarf[b.id];
  shadow(c, 0.29);
  c.save();
  if (b.dir === 3) c.scale(-1, 1);
  c.lineWidth = 0.045;
  c.strokeStyle = C.ink;
  // Patas
  c.beginPath();
  const k = moving ? step * 0.09 : 0;
  c.moveTo(-0.08, -0.14);
  c.lineTo(-0.08 + k, 0.01);
  c.moveTo(0.08, -0.14);
  c.lineTo(0.08 - k, 0.01);
  c.stroke();
  c.translate(0, -hop);
  if (b.dir === 0) {
    c.translate(0, -peck);
    blob(c, 0, -0.3, 0.27, 0.25, C.rufous);
    poly(c, [-0.1, -0.2, 0.1, -0.2, 0.14, 0.02, 0, 0.06, -0.14, 0.02], "#8f4519");
    blob(c, 0, -0.55, 0.21, 0.19, C.rufous);
    c.lineWidth = 0.09;
    c.strokeStyle = scarf;
    c.beginPath();
    c.arc(0, -0.52, 0.2, 0.2 * Math.PI, 0.8 * Math.PI);
    c.stroke();
  } else if (b.dir === 2) {
    c.translate(0, peck);
    poly(c, [-0.24, -0.34, -0.34, -0.14, -0.18, -0.16], "#8f4519");
    poly(c, [0.24, -0.34, 0.34, -0.14, 0.18, -0.16], "#8f4519");
    blob(c, 0, -0.3, 0.27, 0.25, C.rufous);
    blob(c, 0, -0.25, 0.18, 0.17, C.cream, 0, false);
    blob(c, 0, -0.55, 0.22, 0.2, C.rufous);
    poly(c, [-0.17, -0.42, 0.17, -0.42, 0, -0.26], scarf);
    eye(c, -0.1, -0.57, 0.055, false);
    eye(c, 0.1, -0.57, 0.055, false);
    poly(c, [-0.055, -0.52, 0.055, -0.52, 0, -0.41], "#4b3a33");
  } else {
    c.translate(peck, 0);
    c.rotate(peck * 0.7);
    poly(c, [-0.18, -0.34, -0.47, -0.3 + step * 0.02, -0.44, -0.17, -0.16, -0.18], "#8f4519");
    blob(c, 0, -0.3, 0.29, 0.23, C.rufous, -0.12);
    blob(c, 0.1, -0.24, 0.16, 0.14, C.cream, -0.2, false);
    blob(c, -0.07, -0.31, 0.16, 0.11, "#9c4f20", moving ? 0.25 + step * 0.12 : 0.25);
    blob(c, 0.15, -0.55, 0.2, 0.185, C.rufous);
    poly(c, [0.33, -0.58, 0.54, -0.5, 0.32, -0.47], "#4b3a33");
    c.lineWidth = 0.085;
    c.strokeStyle = scarf;
    c.beginPath();
    c.moveTo(-0.01, -0.45);
    c.quadraticCurveTo(0.12, -0.34, 0.28, -0.4);
    c.stroke();
    c.lineWidth = 0.045;
    c.strokeStyle = C.ink;
    poly(c, [-0.02, -0.47, -0.17, -0.5 + step * 0.03, -0.15, -0.39], scarf);
    eye(c, 0.21, -0.58, 0.055, false);
  }
  c.restore();
}

export function drawFoe(c: Ctx, f: Foe, asleep: boolean, time: number): void {
  const step = Math.sin(f.walk * Math.PI * 2);
  const side = f.dir === 1 || f.dir === 3;
  c.save();
  if (f.dir === 3) c.scale(-1, 1);
  c.lineWidth = 0.045;
  c.strokeStyle = C.ink;
  switch (f.kind) {
    case "sapo": {
      const hop = f.moving && !asleep ? Math.abs(step) * 0.16 : 0;
      shadow(c, 0.33 - hop * 0.4);
      c.translate(0, -hop);
      blob(c, -0.25, -0.05, 0.13, 0.08, "#55802f");
      blob(c, 0.25, -0.05, 0.13, 0.08, "#55802f");
      blob(c, 0, -0.2, 0.33, 0.22 + hop * 0.2, "#7fae3f");
      blob(c, side ? 0.1 : 0, -0.12, 0.2, 0.1, "#dfe8a5", 0, false);
      blob(c, -0.13, -0.4, 0.1, 0.1, "#7fae3f");
      blob(c, 0.15, -0.4, 0.1, 0.1, "#7fae3f");
      if (f.dir !== 0) {
        eye(c, -0.12, -0.41, 0.055, asleep);
        eye(c, 0.16, -0.41, 0.055, asleep);
        c.beginPath();
        c.arc(side ? 0.08 : 0, -0.27, 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
        c.stroke();
      }
      blob(c, -0.2, -0.24, 0.04, 0.03, "#55802f", 0, false);
      blob(c, 0.02, -0.33, 0.035, 0.025, "#55802f", 0, false);
      break;
    }
    case "overo":
    case "lagarto": {
      const boss = f.kind === "overo";
      const skin = boss ? "#8e2f3c" : "#2f7f78";
      const paw = boss ? "#6b1f2b" : "#256660";
      shadow(c, boss ? 0.44 : 0.36);
      if (boss) {
        // Embiste: retrocede y golpea.
        const ram = f.mode === "dig" && !asleep ? Math.sin(time * 22) * 0.09 : 0;
        c.translate(side ? ram : 0, side ? 0 : ram);
        c.scale(1.28, 1.28);
      }
      const w = asleep ? 0 : step * 0.07;
      if (side) {
        c.lineWidth = 0.13;
        c.strokeStyle = C.ink;
        c.beginPath();
        c.moveTo(-0.16, -0.14);
        c.quadraticCurveTo(-0.4, -0.12 + w, -0.52, -0.26 - w);
        c.stroke();
        c.lineWidth = 0.07;
        c.strokeStyle = skin;
        c.stroke();
        c.lineWidth = 0.045;
        c.strokeStyle = C.ink;
        blob(c, -0.14 + w, -0.03, 0.08, 0.05, paw);
        blob(c, 0.16 - w, -0.03, 0.08, 0.05, paw);
        blob(c, 0, -0.18, 0.27, 0.15, skin);
        blob(c, 0.29, -0.27, 0.19, 0.13, skin, 0.05);
        for (let i = 0; i < 3; i++) blob(c, -0.14 + i * 0.12, -0.22, 0.035, 0.07, "#f2cf57", 0, false);
        eye(c, 0.31, -0.32, 0.05, asleep);
        if (!asleep && time % 1.4 < 0.25) poly(c, [0.46, -0.25, 0.62, -0.28, 0.6, -0.22], "#e8475a", false);
      } else {
        const v = f.dir === 2 ? 1 : -1;
        blob(c, -0.24, -0.1 + w, 0.09, 0.06, paw);
        blob(c, 0.24, -0.1 - w, 0.09, 0.06, paw);
        if (v > 0) poly(c, [-0.07, -0.34, 0.07, -0.34, w, -0.62], skin);
        blob(c, 0, -0.2, 0.22, 0.2, skin);
        for (let i = 0; i < 3; i++) blob(c, 0, -0.32 + i * 0.09, 0.12 - i * 0.02, 0.022, "#f2cf57", 0, false);
        blob(c, 0, v > 0 ? -0.14 : -0.42, 0.18, 0.15, skin);
        if (v > 0) {
          eye(c, -0.1, -0.2, 0.05, asleep);
          eye(c, 0.1, -0.2, 0.05, asleep);
        } else poly(c, [-0.07, -0.12, 0.07, -0.12, w, 0.08], skin);
      }
      if (boss) {
        // Sombrero de paja y cejas fruncidas: se lo reconoce de lejos.
        const hx = side ? 0.27 : 0;
        const hy = side ? -0.38 : f.dir === 2 ? -0.27 : -0.54;
        if (f.dir !== 0 && !asleep) {
          c.lineWidth = 0.05;
          c.beginPath();
          if (side) {
            c.moveTo(hx - 0.04, hy - 0.01);
            c.lineTo(hx + 0.14, hy + 0.05);
          } else {
            c.moveTo(-0.17, hy);
            c.lineTo(-0.04, hy + 0.06);
            c.moveTo(0.17, hy);
            c.lineTo(0.04, hy + 0.06);
          }
          c.stroke();
          c.lineWidth = 0.045;
        }
        blob(c, hx, hy - 0.04, 0.26, 0.075, "#e9b949");
        blob(c, hx, hy - 0.12, 0.13, 0.11, "#e9b949");
        poly(c, [hx - 0.13, hy - 0.1, hx + 0.13, hy - 0.1, hx + 0.13, hy - 0.05, hx - 0.13, hy - 0.05], "#3a2115", false);
      }
      break;
    }
    case "comadreja": {
      shadow(c, 0.32);
      const dig = f.mode === "dig" && !asleep ? Math.sin(time * 38) * 0.05 : 0;
      c.translate(side ? dig : 0, side ? 0 : dig);
      if (side) {
        c.lineWidth = 0.075;
        c.beginPath();
        c.moveTo(-0.22, -0.16);
        c.quadraticCurveTo(-0.5, -0.1, -0.46, -0.4 + step * 0.03);
        c.stroke();
        c.lineWidth = 0.04;
        c.strokeStyle = "#f0a9a4";
        c.stroke();
        c.lineWidth = 0.045;
        c.strokeStyle = C.ink;
      }
      const w = asleep ? 0 : step * 0.07;
      blob(c, -0.13 + w, -0.03, 0.07, 0.05, "#f0a9a4");
      blob(c, 0.14 - w, -0.03, 0.07, 0.05, "#f0a9a4");
      blob(c, -0.02, -0.23, 0.29, 0.21, "#8b8794");
      const hx = side ? 0.2 : 0;
      const hy = f.dir === 0 ? -0.42 : -0.33;
      blob(c, hx - 0.13, hy - 0.16, 0.08, 0.09, "#4b4753");
      blob(c, hx + 0.13, hy - 0.16, 0.08, 0.09, "#4b4753");
      if (f.dir === 0) blob(c, 0, hy, 0.19, 0.16, "#8b8794");
      else {
        poly(c, side ? [hx - 0.16, hy - 0.14, hx + 0.12, hy - 0.13, hx + 0.36, hy + 0.06, hx - 0.06, hy + 0.15] : [-0.2, hy - 0.12, 0.2, hy - 0.12, 0, hy + 0.23], "#f4efe6");
        const nx = side ? hx + 0.35 : 0;
        const ny = side ? hy + 0.05 : hy + 0.2;
        blob(c, nx, ny, 0.05, 0.045, "#ef8f94");
        if (side) eye(c, hx + 0.05, hy - 0.03, 0.045, asleep);
        else {
          eye(c, -0.08, hy - 0.02, 0.045, asleep);
          eye(c, 0.08, hy - 0.02, 0.045, asleep);
        }
      }
      break;
    }
    case "gato": {
      const dash = f.mode === "dash";
      const wind = f.mode === "wind";
      shadow(c, 0.34);
      if (wind) c.translate(Math.sin(time * 50) * 0.02, 0);
      const squash = wind ? 0.8 : 1;
      c.scale(dash && side ? 1.18 : 1, squash);
      const w = asleep ? 0 : step * 0.1;
      c.lineWidth = 0.13;
      c.beginPath();
      c.moveTo(side ? -0.24 : 0.12, -0.22);
      c.quadraticCurveTo(side ? -0.48 : 0.42, -0.2, side ? -0.42 : 0.36, -0.52 + Math.sin(time * 4) * 0.05);
      c.stroke();
      c.lineWidth = 0.07;
      c.strokeStyle = "#4a4f6a";
      c.stroke();
      c.lineWidth = 0.045;
      c.strokeStyle = C.ink;
      blob(c, -0.15 + w, -0.04, 0.075, 0.07, "#4a4f6a");
      blob(c, 0.15 - w, -0.04, 0.075, 0.07, "#4a4f6a");
      blob(c, 0, -0.22, 0.29, 0.19, "#4a4f6a");
      const hx = side ? 0.19 : 0;
      const hy = f.dir === 0 ? -0.5 : -0.42;
      poly(c, [hx - 0.2, hy - 0.05, hx - 0.17, hy - 0.31, hx - 0.03, hy - 0.16], "#4a4f6a");
      poly(c, [hx + 0.2, hy - 0.05, hx + 0.17, hy - 0.31, hx + 0.03, hy - 0.16], "#4a4f6a");
      blob(c, hx, hy, 0.22, 0.18, "#4a4f6a");
      if (f.dir !== 0) {
        const iris = wind || dash ? "#d8344a" : "#1d110b";
        if (f.mode === "dizzy") {
          c.beginPath();
          for (const ex of [hx - 0.08, hx + 0.1]) {
            c.moveTo(ex - 0.05, hy - 0.06);
            c.lineTo(ex + 0.05, hy + 0.04);
            c.moveTo(ex + 0.05, hy - 0.06);
            c.lineTo(ex - 0.05, hy + 0.04);
          }
          c.strokeStyle = "#ffe07a";
          c.stroke();
        } else {
          if (!asleep) {
            blob(c, hx - 0.08, hy - 0.01, 0.075, 0.07, "#ffd84d", 0, false);
            blob(c, hx + 0.1, hy - 0.01, 0.075, 0.07, "#ffd84d", 0, false);
            blob(c, hx - 0.07, hy - 0.01, 0.028, 0.06, iris, 0, false);
            blob(c, hx + 0.11, hy - 0.01, 0.028, 0.06, iris, 0, false);
          } else {
            c.strokeStyle = "#ffd84d";
            eye(c, hx - 0.08, hy, 0.055, true);
            eye(c, hx + 0.1, hy, 0.055, true);
          }
        }
        blob(c, hx + 0.01, hy + 0.08, 0.03, 0.02, "#ef8f94", 0, false);
      }
      break;
    }
    case "tordo":
    case "lechuza": {
      const owl = f.kind === "lechuza";
      const flap = asleep ? 0.2 : Math.sin(time * (owl ? 9 : 15) + f.homeX);
      const s = owl ? 1.3 : 0.95;
      shadow(c, 0.24 * s, 0.24);
      c.translate(0, -0.34 + flap * 0.03);
      c.scale(s, s);
      const body = owl ? "#f3ead7" : "#33285c";
      const wing = owl ? "#c9a66b" : "#5a3f9c";
      const y = -0.16 - flap * 0.2;
      poly(c, [-0.12, -0.24, -0.5, y - 0.06, -0.44, y + 0.12, -0.12, -0.06], wing);
      poly(c, [0.12, -0.24, 0.5, y - 0.06, 0.44, y + 0.12, 0.12, -0.06], wing);
      blob(c, 0, -0.14, 0.18, 0.2, body);
      blob(c, 0, -0.33, owl ? 0.2 : 0.15, owl ? 0.17 : 0.14, body);
      if (f.dir !== 0) {
        const e = owl ? 0.075 : 0.05;
        eye(c, -0.075, -0.34, e, asleep, owl ? "#d8344a" : "#1d110b");
        eye(c, 0.085, -0.34, e, asleep, owl ? "#d8344a" : "#1d110b");
        poly(c, [-0.04, -0.28, 0.05, -0.28, 0.005, -0.18], "#f0b13c");
      }
      break;
    }
  }
  c.restore();
}

export function drawFood(c: Ctx, f: Food, time: number): void {
  c.lineWidth = 0.04;
  c.strokeStyle = C.ink;
  const bob = Math.sin(time * 3.2 + f.born * 9) * 0.025;
  switch (f.kind) {
    case "semilla":
      shadow(c, 0.16);
      c.translate(0, -0.16 + bob);
      blob(c, 0, 0, 0.12, 0.19, "#f3b83a", 0.5);
      c.beginPath();
      c.moveTo(-0.05, 0.1);
      c.lineTo(0.06, -0.1);
      c.stroke();
      break;
    case "mora":
      shadow(c, 0.17);
      c.translate(0, -0.16 + bob);
      poly(c, [0, -0.15, 0.14, -0.27, 0.16, -0.13], "#5e8f35");
      for (const [x, y] of [[-0.09, -0.06], [0.09, -0.06], [0, 0.07], [0, -0.05]]) blob(c, x, y, 0.1, 0.1, "#a5265e");
      blob(c, -0.04, -0.09, 0.03, 0.03, "#f3a3c4", 0, false);
      break;
    case "vaquita": {
      shadow(c, 0.2);
      c.translate(0, -0.13);
      c.rotate([0, 0.1, 0, -0.1][f.dir]);
      blob(c, f.dir === 3 ? -0.17 : 0.17, -0.02, 0.09, 0.09, "#33221b");
      blob(c, 0, -0.02, 0.2, 0.16, "#e23d2f");
      c.beginPath();
      c.moveTo(0, -0.18);
      c.lineTo(0, 0.13);
      c.stroke();
      for (const [x, y] of [[-0.09, -0.07], [0.09, -0.07], [-0.08, 0.05], [0.08, 0.05]]) blob(c, x, y, 0.035, 0.035, "#33221b", 0, false);
      break;
    }
    case "mariposa": {
      shadow(c, 0.14);
      c.translate(0, -0.26 + bob * 2 - (f.moving ? 0.2 : 0));
      const w = 0.35 + Math.abs(Math.sin(time * (f.moving ? 16 : 5) + f.born * 9)) * 0.65;
      c.scale(w, 1);
      blob(c, -0.13, -0.06, 0.13, 0.12, "#4fb8e8", 0.5);
      blob(c, 0.13, -0.06, 0.13, 0.12, "#4fb8e8", -0.5);
      blob(c, -0.1, 0.1, 0.09, 0.09, "#fff3cf");
      blob(c, 0.1, 0.1, 0.09, 0.09, "#fff3cf");
      c.scale(1 / w, 1);
      blob(c, 0, 0, 0.035, 0.16, "#33221b", 0, false);
      break;
    }
    case "lombriz": {
      const t = f.t % 4.6;
      const h = f.up ? Math.min(1, t * 5, (3 - t) * 5) : 0;
      blob(c, 0, 0, 0.2, 0.09, "#b98a52");
      blob(c, 0, 0, 0.12, 0.05, "#5b3520", 0, false);
      if (h > 0.02) {
        c.lineCap = "round";
        const sway = Math.sin(time * 5 + f.born * 9) * 0.07;
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(-sway, -0.2 * h, sway, -0.4 * h);
        c.lineWidth = 0.17;
        c.stroke();
        c.lineWidth = 0.1;
        c.strokeStyle = "#f08a86";
        c.stroke();
        c.lineCap = "butt";
        c.fillStyle = C.ink;
        c.fillRect(sway - 0.04, -0.41 * h, 0.03, 0.04);
        c.fillRect(sway + 0.02, -0.41 * h, 0.03, 0.04);
      }
      break;
    }
  }
}

export function drawPower(c: Ctx, kind: PowerKind, time: number): void {
  c.lineWidth = 0.045;
  c.strokeStyle = C.ink;
  shadow(c, 0.25);
  c.translate(0, -0.24 + Math.sin(time * 4) * 0.04);
  if (kind === "mate") {
    c.lineWidth = 0.07;
    c.beginPath();
    c.moveTo(0.02, -0.1);
    c.lineTo(0.2, -0.42);
    c.stroke();
    c.lineWidth = 0.035;
    c.strokeStyle = "#dfe5ea";
    c.stroke();
    c.lineWidth = 0.045;
    c.strokeStyle = C.ink;
    blob(c, 0, 0.02, 0.22, 0.22, "#8a4b22");
    blob(c, 0, -0.15, 0.16, 0.06, "#7fae3f");
    c.beginPath();
    c.arc(-0.02, 0.02, 0.14, 0.7 * Math.PI, 1.2 * Math.PI);
    c.strokeStyle = "#d79a5e";
    c.stroke();
  } else {
    c.save();
    c.rotate(time * 0.8);
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      poly(c, [-0.06, -0.2, 0.06, -0.2, 0, -0.33], "#f6a52c");
    }
    c.restore();
    blob(c, 0, 0, 0.19, 0.19, "#ffd04a");
    eye(c, -0.07, -0.01, 0.045, true);
    eye(c, 0.07, -0.01, 0.045, true);
  }
}

// ---------- Bloques (se hornean una vez en un canvas por tamaño) ----------

export interface Blocks {
  fresh: HTMLCanvasElement[];
  baked: HTMLCanvasElement[];
  stone: HTMLCanvasElement[];
  /** Cuanto sobresale el bloque por arriba de su celda, en px de canvas. */
  lift: number;
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function block(size: number, lift: number, seed: number, kind: "fresh" | "baked" | "stone"): HTMLCanvasElement {
  const el = document.createElement("canvas");
  el.width = size;
  el.height = size + lift;
  const c = el.getContext("2d")!;
  const m = size * 0.03;
  const r = size * (kind === "stone" ? 0.3 : 0.2);
  const w = size - m * 2;
  const front = kind === "fresh" ? C.fresh : kind === "baked" ? C.baked : C.stone;
  const top = kind === "fresh" ? C.freshTop : kind === "baked" ? C.bakedTop : C.stoneTop;
  c.lineWidth = size * 0.045;
  c.strokeStyle = C.ink;
  c.beginPath();
  c.roundRect(m, m + lift * 0.4, w, size + lift * 0.6 - m * 2, r);
  c.fillStyle = front;
  c.fill();
  c.stroke();
  c.save();
  c.clip();
  // Pasto seco asomando en el barro; vetas en la piedra.
  for (let i = 0; i < 7; i++) {
    const x = hash(seed * 13 + i) * size;
    const y = size + lift * hash(seed * 7 + i * 3) - lift * 0.4;
    c.strokeStyle = kind === "stone" ? "rgba(40,46,58,.35)" : "rgba(247,214,140,.55)";
    c.lineWidth = size * 0.022;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + size * 0.12, y - size * 0.03 + hash(seed + i) * size * 0.06);
    c.stroke();
  }
  c.restore();
  c.strokeStyle = C.ink;
  c.lineWidth = size * 0.04;
  c.beginPath();
  c.roundRect(m, m, w, size - m * 2 - lift * 0.1, r);
  c.fillStyle = top;
  c.fill();
  c.stroke();
  c.save();
  c.clip();
  c.fillStyle = kind === "fresh" ? "rgba(255,238,214,.28)" : "rgba(255,240,214,.34)";
  c.beginPath();
  c.ellipse(size * 0.36, size * 0.24, size * 0.22, size * 0.075, -0.2, 0, TAU);
  c.fill();
  for (let i = 0; i < 9; i++) {
    const x = hash(seed * 31 + i) * size;
    const y = hash(seed * 17 + i * 5) * size * 0.85;
    if (kind === "stone") {
      c.fillStyle = i % 3 ? "rgba(70,80,96,.28)" : "rgba(126,160,86,.75)";
      c.beginPath();
      c.arc(x, y, size * (0.03 + hash(i + seed) * 0.05), 0, TAU);
      c.fill();
    } else {
      c.strokeStyle = kind === "fresh" ? "rgba(58,33,21,.35)" : "rgba(255,222,150,.6)";
      c.lineWidth = size * 0.025;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + size * (hash(i * 3 + seed) - 0.5) * 0.24, y + size * 0.07);
      c.stroke();
    }
  }
  c.restore();
  return el;
}

export function buildBlocks(size: number): Blocks {
  const lift = Math.round(size * 0.3);
  const make = (kind: "fresh" | "baked" | "stone") => [1, 2, 3, 4].map((s) => block(size, lift, s, kind));
  return { fresh: make("fresh"), baked: make("baked"), stone: make("stone"), lift };
}
