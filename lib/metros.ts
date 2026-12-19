// Frente, fondo y ancho de acceso vehicular: se escriben como número y se
// guardan con la "M" de metros ya concatenada ("10 M x 20 M", "3.5 M"), que es
// lo que sale en el acta y en el Excel. Valores viejos sin "M" se leen igual.

export const quitarM = (v?: string | null) => String(v ?? "").replace(/\s*m\s*$/i, "").trim();
export const conM = (v?: string | null) => { const n = quitarM(v); return n ? `${n} M` : ""; };
export const partirFrenteFondo = (v?: string | null): { frente: string; fondo: string } => {
  const t = String(v ?? "").trim();
  if (!t) return { frente: "", fondo: "" };
  const m = t.match(/^(.*?)\s*x\s*(.*)$/i);
  if (!m) return { frente: quitarM(t), fondo: "" };
  return { frente: quitarM(m[1]), fondo: quitarM(m[2]) };
};
export const unirFrenteFondo = (frente: string, fondo: string) =>
  frente.trim() || fondo.trim() ? `${conM(frente)} x ${conM(fondo)}`.trim() : "";
