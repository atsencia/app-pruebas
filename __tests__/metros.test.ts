import { quitarM, conM, partirFrenteFondo, unirFrenteFondo } from "@/lib/metros";

describe("metros", () => {
  it("concatena la M sin duplicarla", () => {
    expect(conM("3.5")).toBe("3.5 M");
    expect(conM("3.5 M")).toBe("3.5 M");
    expect(conM("")).toBe("");
    expect(quitarM("3.5 m")).toBe("3.5");
  });
  it("une y parte frente y fondo", () => {
    expect(unirFrenteFondo("10", "20")).toBe("10 M x 20 M");
    expect(unirFrenteFondo("10", "")).toBe("10 M x");
    expect(unirFrenteFondo("", "")).toBe("");
    expect(partirFrenteFondo("10 M x 20 M")).toEqual({ frente: "10", fondo: "20" });
    expect(partirFrenteFondo("10 M x")).toEqual({ frente: "10", fondo: "" });
    expect(partirFrenteFondo(" x 20 M")).toEqual({ frente: "", fondo: "20" });
    // Valores viejos: un solo número, o "20x15"
    expect(partirFrenteFondo("20")).toEqual({ frente: "20", fondo: "" });
    expect(partirFrenteFondo("20x15")).toEqual({ frente: "20", fondo: "15" });
  });
});
