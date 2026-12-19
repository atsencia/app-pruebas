import { esFirmaATrazos, trazosASvg } from "@/lib/firmaSvg";

describe("firma a mano → SVG", () => {
  it("reconoce trazos y descarta imágenes o URLs", () => {
    expect(esFirmaATrazos("M10,20 L30,40|M1.5,2 L3,4")).toBe(true);
    expect(esFirmaATrazos("data:image/png;base64,AAAA")).toBe(false);
    expect(esFirmaATrazos("https://x/firma.png")).toBe(false);
    expect(esFirmaATrazos("file:///a.png")).toBe(false);
    expect(esFirmaATrazos(null)).toBe(false);
  });

  it("el viewBox cubre los trazos aunque el pad sea grande", () => {
    const svg = trazosASvg("M900,150 L1500,300|M1000,200 L1001,201")!;
    const vb = svg.match(/viewBox="([^"]+)"/)![1].split(" ").map(Number);
    expect(vb[0]).toBeLessThan(900);
    expect(vb[1]).toBeLessThan(150);
    expect(vb[0] + vb[2]).toBeGreaterThan(1500);
    expect(vb[1] + vb[3]).toBeGreaterThan(300);
    expect((svg.match(/<path /g) ?? []).length).toBe(2);
  });

  it("sin trazos no genera nada", () => {
    expect(trazosASvg("")).toBeNull();
  });
});
