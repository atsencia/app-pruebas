// Datos de la marca de agua de cada foto: dónde, hacia dónde y cuándo se tomó.
// Los usa la cámara (en vivo) y WatermarkProcessor (quemados en la foto), así
// lo que el gestor ve al disparar es exactamente lo que queda en la imagen.
import { useEffect, useRef, useState } from "react";
import * as Location from "expo-location";
import BrujulaCamara from "@/modules/brujula-camara";
import type { MapaMarca } from "./teselas";
import { miniMapaPara } from "./miniMapa";

export interface MarcaGeo {
  latitud:   number | null;
  longitud:  number | null;
  precision: number | null;   // metros (radio del GPS)
  rumbo:     number | null;   // 0–360°, hacia donde apunta la cámara
  fecha:     string;          // ISO del momento del disparo (o de la carga)
  origen:    "camara" | "galeria";
  /** Mini mapa (teselas ya en caché) del punto; null = sin círculo. */
  mapa?:     MapaMarca | null;
}

const dos = (n: number) => String(n).padStart(2, "0");

// dd/mm/aaaa  hh:mm:ss (24 h), a mano para que sea igual en cualquier idioma.
export const formatearMomento = (iso: string) => {
  const d = new Date(iso);
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}  ` +
    `${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
};

// 4.609712° N   74.081753° O
export const formatearCoordenadas = (lat: number, lon: number) =>
  `${Math.abs(lat).toFixed(6)}° ${lat >= 0 ? "N" : "S"}   ` +
  `${Math.abs(lon).toFixed(6)}° ${lon >= 0 ? "E" : "O"}`;

const PUNTOS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
export const puntoCardinal = (grados: number) =>
  PUNTOS[Math.round(((grados % 360) + 360) % 360 / 45) % 8];

export const formatearRumbo = (grados: number) =>
  `${Math.round(grados) % 360}° ${puntoCardinal(grados)}`;

/**
 * Posición GPS y rumbo de la cámara en vivo mientras `activo` sea true.
 * El rumbo sale del módulo nativo BrujulaCamara (Kotlin); si no está (build
 * viejo) queda en null y la marca sale sin brújula.
 */
export function useGeoBrujula(activo: boolean) {
  const [pos, setPos] = useState<Location.LocationObject | null>(null);
  const [rumbo, setRumbo] = useState<number | null>(null);
  const [calibrar, setCalibrar] = useState(false);
  const declinacionPuesta = useRef(false);

  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    let subPos: Location.LocationSubscription | null = null;

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (!vivo || status !== "granted") return;
      // Mientras llega el primer fix, la última posición conocida (si es reciente).
      const ultima = await Location.getLastKnownPositionAsync({ maxAge: 2 * 60_000 }).catch(() => null);
      if (vivo && ultima) setPos(ultima);
      subPos = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 1 },
        (p) => {
          if (!vivo) return;
          setPos(p);
          if (!declinacionPuesta.current && BrujulaCamara) {
            BrujulaCamara.setUbicacion(p.coords.latitude, p.coords.longitude, p.coords.altitude ?? 0);
            declinacionPuesta.current = true;
          }
        },
      );
      if (!vivo) subPos.remove();
    })();

    const subRumbo = BrujulaCamara?.disponible()
      ? BrujulaCamara.addListener("onRumbo", (e) => {
          setRumbo(e.rumbo);
          setCalibrar(e.precision < 2);
        })
      : null;

    return () => {
      vivo = false;
      subPos?.remove();
      subRumbo?.remove();
    };
  }, [activo]);

  return { pos, rumbo, calibrar };
}

/** Lo que se ve en este instante, para quemarlo en la foto que se acaba de tomar. */
export const marcaDelMomento = (
  pos: Location.LocationObject | null,
  rumbo: number | null,
): MarcaGeo => ({
  latitud:   pos?.coords.latitude  ?? null,
  longitud:  pos?.coords.longitude ?? null,
  precision: pos?.coords.accuracy  ?? null,
  rumbo,
  fecha:     new Date().toISOString(),
  origen:    "camara",
  mapa:      miniMapaPara(pos?.coords.latitude ?? null, pos?.coords.longitude ?? null),
});

// ── Fotos de galería: lo que traiga el EXIF ────────────────────────────
// Android entrega el GPS del EXIF a veces como número y a veces como texto
// racional ("4/1,36/1,3512/100").
const aGrados = (v: any): number | null => {
  if (typeof v === "number" && isFinite(v)) return v;
  if (typeof v !== "string") return null;
  const partes = v.split(",").map((p) => {
    const [a, b] = p.split("/").map(Number);
    return b ? a / b : a;
  });
  if (partes.some((n) => !isFinite(n))) return null;
  const [g = 0, m = 0, s = 0] = partes;
  return g + m / 60 + s / 3600;
};

// "2026:12:14 19:57:52" → ISO
const fechaExif = (v: any): string | null => {
  if (typeof v !== "string") return null;
  const m = v.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  return isNaN(d.getTime()) ? null : d.toISOString();
};

export function marcaDesdeExif(exif: Record<string, any> | null | undefined): MarcaGeo {
  let lat = aGrados(exif?.GPSLatitude);
  let lon = aGrados(exif?.GPSLongitude);
  if (lat !== null && /S/i.test(String(exif?.GPSLatitudeRef ?? ""))) lat = -Math.abs(lat);
  if (lon !== null && /W/i.test(String(exif?.GPSLongitudeRef ?? ""))) lon = -Math.abs(lon);
  const valida = lat !== null && lon !== null && !(lat === 0 && lon === 0);
  const rumbo = aGrados(exif?.GPSImgDirection);
  return {
    latitud:   valida ? lat : null,
    longitud:  valida ? lon : null,
    precision: null,
    rumbo:     valida && rumbo !== null ? rumbo : null,
    fecha:     fechaExif(exif?.DateTimeOriginal ?? exif?.DateTime) ?? new Date().toISOString(),
    origen:    "galeria",
    // Solo si ese sitio ya está en caché (p. ej. la foto se tomó con la cámara del celular ahí mismo).
    mapa:      valida ? miniMapaPara(lat, lon) : null,
  };
}

/**
 * Marca para un video recién grabado con la cámara del sistema: la posición
 * actual (el gestor sigue en el sitio), el rumbo si la brújula está corriendo,
 * y la fecha de inicio de la grabación.
 */
export async function marcaParaVideo(duracionMs: number | null): Promise<MarcaGeo> {
  const inicio = new Date(Date.now() - (duracionMs ?? 0)).toISOString();
  let pos: Location.LocationObject | null = null;
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status === "granted") {
      pos = await Location.getLastKnownPositionAsync({ maxAge: 2 * 60_000 });
      if (!pos) {
        pos = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
          new Promise<null>((r) => setTimeout(() => r(null), 8000)),
        ]);
      }
    }
  } catch {
    pos = null;
  }
  return { ...marcaDelMomento(pos, BrujulaCamara?.rumboActual() ?? null), fecha: inicio };
}

/** Video de galería o Drive: sin GPS (no se lee la metadata del archivo). */
export const marcaVideoGaleria = (): MarcaGeo => ({ ...marcaDesdeExif(null), origen: "galeria" });

