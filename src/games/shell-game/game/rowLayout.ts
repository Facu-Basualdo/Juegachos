import type { View } from "./projection";

/** Tamanio de los vasos, separacion y calles del cruce segun cuantos hay. */
export interface RowLayout {
  count: number;
  radius: number;
  height: number;
  spacing: number;
  /** Cuanto se corre un vaso hacia adelante / atras al cruzarse con el de al lado... */
  laneNear: number;
  /** ...o pasando por delante de otros: ahi tiene que esquivar a los del medio. */
  laneFar: number;
}

const RADIUS = { wide: [1.42, 1.34, 1.24], tall: [1.36, 1.16, 1] };
const SPACING = { wide: [4.3, 3.55, 2.95], tall: [3.7, 2.95, 2.36] };
const MIN_CUPS = 3;

export function rowLayout(view: View, count: number): RowLayout {
  const i = Math.max(0, Math.min(2, count - MIN_CUPS));
  const radius = (view.portrait ? RADIUS.tall : RADIUS.wide)[i];
  return {
    count,
    radius,
    height: radius * 2.35,
    spacing: (view.portrait ? SPACING.tall : SPACING.wide)[i],
    laneNear: radius * 1.12,
    laneFar: radius * 2.05,
  };
}

export const slotX = (row: RowLayout, slot: number): number => (slot - (row.count - 1) / 2) * row.spacing;
