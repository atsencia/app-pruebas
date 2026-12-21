// Campos del formulario ocultos mientras se aprueban (dic 2026). Poner en
// false para volver a mostrarlos: el resto del código no cambia.
// Ocultos tampoco se envían, para que no salgan en el acta.
export const OCULTOS = {
  /** Sección "Verticalidad (≥4 niveles)" con las notas topográficas. */
  verticalidad: true,
  /** "Año de construcción": el acta no tiene casilla; salía como frase en la descripción del predio. */
  anioConstruccion: true,
  /** Interruptor "Plano de ubicación topográfica radicado" (los documentos se siguen subiendo). */
  planTopografico: true,
} as const;
