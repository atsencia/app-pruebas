// Datos del dueño que no aplican o que no quiso dar (cédula, celular, correo).
// Van en formulario.propietarioNoAplica; el acta muestra "No aplica" y el panel
// deja confirmarla sin ese dato. Nunca se inventan números ni correos.

export type CampoNoAplica = "cedula" | "celular" | "correo";

export interface NoAplica {
  cedula?: boolean;
  celular?: boolean;
  correo?: boolean;
  motivo?: string;
}

const CAMPOS: CampoNoAplica[] = ["cedula", "celular", "correo"];

export const hayNoAplica = (na?: NoAplica | null) => CAMPOS.some((c) => na?.[c] === true);

/** Lo que va en datos.json: null si no se marcó nada. */
export function normalizarNoAplica(na?: NoAplica | null) {
  if (!hayNoAplica(na)) return null;
  return {
    cedula: na?.cedula === true, celular: na?.celular === true, correo: na?.correo === true,
    motivo: (na?.motivo ?? "").trim(),
  };
}

export const errorNoAplica = (na?: NoAplica | null) =>
  hayNoAplica(na) && (na?.motivo ?? "").trim().length < 3 ? "Escribe por qué no aplica" : undefined;
