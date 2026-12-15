// Cuadrillas de PowerChina (Residente Civil + Profesional Social, con firma),
// cargadas desde el panel. Se guardan en el celular: en campo muchas veces no
// hay señal, y con la última copia se puede elegir la cuadrilla igual.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE } from "@/constants/api";

export interface PersonaCuadrilla {
  nombre: string;
  cedula: string;
  cargo:  string;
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
