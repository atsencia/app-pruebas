// Teselas de MapTiler para el mini mapa de la marca de agua.
//
// Mientras la cámara está abierta se bajan (y quedan en caché) las 4 teselas
// alrededor de la posición. Al disparar, la foto lleva el mini mapa solo si
// las 4 ya están en el teléfono: sin señal la foto sale como siempre, sin
// círculo, y nunca se espera a la red.
import { useEffect, useState } from "react";
import * as FileSystem from "expo-file-system/legacy";
import { bloqueDe, MapaMarca } from "./teselas";

const CLAVE = process.env.EXPO_PUBLIC_MAPTILER_KEY ?? "";
// La clave está restringida por User-Agent en MapTiler.
const USER_AGENT = "com.sencia.vecindad";
const DIR = `${FileSystem.cacheDirectory ?? ""}minimapa/`;
const REINTENTO_MS = 30_000;

export const hayMiniMapa = !!CLAVE;

const listas = new Set<string>();
const bajando = new Set<string>();
const fallo = new Map<string, number>();
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

const uriDe = (clave: string) => `${DIR}${clave}.png`;
const urlDe = (clave: string) => {
  const [z, x, y] = clave.split("_");
  return `https://api.maptiler.com/maps/streets-v2/${z}/${x}/${y}.png?key=${CLAVE}`;
};

// Lo que ya quedó en caché de otras veces.
const listo = (async () => {
  if (!CLAVE) return;
  try {
    await FileSystem.makeDirectoryAsync(DIR, { intermediates: true });
    const archivos = await FileSystem.readDirectoryAsync(DIR);
    archivos.filter((a) => a.endsWith(".png")).forEach((a) => listas.add(a.slice(0, -4)));
    avisar();
  } catch (e) {
    console.warn("miniMapa: caché", e);
  }
})();

async function bajar(clave: string) {
  if (listas.has(clave) || bajando.has(clave)) return;
  if (Date.now() - (fallo.get(clave) ?? 0) < REINTENTO_MS) return;
  bajando.add(clave);
  const destino = uriDe(clave);
  const tmp = `${destino}.tmp`;
  try {
    const r = await FileSystem.downloadAsync(urlDe(clave), tmp, { headers: { "User-Agent": USER_AGENT } });
    if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
    await FileSystem.moveAsync({ from: tmp, to: destino });
    listas.add(clave);
    fallo.delete(clave);
    avisar();
  } catch (e) {
    fallo.set(clave, Date.now());
    FileSystem.deleteAsync(tmp, { idempotent: true }).catch(() => {});
    console.warn("miniMapa: no se bajó", clave, String(e));
  } finally {
    bajando.delete(clave);
  }
}

/** Pide (sin esperar) las teselas que faltan para ese punto. */
export function asegurarTeselas(lat: number, lng: number) {
  if (!CLAVE) return;
  listo.then(() => bloqueDe(lat, lng).claves.forEach(bajar));
}

/** El mini mapa de ese punto si sus 4 teselas ya están en el teléfono; si no, null. */
export function miniMapaPara(lat: number | null, lng: number | null): MapaMarca | null {
  if (!CLAVE || lat === null || lng === null) return null;
  const b = bloqueDe(lat, lng);
  if (!b.claves.every((c) => listas.has(c))) return null;
  return { z: b.z, x0: b.x0, y0: b.y0, bx: b.bx, by: b.by, teselas: b.claves.map(uriDe) };
}

/**
 * Mientras `activo`, baja las teselas de la posición y re-renderiza cuando
 * llegan (para que el círculo aparezca en la vista previa de la cámara).
 */
export function useTeselas(lat: number | null, lng: number | null, activo: boolean) {
  const [, setVersion] = useState(0);
  useEffect(() => {
    if (!activo || !CLAVE) return;
    const f = () => setVersion((v) => v + 1);
    oyentes.add(f);
    return () => { oyentes.delete(f); };
  }, [activo]);
  // Redondeado a ~10 m para no recalcular con cada lectura del GPS.
  const latR = lat === null ? null : Math.round(lat * 1e4) / 1e4;
  const lngR = lng === null ? null : Math.round(lng * 1e4) / 1e4;
  useEffect(() => {
    if (activo && latR !== null && lngR !== null) asegurarTeselas(latR, lngR);
  }, [activo, latR, lngR]);
}
