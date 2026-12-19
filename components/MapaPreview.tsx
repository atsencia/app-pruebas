// components/MapaPreview.tsx
// Recuadro con el mapa del punto georreferenciado (teselas MapTiler que ya usa
// el mini mapa de la marca de agua), el lote del KMZ y un pin. Tocarlo abre el
// mapa para cambiar el punto.
import React, { useState } from "react";
import { View, Text, Image, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import Svg, { Circle, Polygon } from "react-native-svg";
import { Feather } from "@expo/vector-icons";
import { TAM_TESELA, MEDIA_VENTANA, aPixel } from "@/lib/teselas";
import { hayMiniMapa, miniMapaPara, useTeselas } from "@/lib/miniMapa";
import { predioEn } from "@/lib/predios";
import Colors from "@/constants/colors";

const C = Colors.light;
const ALTO = 190;
const ANCHO_MAX = 640;   // más ancho estira demasiado las teselas

interface Props {
  latitud: number;
  longitud: number;
  onPress?: () => void;
}

export default function MapaPreview({ latitud, longitud, onPress }: Props) {
  const [ancho, setAncho] = useState(0);
  useTeselas(latitud, longitud, hayMiniMapa);
  if (!hayMiniMapa) return null;

  const mapa = miniMapaPara(latitud, longitud);
  // El bloque 2×2 cubre ±MEDIA_VENTANA px alrededor del punto: el ancho del
  // recuadro equivale a 2·MEDIA_VENTANA (≈150 m), el alto a lo proporcional.
  const s = ancho / (2 * MEDIA_VENTANA);
  const lado = TAM_TESELA * s;
  const cx = ancho / 2, cy = ALTO / 2;
  const enRecuadro = (lat: number, lng: number) => {
    const { px, py } = aPixel(lat, lng, mapa!.z);
    return {
      x: (px - mapa!.x0 * TAM_TESELA - mapa!.bx) * s + cx,
      y: (py - mapa!.y0 * TAM_TESELA - mapa!.by) * s + cy,
    };
  };
  const lote = predioEn(latitud, longitud);
  const puntosLote = mapa && ancho > 0 && lote
    ? lote.anillo.map(([x, y]) => {
        const p = enRecuadro(y, x);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      }).join(" ")
    : null;

  return (
    <Pressable
      onPress={onPress}
      onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))}
      style={({ pressed }) => [styles.marco, pressed && { opacity: 0.85 }]}
      accessibilityRole="button"
      accessibilityLabel="Mapa de la ubicación guardada. Toca para cambiarla"
    >
      {mapa && ancho > 0 ? (
        <>
          {mapa.teselas.map((uri, i) => (
            <Image
              key={uri}
              source={{ uri }}
              fadeDuration={0}
              style={{
                position: "absolute", width: lado, height: lado,
                left: ((i % 2) * TAM_TESELA - mapa.bx) * s + cx,
                top: (Math.floor(i / 2) * TAM_TESELA - mapa.by) * s + cy,
              }}
            />
          ))}
          <Svg width={ancho} height={ALTO} style={StyleSheet.absoluteFill}>
            {puntosLote && (
              <Polygon points={puntosLote} fill="rgba(255,92,36,0.18)" stroke="#FF5C24" strokeWidth={3} />
            )}
            <Circle cx={cx} cy={cy} r={16} fill="rgba(228,0,43,0.18)" />
            <Circle cx={cx} cy={cy} r={8} fill="#E4002B" stroke="#fff" strokeWidth={3} />
          </Svg>
          <Text style={styles.atribucion}>© MapTiler © OpenStreetMap</Text>
          <View style={styles.editar}>
            <Feather name="edit-2" size={14} color={C.text} />
          </View>
        </>
      ) : (
        <View style={styles.cargando}>
          <ActivityIndicator size="small" color={C.primary} />
          <Text style={styles.cargandoTxt}>Cargando mapa… (necesita internet la primera vez)</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  marco: {
    height: ALTO,
    width: "100%",
    maxWidth: ANCHO_MAX,
    alignSelf: "center",
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#E9ECEF",
    borderWidth: 1,
    borderColor: C.border,
  },
  atribucion: {
    position: "absolute",
    right: 6,
    bottom: 4,
    fontSize: 10,
    color: "#333",
    backgroundColor: "rgba(255,255,255,0.75)",
    paddingHorizontal: 4,
    borderRadius: 4,
    overflow: "hidden",
  },
  editar: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.92)",
    justifyContent: "center",
    alignItems: "center",
  },
  cargando: { flex: 1, justifyContent: "center", alignItems: "center", gap: 8, padding: 12 },
  cargandoTxt: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, textAlign: "center" },
});
