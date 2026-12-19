// Renderiza la marca de agua (la misma de las fotos) como PNG transparente
// del tamaño exacto del video. El módulo nativo MarcaVideo lo quema después
// sobre todos los cuadros.
import React, { useCallback, useRef } from "react";
import { View, StyleSheet } from "react-native";
import ViewShot from "react-native-view-shot";
import MarcaAgua from "./MarcaAgua";
import { MarcaGeo } from "@/lib/geoMarca";

interface Props {
  ancho: number;
  alto: number;
  marca: MarcaGeo;
  onCapture: (pngUri: string | null) => void;
}

export default function MarcaVideoProcessor({ ancho, alto, marca, onCapture }: Props) {
  const shotRef = useRef<ViewShot>(null);
  const hecho = useRef(false);

  const capturar = useCallback(async () => {
    if (hecho.current) return;
    hecho.current = true;
    try {
      onCapture((await shotRef.current?.capture?.()) ?? null);
    } catch (e) {
      console.warn("MarcaVideoProcessor:", e);
      onCapture(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Logos y teselas del mini mapa son imágenes: se espera a que carguen (o 3 s).
  const listo = useCallback(() => {
    setTimeout(capturar, 400);
    setTimeout(capturar, 3000);
  }, [capturar]);

  return (
    <ViewShot
      ref={shotRef}
      style={[styles.offscreen, { width: ancho, height: alto }]}
      // PNG con fondo transparente, en píxeles reales (no dp × densidad).
      options={{ format: "png", width: ancho, height: alto }}
    >
      <View style={{ width: ancho, height: alto, backgroundColor: "transparent" }}>
        <MarcaAgua marca={marca} escala={Math.min(ancho, alto) / 1080} onMapaListo={listo} />
      </View>
    </ViewShot>
  );
}

const styles = StyleSheet.create({
  offscreen: { position: "absolute", top: -9999, left: -9999 },
});
