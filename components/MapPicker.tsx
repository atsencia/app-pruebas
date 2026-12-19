import React, { useRef, useState } from "react";
import {
  View, Text, StyleSheet,
  Modal, TouchableOpacity, Platform, ActivityIndicator,
} from "react-native";
import * as Location from "expo-location";
import { predioEn, etiquetaPredio, PREDIOS_MAPA_JSON } from "@/lib/predios";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import NativeOsmMap from "./MapPicker_OFF/NativeOsmMap";
import MapaPreview from "./MapaPreview";
import { StatusBar } from "react-native"; // agregar al import


const C = Colors.light;

interface Props {
  latitud: number | null;
  longitud: number | null;
  onLocationChange: (lat: number, lng: number) => void;
}

export default function MapPicker({ latitud, longitud, onLocationChange }: Props) {
  const [modalVisible, setModalVisible] = useState(false);
  const [pendingCoords, setPendingCoords] = useState<{ lat: number; lng: number } | null>(null);
  // Hacia dónde mover el mapa: solo al abrir y cuando llega el GPS. Antes se le
  // pasaba el punto tocado y el mapa se recentraba con cada toque.
  const [centro, setCentro] = useState<{ lat: number; lng: number } | undefined>(undefined);
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [avisoGps, setAvisoGps] = useState<string | null>(null);
  // Si el gestor ya tocó el mapa, el GPS que llegue tarde no le mueve el punto.
  const tocado = useRef(false);
  const apertura = useRef(0);

  // Sin punto guardado: se marca de una vez dónde está el gestor (como en la
  // foto). Con "Confirmar" queda guardado; si el GPS se equivoca, se toca el
  // mapa para corregirlo.
  const ubicarConGps = async () => {
    const yo = ++apertura.current;
    setBuscandoGps(true);
    setAvisoGps(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") { setAvisoGps("Sin permiso de ubicación: toca el mapa para marcar el punto."); return; }
      const poner = (lat: number, lng: number) => {
        if (yo !== apertura.current || tocado.current) return;
        setPendingCoords({ lat, lng });
        setCentro({ lat, lng });
      };
      // La última conocida sale al instante; luego se afina con una lectura nueva.
      const ultima = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
      if (ultima) poner(ultima.coords.latitude, ultima.coords.longitude);
      const actual = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      poner(actual.coords.latitude, actual.coords.longitude);
      if (actual.coords.accuracy && actual.coords.accuracy > 30 && yo === apertura.current && !tocado.current) {
        setAvisoGps(`GPS con precisión de ±${Math.round(actual.coords.accuracy)} m: revisa que el punto esté en el predio.`);
      }
    } catch {
      if (yo === apertura.current) setAvisoGps("No se pudo leer el GPS: toca el mapa para marcar el punto.");
    } finally {
      if (yo === apertura.current) setBuscandoGps(false);
    }
  };

  const handleConfirm = () => {
    if (pendingCoords) {
      onLocationChange(pendingCoords.lat, pendingCoords.lng);
    }
    setModalVisible(false);
  };

  const handleOpen = () => {
    tocado.current = false;
    setAvisoGps(null);
    const guardado = latitud !== null && longitud !== null ? { lat: latitud, lng: longitud } : null;
    setPendingCoords(guardado);
    setCentro(guardado ?? undefined);
    setModalVisible(true);
    if (!guardado) ubicarConGps();
    else { apertura.current++; setBuscandoGps(false); }
  };

  const cerrar = () => { apertura.current++; setModalVisible(false); };

  const displayCoords = pendingCoords ?? (
    latitud !== null && longitud !== null ? { lat: latitud, lng: longitud } : null
  );
  const predio = displayCoords ? predioEn(displayCoords.lat, displayCoords.lng) : null;
  const predioGuardado = latitud !== null && longitud !== null ? predioEn(latitud, longitud) : null;

  return (
    <View style={styles.container}>

      {/* Botón trigger */}
      <TouchableOpacity style={styles.triggerButton} onPress={handleOpen}>
        <Feather name="map-pin" size={16} color={C.primary} />
        <Text style={styles.triggerText}>
          {latitud !== null && longitud !== null
            ? "Cambiar ubicación"
            : "Seleccionar en mapa"}
        </Text>
        <Feather name="chevron-right" size={16} color={C.textSecondary} />
      </TouchableOpacity>

      {/* Recuadro con el mapa del punto guardado */}
      {latitud !== null && longitud !== null && (
        <MapaPreview latitud={latitud} longitud={longitud} onPress={handleOpen} />
      )}

      {/* Coordenadas actuales (cuando ya hay una seleccionada) */}
      {latitud !== null && longitud !== null && (
        <View style={styles.coordsBox}>
          <View style={styles.coordItem}>
            <Text style={styles.coordLabel}>Latitud</Text>
            <Text style={styles.coordValue}>{latitud.toFixed(6)}</Text>
          </View>
          <View style={styles.coordDivider} />
          <View style={styles.coordItem}>
            <Text style={styles.coordLabel}>Longitud</Text>
            <Text style={styles.coordValue}>{longitud.toFixed(6)}</Text>
          </View>
        </View>
      )}

      {predioGuardado && (
        <Text style={styles.predioGuardado}>
          {etiquetaPredio(predioGuardado)} · {predioGuardado.dir}
        </Text>
      )}

      {/* Modal con el mapa */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"   // iOS: sheet desde abajo
        statusBarTranslucent={false} 
        onRequestClose={cerrar}
      >
        <View style={styles.modalContainer}>

          {/* Header */}
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={cerrar} style={styles.headerBtn}>
              <Feather name="x" size={20} color={C.textSecondary} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Seleccionar ubicación</Text>
            <TouchableOpacity
              onPress={handleConfirm}
              style={[styles.headerBtn, styles.confirmBtn, !displayCoords && styles.confirmBtnDisabled]}
              disabled={!displayCoords}
            >
              <Text style={[styles.confirmText, !displayCoords && styles.confirmTextDisabled]}>
                Confirmar
              </Text>
            </TouchableOpacity>
          </View>

          {/* Hint */}
          <View style={styles.hintBar}>
            <Feather name="info" size={13} color={C.textSecondary} />
            <Text style={styles.hintText}>
              {buscandoGps ? "Buscando tu ubicación…"
                : pendingCoords ? "Toca el mapa para corregir el punto, luego Confirmar"
                : "Toca el mapa para colocar el marcador"}
            </Text>
            {buscandoGps && <ActivityIndicator size="small" color={C.primary} />}
          </View>
          {avisoGps && (
            <View style={[styles.hintBar, styles.avisoBar]}>
              <Feather name="alert-triangle" size={13} color="#9A6700" />
              <Text style={[styles.hintText, { color: "#9A6700" }]}>{avisoGps}</Text>
            </View>
          )}

          {/* Mapa nativo — ocupa todo el espacio restante */}
          <NativeOsmMap
  style={styles.fullMap}
  initialLocation={centro}
  lotes={PREDIOS_MAPA_JSON}
  loteActivo={predio?.id ?? -1}
  onOsmLocationSelected={(e) => {
    const { lat, lng } = e.nativeEvent;
    tocado.current = true;
    setAvisoGps(null);
    setPendingCoords({ lat, lng });
  }}
/>

          {/* Preview de coordenadas dentro del modal */}
          {displayCoords && (
            <View style={styles.floatingCoords}>
              {predio ? (
                <>
                  <Text style={styles.floatingTitulo}>{etiquetaPredio(predio)}</Text>
                  <Text style={styles.floatingText}>
                    {predio.dir}{predio.edificio ? ` · ${predio.edificio}` : ""}
                  </Text>
                  <Text style={styles.floatingSub}>
                    {predio.barrio} · Cuadrilla {predio.cuadrilla}
                    {predio.unidades > 1 ? ` · ${predio.unidades} predios catastrales` : ""}
                  </Text>
                </>
              ) : (
                <Text style={styles.floatingSub}>Fuera de los lotes del proyecto</Text>
              )}
              <View style={styles.floatingFila}>
                <Feather name="map-pin" size={12} color={C.primary} />
                <Text style={styles.floatingSub}>
                  {displayCoords.lat.toFixed(6)}, {displayCoords.lng.toFixed(6)}
                </Text>
              </View>
            </View>
          )}

        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },

  /* Trigger */
  triggerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#EFF3F8",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  triggerText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },

  /* Coords inline */
  coordsBox: {
    flexDirection: "row",
    backgroundColor: "#EFF3F8",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  coordItem: { flex: 1, alignItems: "center", gap: 2 },
  coordLabel: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  coordValue: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.primary,
  },
  coordDivider: { width: 1, height: 32, backgroundColor: C.border },

  /* Modal */
 modalContainer: {
  flex: 1,
  backgroundColor: "#fff",
  paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
},
modalHeader: {
  flexDirection: "row",
  alignItems: "center",
  paddingHorizontal: 16,
  paddingVertical: 12,
  paddingTop: Platform.OS === "ios" ? 16 : 12,  // extra en iOS si falla SafeArea
  borderBottomWidth: 1,
  borderBottomColor: "#E8ECF0",
  backgroundColor: "#fff",
  zIndex: 10,  // asegura que quede encima del mapa
},
  modalTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  headerBtn: {
    padding: 6,
    minWidth: 70,
    alignItems: "center",
  },
  confirmBtn: {
    backgroundColor: C.primary + "18",
    borderRadius: 8,
  },
  confirmBtnDisabled: {
    backgroundColor: "transparent",
  },
  confirmText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.primary,
  },
  confirmTextDisabled: {
    color: C.textSecondary,
  },

  /* Hint bar */
  hintBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#F8F9FB",
    borderBottomWidth: 1,
    borderBottomColor: "#E8ECF0",
  },
  hintText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },

  /* Mapa fullscreen dentro del modal */
  fullMap: {
    flex: 1,
    width: "100%",
  },

  /* Coordenadas flotantes sobre el mapa */
  predioGuardado: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.text,
    textAlign: "center",
  },
  avisoBar: { backgroundColor: "#FFF8E1" },
  floatingTitulo: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.text, textAlign: "center" },
  floatingSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, textAlign: "center" },
  floatingFila: { flexDirection: "row", alignItems: "center", gap: 4, justifyContent: "center" },
  floatingCoords: {
    alignItems: "center",
    gap: 3,
    position: "absolute",
    bottom: 32,
    left: 16,
    right: 16,
    backgroundColor: "rgba(255,255,255,0.95)",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  floatingText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
});