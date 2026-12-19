// Cuentas del mini mapa de la marca de agua (Web Mercator, teselas de 512 px).
// Sin dependencias de Expo para poder probarlas con jest.

export const ZOOM_MINIMAPA = 18;   // a 4.6° N una tesela de 512 px ≈ 152 m
export const TAM_TESELA = 512;
/** Medio lado de lo que se ve en el círculo, en px del bloque (≈ 76 m). */
export const MEDIA_VENTANA = 256;

export interface MapaMarca {
  z: number;
  x0: number;              // primera tesela del bloque 2×2
  y0: number;
  bx: number;              // punto de la foto dentro del bloque (px, 0–1024)
  by: number;
  teselas: string[];       // uris locales en orden [x0y0, x1y0, x0y1, x1y1]
}

/** Píxel global (a ese zoom) de una coordenada. */
export function aPixel(lat: number, lng: number, z: number = ZOOM_MINIMAPA) {
  const mundo = TAM_TESELA * 2 ** z;
  const φ = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  return {
    px: ((lng + 180) / 360) * mundo,
    py: ((1 - Math.log(Math.tan(φ) + 1 / Math.cos(φ)) / Math.PI) / 2) * mundo,
  };
}

/**
 * Bloque de 2×2 teselas que deja el punto a ≥ MEDIA_VENTANA px de los bordes,
 * así el círculo centrado en el punto siempre queda cubierto.
 */
export function bloqueDe(lat: number, lng: number, z: number = ZOOM_MINIMAPA) {
  const { px, py } = aPixel(lat, lng, z);
  const tx = Math.floor(px / TAM_TESELA), ty = Math.floor(py / TAM_TESELA);
  const x0 = px - tx * TAM_TESELA < TAM_TESELA / 2 ? tx - 1 : tx;
  const y0 = py - ty * TAM_TESELA < TAM_TESELA / 2 ? ty - 1 : ty;
  return {
    z, x0, y0,
    bx: px - x0 * TAM_TESELA,
    by: py - y0 * TAM_TESELA,
    claves: [[x0, y0], [x0 + 1, y0], [x0, y0 + 1], [x0 + 1, y0 + 1]].map(([x, y]) => `${z}_${x}_${y}`),
  };
}

/** Coordenada → posición dentro de un círculo de diámetro `diam` centrado en la foto. */
export function enCirculo(mapa: Pick<MapaMarca, "z" | "x0" | "y0" | "bx" | "by">, lat: number, lng: number, diam: number) {
  const { px, py } = aPixel(lat, lng, mapa.z);
  const s = diam / (2 * MEDIA_VENTANA);
  return {
    x: (px - mapa.x0 * TAM_TESELA - mapa.bx) * s + diam / 2,
    y: (py - mapa.y0 * TAM_TESELA - mapa.by) * s + diam / 2,
  };
}
