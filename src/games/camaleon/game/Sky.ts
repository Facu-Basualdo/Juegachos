import * as THREE from "three";

/**
 * El cielo de la siesta con el barrio asomando atras de las medianeras: terrazas, tanques
 * de agua, antenas y copas de arboles, todo plano y lavado por el sol. Es una esfera
 * pintada, sin luz.
 */

const W = 2048;
const H = 1024;
/** Altura en pixeles de un angulo de elevacion (grados). */
const up = (deg: number): number => H / 2 - (deg / 180) * H;

export function skyDome(): THREE.Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  const g = c.createLinearGradient(0, 0, 0, H / 2);
  g.addColorStop(0, "#5fa6c9");
  g.addColorStop(0.55, "#9fd0dc");
  g.addColorStop(0.85, "#dfe8d2");
  g.addColorStop(1, "#f6e4b6");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H / 2);
  c.fillStyle = "#c9bc9c";
  c.fillRect(0, H / 2, W, H / 2);

  let seed = 91;
  const rnd = (): number => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  c.fillStyle = "rgba(255, 250, 235, 0.75)";
  for (let i = 0; i < 9; i++) {
    const x = rnd() * W;
    const y = up(32 + rnd() * 26);
    for (let k = 0; k < 4; k++) {
      c.beginPath();
      c.ellipse(x + k * 34 - 50, y + (k % 2) * 7, 40 + rnd() * 24, 13 + rnd() * 7, 0, 0, Math.PI * 2);
      c.fill();
    }
  }

  const tree = (x: number, deg: number): void => {
    c.fillStyle = "#9db887";
    for (let k = 0; k < 6; k++) {
      c.beginPath();
      c.arc(x + (k - 2.5) * 16, up(deg - Math.abs(k - 2.5) * 2.2), 24 + 6 * (k % 2), 0, Math.PI * 2);
      c.fill();
    }
    c.fillRect(x - 60, up(deg - 5), 120, H / 2 - up(deg - 5));
  };
  const line = (x0: number, y0: number, x1: number, y1: number, w = 2): void => {
    c.strokeStyle = "#8f7f73";
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  };
  // Fondo de arboles, y adelante las casas.
  for (let x = 30; x < W; x += 190) tree(x, 16 + rnd() * 7);
  const walls = ["#e3bd92", "#dba98a", "#ead3a4", "#cfd4bd", "#e6c5b0", "#d8c3a2"];
  for (let x = 0; x < W; ) {
    const w = 90 + rnd() * 120;
    const deg = 11 + rnd() * 13;
    const y = up(deg);
    c.fillStyle = walls[Math.floor(rnd() * walls.length)];
    c.fillRect(x, y, w + 1, H / 2 - y);
    c.fillStyle = "rgba(120, 82, 64, 0.35)";
    c.fillRect(x, y, w, 6);
    c.fillStyle = "rgba(92, 122, 130, 0.55)";
    for (let k = 0; k < 2; k++) {
      if (rnd() < 0.75) c.fillRect(x + w * (0.2 + 0.4 * k), y + 24, w * 0.18, 26);
    }
    const kind = rnd();
    if (kind < 0.34) {
      // Tanque de agua.
      const tx = x + w * 0.55;
      c.fillStyle = "#c3cbc4";
      c.fillRect(tx, y - 46, 44, 32);
      c.beginPath();
      c.ellipse(tx + 22, y - 46, 22, 7, 0, 0, Math.PI * 2);
      c.fill();
      line(tx + 7, y - 14, tx + 7, y);
      line(tx + 37, y - 14, tx + 37, y);
    } else if (kind < 0.7) {
      // Antena de tele.
      const tx = x + w * 0.4;
      line(tx, y, tx, y - 62);
      for (let k = 0; k < 4; k++) line(tx - 22 + k * 3, y - 60 + k * 9, tx + 22 - k * 3, y - 60 + k * 9);
    }
    x += w;
  }
  // Un cable de luz de punta a punta.
  c.strokeStyle = "rgba(90, 74, 68, 0.6)";
  c.lineWidth = 1.6;
  for (const d of [27, 29]) {
    c.beginPath();
    for (let x = 0; x <= W; x += 16) c.lineTo(x, up(d) + Math.sin(((x % 512) / 512) * Math.PI) * 14);
    c.stroke();
  }

  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(45, 48, 24),
    new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, depthWrite: false }),
  );
  mesh.renderOrder = -1;
  return mesh;
}
