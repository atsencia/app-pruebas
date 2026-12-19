// Lotes del proyecto (KMZ "INMUEBLES ACTAS", catastro + segmentación de obra:
// zona / manzana / inmueble y cuadrilla). Se dibujan en el mapa de la
// georreferenciación manual para guiarse en el predio. Para regenerar el JSON
// desde un KMZ nuevo, ver scripts/kmz-a-predios.py.
import datos from "@/assets/data/predios-proyecto.json";

export interface Predio {
  id: number;
  z: string;            // zona
  m: string;            // manzana
  i: string;            // inmueble
  dir: string;          // dirección catastral del lote (sin apto / garaje)
  cuadrilla: string;    // C1…C5, o "Fase 2"
  barrio: string;
  edificio: string;
  unidades: number;     // predios catastrales (apartamentos, garajes…) del lote
  anillo: [number, number][];  // [lng, lat]
}

export const PREDIOS = (datos as unknown as { predios: Predio[] }).predios;

export const etiquetaPredio = (p: Predio) => `Zona ${p.z} · Manzana ${p.m} · Inmueble ${p.i}`;

/** Ray casting: ¿el punto cae dentro del anillo? */
export function dentroDe(lat: number, lng: number, anillo: [number, number][]): boolean {
  let dentro = false;
  for (let a = 0, b = anillo.length - 1; a < anillo.length; b = a++) {
    const [xa, ya] = anillo[a], [xb, yb] = anillo[b];
    if ((ya > lat) !== (yb > lat) && lng < ((xb - xa) * (lat - ya)) / (yb - ya) + xa) dentro = !dentro;
  }
  return dentro;
}

/** Predio del proyecto donde cae el punto, o null si está fuera de todos. */
export function predioEn(lat: number, lng: number, predios: Predio[] = PREDIOS): Predio | null {
  return predios.find((p) => dentroDe(lat, lng, p.anillo)) ?? null;
}

/** Lo que se le pasa al mapa nativo: solo id y anillo, para no mandar de más. */
export const PREDIOS_MAPA_JSON = JSON.stringify(PREDIOS.map((p) => ({ id: p.id, c: p.cuadrilla, a: p.anillo })));
