import { aPixel, bloqueDe, enCirculo, MEDIA_VENTANA, TAM_TESELA } from "@/lib/teselas";

describe("teselas del mini mapa", () => {
  const lat = 4.6475, lng = -74.0765; // El Campín

  it("coincide con la fórmula de teselas XYZ", () => {
    // Tesela 256 px de z19 = tesela 512 px de z18
    const { px, py } = aPixel(lat, lng, 18);
    const x256 = Math.floor((((lng + 180) / 360) * 2 ** 19));
    expect(Math.floor(px / 256)).toBe(x256);
    expect(py).toBeGreaterThan(0);
  });

  it("el bloque 2x2 deja el punto con margen para el círculo", () => {
    for (const [la, ln] of [[lat, lng], [4.6431, -74.0731], [4.6517, -74.0797]]) {
      const b = bloqueDe(la, ln);
      expect(b.claves).toHaveLength(4);
      expect(b.bx).toBeGreaterThanOrEqual(MEDIA_VENTANA);
      expect(b.bx).toBeLessThanOrEqual(2 * TAM_TESELA - MEDIA_VENTANA);
      expect(b.by).toBeGreaterThanOrEqual(MEDIA_VENTANA);
      expect(b.by).toBeLessThanOrEqual(2 * TAM_TESELA - MEDIA_VENTANA);
    }
  });

  it("el punto de la foto queda en el centro del círculo y el norte arriba", () => {
    const b = bloqueDe(lat, lng);
    const centro = enCirculo(b, lat, lng, 100);
    expect(centro.x).toBeCloseTo(50, 5);
    expect(centro.y).toBeCloseTo(50, 5);
    const norte = enCirculo(b, lat + 0.0003, lng, 100);
    expect(norte.y).toBeLessThan(50);
  });
});
