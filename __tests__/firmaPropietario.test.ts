import {
  erroresFirmaPropietario, firmaPropietarioResuelta, normalizarCasoFirma, ASISTENTE_VACIO,
} from "@/lib/firmaPropietario";

const base = { nombre: "Ana", correo: "", celular: "", firma: null as string | null };

describe("firma del dueño: casos especiales", () => {
  it("no firma sin motivo no está resuelta", () => {
    const f = { ...base, noFirma: true, motivoNoFirma: "" };
    expect(erroresFirmaPropietario(f).motivoNoFirma).toBeTruthy();
    expect(firmaPropietarioResuelta(f)).toBe(false);
  });

  it("no firma con motivo está resuelta y guarda fecha y quién cerró", () => {
    const f = { ...base, firma: "data:x", noFirma: true, motivoNoFirma: " No está de acuerdo con la obra ", conAsistencia: true };
    expect(firmaPropietarioResuelta(f)).toBe(true);
    const n = normalizarCasoFirma(f, "Operador (2222)", new Date("2026-12-18T15:00:00Z"));
    expect(n).toMatchObject({
      firma: null, noFirma: true, motivoNoFirma: "No está de acuerdo con la obra",
      noFirmaFecha: "2026-12-18T15:00:00.000Z", cerradoPor: "Operador (2222)",
    });
    expect(n.conAsistencia).toBeUndefined();
  });

  it("asistencia pide nombre, cédula, celular y correo de quien asiste", () => {
    const f = { ...base, conAsistencia: true, asistente: { ...ASISTENTE_VACIO, nombre: "Luis" } };
    expect(Object.keys(erroresFirmaPropietario(f)).sort())
      .toEqual(["asistenteCedula", "asistenteCelular", "asistenteCorreo"]);
    const ok = { ...f, asistente: { nombre: "Luis", cedula: "12345678", celular: "3001234567", correo: "l@x.co" } };
    expect(erroresFirmaPropietario(ok)).toEqual({});
  });

  it("sin casos marcados no agrega campos", () => {
    expect(normalizarCasoFirma({ ...base, firma: "f", motivoNoFirma: "viejo" }, "x")).toEqual({ ...base, firma: "f" });
  });
});
