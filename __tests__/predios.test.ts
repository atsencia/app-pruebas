import { PREDIOS, predioEn, dentroDe, etiquetaPredio } from "@/lib/predios";

describe("predios del proyecto", () => {
  it("carga los 344 lotes del KMZ", () => {
    expect(PREDIOS).toHaveLength(344);
  });
  it("encuentra el lote en el centro de su propio polígono", () => {
    const p = PREDIOS[0];
    const lng = p.anillo.reduce((s, q) => s + q[0], 0) / p.anillo.length;
    const lat = p.anillo.reduce((s, q) => s + q[1], 0) / p.anillo.length;
    expect(dentroDe(lat, lng, p.anillo)).toBe(true);
    expect(predioEn(lat, lng)?.id).toBe(p.id);
    expect(etiquetaPredio(p)).toBe("Zona 3 · Manzana 4 · Inmueble 4");
  });
  it("fuera del proyecto no hay lote", () => {
    expect(predioEn(4.60971, -74.08175)).toBeNull();
  });
});
