/** Fraccion a avanzar en `dt` con suavizado exponencial: igual a cualquier fps. */
export function expEase(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}
