import React, { useEffect, useRef, useState } from "react";
import { View, Image, StyleSheet } from "react-native";
import ViewShot from "react-native-view-shot";
import MarcaAgua from "./MarcaAgua";
import { MarcaGeo } from "@/lib/geoMarca";

interface Props {
  photoUri: string;
  // Dónde/cuándo/hacia dónde se tomó (de la cámara o del EXIF de la galería).
  marca: MarcaGeo;
  onCapture: (uri: string) => void;
}

// El lienzo toma la proporción real de la foto (vertical u horizontal) con su
// lado largo en LADO_LARGO px. Así la foto no se recorta y la marca queda
// siempre en la misma esquina de la foto, sin importar cómo se sostuvo el
// celular. Una foto vertical 3:4 da 1080×1440, igual que antes.
// Ojo: el lienzo se mide en dp; el tamaño final en píxeles lo fija `options`
// del ViewShot (ver abajo).
const LADO_LARGO = 1440;
const TAM_POR_DEFECTO = { ancho: 1080, alto: 1440 };

const calcularTamano = (w: number, h: number) => {
  if (!w || !h) return TAM_POR_DEFECTO;
  const escala = LADO_LARGO / Math.max(w, h);
  return { ancho: Math.round(w * escala), alto: Math.round(h * escala) };
};

export default function WatermarkProcessor({ photoUri, marca, onCapture }: Props) {
  const shotRef = useRef<ViewShot>(null);
  const layoutDone = useRef(false);
  const imageDone  = useRef(false);
  const mapaDone   = useRef(false);
  const capturada  = useRef(false);

  // Tamaño real de la foto (con su orientación) antes de armar el lienzo.
  const [tam, setTam] = useState<{ ancho: number; alto: number } | null>(null);
  useEffect(() => {
    let vivo = true;
    Image.getSize(
      photoUri,
      (w, h) => { if (vivo) setTam(calcularTamano(w, h)); },
      () => { if (vivo) setTam(TAM_POR_DEFECTO); },
    );
    return () => { vivo = false; };
  }, [photoUri]);

  // ✅ Captura solo cuando AMBOS están listos
  const intentarCaptura = async (forzar = false) => {
    if (capturada.current) return;
    if (!layoutDone.current || !imageDone.current) return;
    // Si las teselas del mini mapa no cargan, igual se captura (sin bloquear la foto).
    if (!mapaDone.current && !forzar) return;
    capturada.current = true;
    try {
      const uri = await shotRef.current?.capture?.();
      if (uri) onCapture(uri);
    } catch (e) {
      console.warn("WatermarkProcessor error:", e);
      onCapture(photoUri);
    }
  };

  const handleLayout = () => {
    layoutDone.current = true;
  };

  const handleImageLoad = () => {
    imageDone.current = true;
    setTimeout(() => intentarCaptura(), 400); // espera que renderice
    setTimeout(() => intentarCaptura(true), 3000);
  };

  const handleMapaListo = React.useCallback(() => {
    mapaDone.current = true;
    if (imageDone.current) setTimeout(() => intentarCaptura(), 250);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!tam) return null;

  return (
    <ViewShot
      ref={shotRef}
      style={[styles.offscreen, { width: tam.ancho, height: tam.alto }]}
      // width/height fijan el tamaño del JPG en píxeles reales. Sin ellos
      // ViewShot captura el lienzo (que mide en dp) × la densidad de pantalla:
      // en un celular de densidad ~3 cada foto salía de ~3240×4320 (varios MB)
      // en vez de 1080×1440, y eso es lo que hacía lenta la subida con datos.
      options={{ format: "jpg", quality: 0.85, width: tam.ancho, height: tam.alto }}
    >
      <View onLayout={handleLayout} style={{ width: tam.ancho, height: tam.alto }}>
        <Image
          source={{ uri: photoUri }}
          style={styles.photo}
          resizeMode="cover"
          onLoad={handleImageLoad}
        />

        {/* La escala toma el lado corto: en vertical (1080 de ancho) es 1; en
            horizontal (1440×1080) también, y la marca no queda gigante. */}
        <MarcaAgua marca={marca} escala={Math.min(tam.ancho, tam.alto) / 1080} onMapaListo={handleMapaListo} />
      </View>
    </ViewShot>
  );
}

const styles = StyleSheet.create({
  // Fuera de pantalla pero con dimensiones reales (el tamaño lo pone el render)
  offscreen: {
    position: "absolute",
    top: -9999,
    left: -9999,
  },
  photo: { width: "100%", height: "100%" },

});
