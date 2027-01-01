import * as THREE from "three";

/**
 * La sombra de aterrizaje: un aro en la fila de adelante, justo donde va a caer la
 * bola, que se cierra a medida que baja. Sobre suelo es un disco lleno; sobre el vacio
 * (o una zarza) se parte en trazos con una cruz. Forma primero, color despues.
 */
export class LandingMarker {
  readonly object = new THREE.Group();
  private readonly mark: THREE.Mesh;
  private readonly foot: THREE.Mesh;
  private readonly uniforms = { uClose: { value: 0 }, uOk: { value: 1 }, uShow: { value: 1 } };
  private readonly footAlpha = { value: 0 };
  private ok = 1;

  constructor() {
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    const vertexShader = /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`;
    this.mark = new THREE.Mesh(
      quad,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
        uniforms: this.uniforms,
        vertexShader,
        fragmentShader: /* glsl */ `
          uniform float uClose, uOk, uShow;
          varying vec2 vP;
          void main() {
            float r = length(vP);
            float w = fwidth(r) * 1.2;
            float R = mix(0.9, 0.5, uClose);
            float ring = smoothstep(0.1 + w, 0.1, abs(r - R));
            float line = smoothstep(0.05 + w, 0.05, abs(r - R));
            float disc = smoothstep(0.46, 0.34, r) * (0.5 + 0.4 * uClose);
            // Suelo: disco ciruela, aro crema con borde oscuro.
            vec4 yes = vec4(0.16, 0.05, 0.2, max(disc, ring * 0.55));
            yes = mix(yes, vec4(1.0, 0.95, 0.8, 1.0), line);
            // Vacio: aro cortado y cruz.
            float cut = step(-0.1, sin(atan(vP.y, vP.x) * 5.0));
            vec2 q = vec2(vP.x + vP.y, vP.x - vP.y) * 0.7071;
            float cross = smoothstep(0.09 + w, 0.09, min(abs(q.x), abs(q.y))) * step(r, 0.42);
            float back = smoothstep(0.15 + w, 0.15, min(abs(q.x), abs(q.y))) * step(r, 0.48);
            vec4 no = vec4(0.28, 0.02, 0.14, max(ring * cut, back) * 0.85);
            no = mix(no, vec4(1.0, 0.72, 0.66, 1.0), max(line * cut, cross));
            gl_FragColor = mix(no, yes, uOk);
            gl_FragColor.a *= uShow;
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.mark.scale.setScalar(2.1);
    this.mark.renderOrder = 4;
    this.foot = new THREE.Mesh(
      quad,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
        uniforms: { uAlpha: this.footAlpha },
        vertexShader,
        fragmentShader: /* glsl */ `
          uniform float uAlpha;
          varying vec2 vP;
          void main() {
            gl_FragColor = vec4(0.1, 0.02, 0.12, smoothstep(1.0, 0.25, length(vP)) * uAlpha);
          }`,
      }),
    );
    this.foot.scale.setScalar(1.35);
    this.foot.renderOrder = 3;
    this.object.add(this.mark, this.foot);
  }

  /** `z` es donde esta la fila de llegada; `phase` el avance del salto. */
  aim(x: number, z: number, lift: number, phase: number, solid: boolean, dt: number): void {
    this.mark.visible = true;
    this.mark.position.set(x, lift, z);
    this.ok += ((solid ? 1 : 0) - this.ok) * (1 - Math.exp(-dt * 40));
    this.uniforms.uOk.value = this.ok;
    this.uniforms.uClose.value = phase;
    this.uniforms.uShow.value = Math.min(1, phase * 7 + 0.15);
  }

  /** Sombra de contacto bajo la bola (despegue y espera). */
  stand(x: number, y: number, alpha: number): void {
    this.foot.visible = alpha > 0.01;
    this.foot.position.set(x, y, 0);
    this.footAlpha.value = alpha;
  }

  hideAim(): void {
    this.mark.visible = false;
  }
}
