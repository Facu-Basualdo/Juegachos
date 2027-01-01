import { BufferAttribute, InstancedBufferGeometry } from "three";

/** Cuadrado de -1 a 1, base de todo lo que se dibuja. */
export function quadGeometry(): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.instanceCount = 1;
  return g;
}
