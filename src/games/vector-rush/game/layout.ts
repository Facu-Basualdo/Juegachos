import {
  CAMERA_FIELD_MARGIN,
  CAMERA_FOV,
  CAMERA_Z,
  FIELD_HALF_LONG,
  FIELD_HALF_SHORT,
} from "./constants";

/** Como se acomoda el corredor en la pantalla. */
export interface Layout {
  /** Pantalla parada: el eje largo del recorrido pasa a ser el vertical. */
  portrait: boolean;
  halfW: number;
  halfH: number;
  cameraZ: number;
}

/**
 * El corredor mide 18 x 12. En un celular parado, apaisado no entra: la nave se iba
 * de la pantalla. Ahi se gira (12 x 18) y la camara se aleja lo justo para que entre
 * entero. La nave vuela igual de rapido en los dos ejes, asi que es la misma prueba.
 */
export function computeLayout(aspect: number, portrait = aspect < 1): Layout {
  const halfW = portrait ? FIELD_HALF_SHORT : FIELD_HALF_LONG;
  const halfH = portrait ? FIELD_HALF_LONG : FIELD_HALF_SHORT;
  const tan = Math.tan((CAMERA_FOV * Math.PI) / 360);
  const cameraZ = Math.max(
    CAMERA_Z,
    (halfH + CAMERA_FIELD_MARGIN) / tan,
    (halfW + CAMERA_FIELD_MARGIN) / (tan * aspect),
  );
  return { portrait, halfW, halfH, cameraZ };
}
