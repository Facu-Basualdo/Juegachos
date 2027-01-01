import { BLUR_FS, DECAY_FS, DOWN_FS, LINE_FS, LINE_VS, NEBULA_FS, QUAD_VS, SCREEN_FS } from "./shaders";

/**
 * El tubo: un renderer de WebGL2 que solo sabe dibujar trazos de haz.
 *
 * Por cuadro: (1) todos los trazos en UNA llamada instanciada, sumando luz en un
 * buffer de punto flotante; (2) la persistencia, a media resolucion; (3) dos niveles de
 * halo, a un cuarto y a un octavo; (4) la composicion con el fondo y el vidrio.
 * El costo casi no depende de cuantas lineas haya, que es lo que permite estelas y halo
 * de verdad en un celular (con `shadowBlur` cada trazo pagaba su propio desenfoque).
 */

export type Rgb = readonly [number, number, number];

const FLOATS = 8;
const MAX_LINES = 9000;
/** Calidad: de a cuanto se baja la densidad de pixeles si el equipo no llega. */
const QUALITY = [2, 1.5, 1.15, 0.85];

interface Target {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}

interface Program {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

export interface FrameLook {
  dt: number;
  driftX: number;
  driftY: number;
  shakeX: number;
  shakeY: number;
  flash: Rgb;
  /** 0 apagado, 1 prendido: la apertura vertical del encendido. */
  powerOn: number;
}

export const TUBE_CURVE = 0.13;

export class BeamRenderer {
  readonly ok: boolean;
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext | null;
  private readonly data = new Float32Array(MAX_LINES * FLOATS);
  private count = 0;

  private line!: Program;
  private decay!: Program;
  private down!: Program;
  private blur!: Program;
  private screen!: Program;
  private lineVao!: WebGLVertexArrayObject;
  private quadVao!: WebGLVertexArrayObject;
  private buffer!: WebGLBuffer;
  private nebula!: WebGLTexture;
  private beam: Target | null = null;
  private trails: Target[] = [];
  private glows: Target[] = [];
  private format = { internal: 0, format: 0, type: 0 };

  private fieldW = 1;
  private fieldH = 1;
  private cssW = 1;
  private cssH = 1;
  private quality = 0;
  private slow = 0;
  private lost = false;

  // Estado del lapiz
  private ox = 0;
  private oy = 0;
  private width = 1.4;
  private knots = true;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    this.ok = this.gl !== null;
    if (!this.ok) return;
    this.build();
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.lost = false;
      this.beam = null;
      this.trails = [];
      this.glows = [];
      this.build();
      this.allocate();
    });
  }

  /** Unidades del campo por pixel de CSS. */
  get unit(): number {
    return this.fieldW / this.cssW;
  }

  resize(cssW: number, cssH: number, fieldW: number, fieldH: number): void {
    this.cssW = Math.max(1, cssW);
    this.cssH = Math.max(1, cssH);
    this.fieldW = fieldW;
    this.fieldH = fieldH;
    this.allocate();
  }

  // ---------------------------------------------------------------- lapiz

  begin(): void {
    this.count = 0;
    this.ox = 0;
    this.oy = 0;
    this.knots = true;
  }

  /** Corre todo lo que se dibuje despues (para las copias del borde). */
  setOffset(x: number, y: number): void {
    this.ox = x;
    this.oy = y;
  }

  /** Ancho del haz, en unidades del campo. */
  setWidth(w: number): void {
    this.width = w;
  }

  /** Sin nudos en las puntas: letra chica y curvas lejanas, donde se empastan. */
  setKnots(on: boolean): void {
    this.knots = on;
  }

  stroke(x0: number, y0: number, x1: number, y1: number, c: Rgb, power: number): void {
    if (this.count >= MAX_LINES || power <= 0.003) return;
    const d = this.data;
    let i = this.count++ * FLOATS;
    d[i++] = x0 + this.ox;
    d[i++] = y0 + this.oy;
    d[i++] = x1 + this.ox;
    d[i++] = y1 + this.oy;
    d[i++] = c[0] * power;
    d[i++] = c[1] * power;
    d[i++] = c[2] * power;
    d[i] = this.knots ? this.width : -this.width;
  }

  dot(x: number, y: number, c: Rgb, power: number, size = this.width): void {
    const keep = this.width;
    this.width = size;
    this.stroke(x, y, x, y, c, power * 0.5);
    this.width = keep;
  }

  ring(x: number, y: number, r: number, c: Rgb, power: number, sides = 40, from = 0, to = Math.PI * 2): void {
    const n = Math.max(3, Math.ceil((sides * (to - from)) / (Math.PI * 2)));
    const keep = this.knots;
    this.knots = false; // una curva no frena el haz
    let px = x + Math.cos(from) * r;
    let py = y + Math.sin(from) * r;
    for (let i = 1; i <= n; i++) {
      const a = from + ((to - from) * i) / n;
      const qx = x + Math.cos(a) * r;
      const qy = y + Math.sin(a) * r;
      this.stroke(px, py, qx, qy, c, power);
      px = qx;
      py = qy;
    }
    this.knots = keep;
  }

  /** Dibujo plano `[x0,y0,x1,y1,...]` girado y escalado. */
  shape(lines: readonly number[], x: number, y: number, angle: number, scale: number, c: Rgb, power: number, upTo = 1): void {
    const ca = Math.cos(angle) * scale;
    const sa = Math.sin(angle) * scale;
    const total = lines.length / 4;
    const limit = total * upTo;
    for (let i = 0; i < total && i < limit; i++) {
      const k = i * 4;
      const ax = lines[k] * ca - lines[k + 1] * sa;
      const ay = lines[k] * sa + lines[k + 1] * ca;
      const part = Math.min(1, limit - i);
      const bx = lines[k + 2] * ca - lines[k + 3] * sa;
      const by = lines[k + 2] * sa + lines[k + 3] * ca;
      this.stroke(x + ax, y + ay, x + ax + (bx - ax) * part, y + ay + (by - ay) * part, c, power);
      if (part < 1) this.dot(x + ax + (bx - ax) * part, y + ay + (by - ay) * part, c, 2.6, this.width * 1.5);
    }
  }

  // --------------------------------------------------------------- cuadro

  present(look: FrameLook): void {
    const gl = this.gl;
    if (!gl || this.lost || !this.beam) return;
    this.watchSpeed(look.dt);

    // 1. Trazos
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.beam.fbo);
    gl.viewport(0, 0, this.beam.w, this.beam.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (this.count > 0) {
      gl.useProgram(this.line.p);
      gl.uniform2f(this.line.u.uField, this.fieldW, this.fieldH);
      gl.uniform1f(this.line.u.uPx, this.fieldW / this.beam.w);
      gl.bindVertexArray(this.lineVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * FLOATS);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
      gl.disable(gl.BLEND);
    }

    gl.bindVertexArray(this.quadVao);

    // 2. Persistencia: el azul se apaga primero, el verde al final.
    const [next, prev] = this.trails;
    gl.useProgram(this.decay.p);
    gl.uniform3f(
      this.decay.u.uKeep,
      Math.exp(-look.dt / 0.07),
      Math.exp(-look.dt / 0.1),
      Math.exp(-look.dt / 0.058),
    );
    gl.uniform1f(this.decay.u.uCut, look.dt * 0.12);
    this.bind(0, prev.tex, this.decay.u.uPrev);
    this.bind(1, this.beam.tex, this.decay.u.uNew);
    this.pass(next);
    this.trails.reverse();
    // (`trails[1]` es ahora el recien escrito: el `prev` del proximo cuadro.)

    // 3. Halo
    const [a, a2, b, b2] = this.glows;
    this.filter(this.down, next, a2, 1 / next.w, 1 / next.h);
    this.filter(this.blur, a2, a, 1 / a.w, 0);
    this.filter(this.blur, a, a2, 0, 1 / a.h);
    this.filter(this.down, a2, b2, 1 / a2.w, 1 / a2.h);
    this.filter(this.blur, b2, b, 1 / b.w, 0);
    this.filter(this.blur, b, b2, 0, 1 / b.h);
    this.filter(this.blur, b2, b, 1.7 / b.w, 0);
    this.filter(this.blur, b, b2, 0, 1.7 / b.h);

    // 4. Vidrio
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    const s = this.screen;
    gl.useProgram(s.p);
    this.bind(0, this.beam.tex, s.u.uBeam);
    this.bind(1, next.tex, s.u.uTrail);
    this.bind(2, a2.tex, s.u.uGlowA);
    this.bind(3, b2.tex, s.u.uGlowB);
    this.bind(4, this.nebula, s.u.uNebula);
    const side = Math.min(this.fieldW, this.fieldH);
    gl.uniform2f(s.u.uAspect, this.fieldW / side, this.fieldH / side);
    gl.uniform2f(s.u.uDrift, look.driftX, look.driftY);
    gl.uniform2f(s.u.uShake, look.shakeX / this.cssW, look.shakeY / this.cssH);
    gl.uniform3f(s.u.uFlash, look.flash[0], look.flash[1], look.flash[2]);
    gl.uniform1f(s.u.uCurve, TUBE_CURVE);
    gl.uniform1f(s.u.uPower, look.powerOn);
    gl.uniform2f(s.u.uRes, this.canvas.width, this.canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ------------------------------------------------------------- interno

  private bind(unit: number, tex: WebGLTexture, loc: WebGLUniformLocation | null): void {
    const gl = this.gl!;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc, unit);
  }

  private pass(to: Target): void {
    const gl = this.gl!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
    gl.viewport(0, 0, to.w, to.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private filter(prog: Program, from: Target, to: Target, sx: number, sy: number): void {
    this.gl!.useProgram(prog.p);
    this.bind(0, from.tex, prog.u.uTex);
    this.gl!.uniform2f(prog.u.uStep, sx, sy);
    this.pass(to);
  }

  /** Si el equipo no llega, baja la resolucion del tubo un escalon (no vuelve a subir). */
  private watchSpeed(dt: number): void {
    if (dt > 0.09) return; // una pausa no es lentitud
    this.slow = dt > 1 / 46 ? this.slow + dt : Math.max(0, this.slow - dt * 1.5);
    if (this.slow > 2.2 && this.quality < QUALITY.length - 1) {
      this.slow = 0;
      this.quality++;
      this.allocate();
    }
  }

  private build(): void {
    const gl = this.gl!;
    // R11F es la mitad de ancho de banda que RGBA16F; sin flotantes, 8 bits y listo.
    const float = gl.getExtension("EXT_color_buffer_float");
    const half = float ?? gl.getExtension("EXT_color_buffer_half_float");
    this.format = float
      ? { internal: gl.R11F_G11F_B10F, format: gl.RGB, type: gl.UNSIGNED_INT_10F_11F_11F_REV }
      : half
        ? { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT }
        : { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE };

    this.line = this.program(LINE_VS, LINE_FS, ["uField", "uPx"]);
    this.decay = this.program(QUAD_VS, DECAY_FS, ["uPrev", "uNew", "uKeep", "uCut"]);
    this.down = this.program(QUAD_VS, DOWN_FS, ["uTex", "uStep"]);
    this.blur = this.program(QUAD_VS, BLUR_FS, ["uTex", "uStep"]);
    this.screen = this.program(QUAD_VS, SCREEN_FS, [
      "uBeam", "uTrail", "uGlowA", "uGlowB", "uNebula", "uDrift", "uAspect", "uShake", "uFlash", "uCurve", "uPower", "uRes",
    ]);

    this.quadVao = gl.createVertexArray()!;
    this.lineVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.lineVao);
    const corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (const loc of [1, 2]) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, FLOATS * 4, (loc - 1) * 16);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindVertexArray(this.quadVao);
    this.bakeNebula();
  }

  private bakeNebula(): void {
    const gl = this.gl!;
    const size = 1024;
    this.nebula = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.nebula);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.nebula, 0);
    const bake = this.program(QUAD_VS, NEBULA_FS, ["uSeed"]);
    gl.useProgram(bake.p);
    gl.uniform1f(bake.u.uSeed, 0.137);
    gl.viewport(0, 0, size, size);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.deleteFramebuffer(fbo);
    gl.deleteProgram(bake.p);
    gl.bindTexture(gl.TEXTURE_2D, this.nebula);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  private allocate(): void {
    const gl = this.gl;
    if (!gl || this.lost) return;
    const dpr = Math.min(window.devicePixelRatio || 1, QUALITY[this.quality]);
    const w = Math.max(2, Math.round(this.cssW * dpr));
    const h = Math.max(2, Math.round(this.cssH * dpr));
    if (this.beam && this.beam.w === w && this.beam.h === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    const old = [this.beam, ...this.trails, ...this.glows];
    for (const t of old) {
      if (!t) continue;
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    }
    const level = (div: number): Target => this.target(Math.ceil(w / div), Math.ceil(h / div));
    // El halo se mide en pixeles de CSS: con mucha densidad se reduce mas.
    const base = Math.max(1, dpr);
    this.beam = this.target(w, h);
    this.trails = [level(1 + base / 2), level(1 + base / 2)];
    this.glows = [level(3 * base), level(3 * base), level(8 * base), level(8 * base)];
  }

  private target(w: number, h: number): Target {
    const gl = this.gl!;
    const tex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, this.format.internal, w, h, 0, this.format.format, this.format.type, null);
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo, w, h };
  }

  private program(vs: string, fs: string, uniforms: string[]): Program {
    const gl = this.gl!;
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(p, sh);
      gl.deleteShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(sh));
    }
    gl.linkProgram(p);
    const u: Record<string, WebGLUniformLocation | null> = {};
    for (const name of uniforms) u[name] = gl.getUniformLocation(p, name);
    return { p, u };
  }
}

/** De un punto de la pantalla (0..1) al punto del campo que se ve ahi: deshace la curva. */
export function tubePoint(u: number, v: number, out: { x: number; y: number }): void {
  const cx = u - 0.5;
  const cy = v - 0.5;
  out.x = 0.5 + cx * (1 + TUBE_CURVE * cy * cy * 1);
  out.y = 0.5 + cy * (1 + TUBE_CURVE * cx * cx * 1);
}
