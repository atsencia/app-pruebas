import { firmasATrazosComoImagen } from "@/services/plantillaActa";

jest.mock("expo-file-system/legacy", () => ({}));
jest.mock("@/constants/api", () => ({ API_BASE: "" }));

describe("firmasATrazosComoImagen", () => {
  it("pasa las firmas a trazos a data URI SVG, en cualquier nivel", () => {
    const datos = {
      acta: { firmaPropietarioPredio: { nombre: "Ana", firma: "M10,20 L30,40|M5,5 L6,6" } },
      multimedia: { fotos: [{ url: "M1,1 L2,2", tipo: "firma_sitio" }, { url: "file:///a.jpg" }] },
    };
    const r = firmasATrazosComoImagen(datos);
    expect(r.acta.firmaPropietarioPredio.firma).toMatch(/^data:image\/svg\+xml;charset=utf-8,%3Csvg/);
    expect(r.acta.firmaPropietarioPredio.nombre).toBe("Ana");
    expect(r.multimedia.fotos[0].url).toMatch(/^data:image\/svg\+xml/);
    expect(r.multimedia.fotos[1].url).toBe("file:///a.jpg");
  });

  it("no toca textos normales ni imágenes", () => {
    expect(firmasATrazosComoImagen("Mi casa")).toBe("Mi casa");
    expect(firmasATrazosComoImagen("data:image/png;base64,xx")).toBe("data:image/png;base64,xx");
    expect(firmasATrazosComoImagen(null)).toBeNull();
  });
});
