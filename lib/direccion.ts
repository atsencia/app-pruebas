// Dirección con nomenclatura, por partes: [Calle ▾] 61C # 24 - 10. En el acta
// va como texto ("Calle 61C # 24-10"), que es lo que ya leen el panel y el
// Excel; lo que no tiene nomenclatura (una vía, "Movistar Arena") va en "Otra".
// El apartamento o la zona se escriben aparte (ver "¿El predio se divide…?").

export const VIAS = ["Calle", "Carrera", "Diagonal", "Transversal", "Avenida Calle", "Avenida Carrera", "Avenida"];
export const OTRA = "Otra";

export interface Partes {
  tipo: string;   // una de VIAS, OTRA o "" sin elegir
  via: string;
  cruce: string;
  placa: string;
  otra: string;   // el texto completo cuando tipo es OTRA
}

const VACIAS: Partes = { tipo: "", via: "", cruce: "", placa: "", otra: "" };

// Las largas primero: "Avenida Calle 57" no es la "Avenida" "Calle 57".
const TIPOS = [...VIAS].sort((a, b) => b.length - a.length).join("|");
const NUM = "(\\d[\\dA-Z ]*)?";
const ARMADA = new RegExp(`^(?:(${TIPOS}) ?)?${NUM} # ${NUM}-${NUM}$`);
// 61 · 61C · 61C BIS · 27A BIS B · 45 SUR
const VALIDO = /^\d{1,3} ?[A-Z]?( ?BIS( ?[A-Z])?)?( ?(SUR|ESTE|NORTE|OESTE))?$/;

/** Lo que se deja escribir en un número: empieza por dígito, en mayúsculas. */
export const limpiarNumero = (v: string) =>
  v.toUpperCase().replace(/[^\dA-Z ]/g, "").replace(/^\D+/, "").replace(/ +/g, " ");

export function armarDireccion(p: Partes): string {
  if (p.tipo === OTRA) return p.otra;
  const [via, cruce, placa] = [p.via, p.cruce, p.placa].map((x) => x.trim());
  if (!via && !cruce && !placa) return "";
  return `${[p.tipo, via].filter(Boolean).join(" ")} # ${cruce}-${placa}`;
}

/** Lo contrario de armarDireccion. Un texto escrito a mano queda en "Otra". */
export function leerPartes(texto?: string | null): Partes {
  const t = texto ?? "";
  if (!t.trim()) return VACIAS;
  const m = ARMADA.exec(t);
  if (!m) return { ...VACIAS, tipo: OTRA, otra: t };
  return { ...VACIAS, tipo: m[1] ?? "", via: m[2] ?? "", cruce: m[3] ?? "", placa: m[4] ?? "" };
}

export function errorDireccion(texto?: string | null): string | undefined {
  const p = leerPartes(texto);
  if (p.tipo === OTRA) return undefined;
  const numeros = [p.via, p.cruce, p.placa];
  if (!numeros.some(Boolean)) return "La dirección es requerida";
  if (!p.tipo) return "Elige el tipo de vía";
  if (!numeros.every(Boolean)) return `Completa los números de la dirección. Si no los tiene, elige "${OTRA}"`;
  const malo = numeros.find((n) => !VALIDO.test(n));
  return malo ? `Revisa "${malo}": va como 61, 61C, 61C BIS o 61 SUR` : undefined;
}
