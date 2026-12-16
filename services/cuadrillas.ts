// Cuadrillas de PowerChina (Residente Civil + Profesional Social, con firma),
// cargadas desde el panel. Se guardan en el celular: en campo muchas veces no
// hay señal, y con la última copia se puede elegir la cuadrilla igual.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE } from "@/constants/api";

export interface PersonaCuadrilla {
  nombre: string;
  cedula: string;
  cargo:  string;
  celular?: string;      // opcionales (dic 2026)
  correo?:  string;
  firma:  string | null; // data URI (PNG/JPEG)
}

export interface Cuadrilla {
  id:      number;
  nombre:  string;
  tecnico: PersonaCuadrilla; // Residente Civil
  social:  PersonaCuadrilla; // Profesional Social
}

const CLAVE = "cuadrillas_cache_v1";

export async function cuadrillasGuardadas(): Promise<{ cuadrillas: Cuadrilla[]; guardadoEn: string | null }> {
  try {
    const raw = await AsyncStorage.getItem(CLAVE);
    if (!raw) return { cuadrillas: [], guardadoEn: null };
    const d = JSON.parse(raw);
    return { cuadrillas: d.cuadrillas ?? [], guardadoEn: d.guardadoEn ?? null };
  } catch {
    return { cuadrillas: [], guardadoEn: null };
  }
}

/** Trae las cuadrillas del servidor y actualiza la copia local. Lanza si no hay red. */
export async function actualizarCuadrillas(token?: string | null): Promise<Cuadrilla[]> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await fetch(`${API_BASE}/api/cuadrillas`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Error ${res.status}`);
    const data = await res.json();
    const cuadrillas: Cuadrilla[] = data.cuadrillas ?? [];
    await AsyncStorage.setItem(CLAVE, JSON.stringify({ cuadrillas, guardadoEn: new Date().toISOString() }));
    return cuadrillas;
  } finally {
    clearTimeout(t);
  }
}

/**
 * Si la cuadrilla no tenía celular/correo y el gestor los escribió en el acta,
 * los completa: primero en la copia del celular (sirve sin señal para la
 * próxima acta) y luego en el servidor, que solo llena lo vacío. No lanza:
 * si no hay red, el servidor se completa con la próxima acta.
 */
export async function completarContactoCuadrilla(
  token: string | null | undefined,
  cuadrillaId: number | null,
  personas: { tecnico: { celular?: string; correo?: string }; social: { celular?: string; correo?: string } },
): Promise<void> {
  if (!cuadrillaId) return;
  const { cuadrillas, guardadoEn } = await cuadrillasGuardadas();
  const c = cuadrillas.find((x) => x.id === cuadrillaId);
  if (!c) return;

  const cuerpo: Record<string, { celular?: string; correo?: string }> = {};
  for (const p of ["tecnico", "social"] as const) {
    const nuevo = personas[p];
    const falta: { celular?: string; correo?: string } = {};
    if (!c[p].celular && nuevo.celular?.trim()) falta.celular = nuevo.celular.trim();
    if (!c[p].correo && nuevo.correo?.trim()) falta.correo = nuevo.correo.trim();
    if (Object.keys(falta).length) {
      cuerpo[p] = falta;
      c[p] = { ...c[p], ...falta };
    }
  }
  if (!Object.keys(cuerpo).length) return;

  await AsyncStorage.setItem(CLAVE, JSON.stringify({ cuadrillas, guardadoEn })).catch(() => {});
  try {
    await fetch(`${API_BASE}/api/cuadrillas/${cuadrillaId}/contacto`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(cuerpo),
    });
  } catch {
    /* sin red: queda en la copia local */
  }
}
