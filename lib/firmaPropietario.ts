// Casos especiales de la firma del dueño del predio (dic 2026), por
// inconvenientes con la comunidad:
//  - "Dueño no desea firmar": no firma; queda el motivo exacto, la fecha y
//    quién cerró el acta (en observaciones y en el recuadro de firma).
//  - "Recibe asistencia al firmar": el dueño firma, y los datos de quien lo
//    ayudó quedan en observaciones.
// El acta (acta_data.js del backend) arma los textos a partir de estos campos.

export interface AsistenteFirma {
  nombre: string;
  cedula: string;
  celular: string;
  correo: string;
}

export interface CasoFirmaPropietario {
  firma?: string | null;
  noFirma?: boolean;
  motivoNoFirma?: string;
  /** ISO: cuándo se marcó que no firma. */
  noFirmaFecha?: string | null;
  /** Usuario del app que cerró el acta sin la firma. */
  cerradoPor?: string;
  conAsistencia?: boolean;
  asistente?: AsistenteFirma;
}

export const ASISTENTE_VACIO: AsistenteFirma = { nombre: "", cedula: "", celular: "", correo: "" };

const t = (v?: string | null) => (v ?? "").trim();
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ErroresFirmaPropietario {
  motivoNoFirma?: string;
  asistenteNombre?: string;
  asistenteCedula?: string;
  asistenteCelular?: string;
  asistenteCorreo?: string;
}

/** Lo que falta (o está mal) en el caso marcado. Vacío si está completo o no aplica. */
export function erroresFirmaPropietario(f: CasoFirmaPropietario): ErroresFirmaPropietario {
  const e: ErroresFirmaPropietario = {};
  if (f.noFirma) {
    if (t(f.motivoNoFirma).length < 5) e.motivoNoFirma = "Escribe el motivo exacto por el que no firma";
    return e;
  }
  if (f.conAsistencia) {
    const a = f.asistente ?? ASISTENTE_VACIO;
    if (!t(a.nombre)) e.asistenteNombre = "Nombre completo de quien asiste";
    if (!/^\d{6,12}$/.test(t(a.cedula))) e.asistenteCedula = "Cédula de quien asiste (6 a 12 dígitos)";
    if (t(a.celular).replace(/\D/g, "").length < 7) e.asistenteCelular = "Celular de quien asiste";
    if (!CORREO.test(t(a.correo))) e.asistenteCorreo = "Correo de contacto de quien asiste";
  }
  return e;
}

/** La sección de firma del dueño cuenta como resuelta: firmó, o no firma con motivo. */
export function firmaPropietarioResuelta(f: CasoFirmaPropietario): boolean {
  if (f.noFirma) return Object.keys(erroresFirmaPropietario(f)).length === 0;
  return !!f.firma;
}

/**
 * Lo que va en datos.json: solo los campos del caso marcado (los dos casos se
 * excluyen) y, si no firma, la fecha y quién cerró el acta.
 */
export function normalizarCasoFirma<T extends CasoFirmaPropietario>(f: T, cerradoPor: string, ahora = new Date()): T {
  const {
    noFirma, motivoNoFirma, noFirmaFecha, cerradoPor: _c, conAsistencia, asistente, ...resto
  } = f;
  if (noFirma) {
    return {
      ...resto, firma: null, noFirma: true, motivoNoFirma: t(motivoNoFirma),
      noFirmaFecha: noFirmaFecha || ahora.toISOString(), cerradoPor: t(cerradoPor),
    } as T;
  }
  if (conAsistencia) {
    const a = asistente ?? ASISTENTE_VACIO;
    return {
      ...resto, conAsistencia: true,
      asistente: { nombre: t(a.nombre), cedula: t(a.cedula), celular: t(a.celular), correo: t(a.correo) },
    } as T;
  }
  return resto as T;
}
