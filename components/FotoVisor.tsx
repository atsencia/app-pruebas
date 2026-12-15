// Ver las fotos a pantalla completa antes de enviarlas: tal cual se van a
// subir (con la marca de agua ya quemada). Pellizcar o doble toque = zoom;
// con la foto sin zoom, deslizar a los lados cambia de foto.
import React, { useEffect, useState } from "react";
import { Modal, View, Text, Pressable, StyleSheet, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export interface FotoVisible { uri: string; descripcion?: string }

interface Props {
  fotos: FotoVisible[];
  indice: number | null;           // null = cerrado
  onCerrar: () => void;
  titulo?: string;
}

function FotoZoom({ uri, onSiguiente, onAnterior }: { uri: string; onSiguiente: () => void; onAnterior: () => void }) {
  const { width, height } = useWindowDimensions();
  const escala = useSharedValue(1);
  const escalaIni = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const xIni = useSharedValue(0);
  const yIni = useSharedValue(0);

  const reiniciar = () => {
    "worklet";
    escala.value = withTiming(1); x.value = withTiming(0); y.value = withTiming(0);
  };

  const pellizco = Gesture.Pinch()
    .onStart(() => { escalaIni.value = escala.value; })
    .onUpdate((e) => { escala.value = Math.min(Math.max(escalaIni.value * e.scale, 1), 6); })
    .onEnd(() => { if (escala.value < 1.05) reiniciar(); });

  const arrastre = Gesture.Pan()
    .onStart(() => { xIni.value = x.value; yIni.value = y.value; })
    .onUpdate((e) => {
      if (escala.value > 1) {
        const maxX = (width * (escala.value - 1)) / 2;
        const maxY = (height * (escala.value - 1)) / 2;
        x.value = Math.min(Math.max(xIni.value + e.translationX, -maxX), maxX);
        y.value = Math.min(Math.max(yIni.value + e.translationY, -maxY), maxY);
      }
    })
    .onEnd((e) => {
      if (escala.value > 1) return;
      if (e.translationX < -60) runOnJS(onSiguiente)();
      else if (e.translationX > 60) runOnJS(onAnterior)();
    });

  const dobleToque = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((e) => {
      if (escala.value > 1) { reiniciar(); return; }
      escala.value = withTiming(2.5);
      x.value = withTiming((width / 2 - e.x) * 1.5);
      y.value = withTiming((height / 2 - e.y) * 1.5);
    });

  const estilo = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: escala.value }],
  }));

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pellizco, arrastre, dobleToque)}>
      <Animated.Image source={{ uri }} resizeMode="contain" style={[{ width, height: "100%" }, estilo]} />
    </GestureDetector>
  );
}

export default function FotoVisor({ fotos, indice, onCerrar, titulo }: Props) {
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(indice ?? 0);
  useEffect(() => { if (indice !== null) setI(indice); }, [indice]);

  const total = fotos.length;
  const foto = fotos[Math.min(i, total - 1)];
  if (indice === null || !foto) return null;

  const siguiente = () => setI((n) => Math.min(n + 1, total - 1));
  const anterior = () => setI((n) => Math.max(n - 1, 0));

  return (
    <Modal visible animationType="fade" onRequestClose={onCerrar} statusBarTranslucent>
      <GestureHandlerRootView style={styles.root}>
        <View style={[styles.barra, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={onCerrar} hitSlop={12} accessibilityRole="button" accessibilityLabel="Cerrar">
            <Feather name="x" size={26} color="#fff" />
          </Pressable>
          <Text style={styles.titulo} numberOfLines={1}>
            {titulo ? `${titulo} · ` : ""}{i + 1} de {total}
          </Text>
          <View style={{ width: 26 }} />
        </View>

        {/* key: al cambiar de foto el zoom vuelve a 1 */}
        <View style={styles.centro}>
          <FotoZoom key={foto.uri} uri={foto.uri} onSiguiente={siguiente} onAnterior={anterior} />
        </View>

        <View style={[styles.pie, { paddingBottom: insets.bottom + 12 }]}>
          <Pressable onPress={anterior} disabled={i === 0} hitSlop={12} style={i === 0 && styles.apagado}
            accessibilityRole="button" accessibilityLabel="Foto anterior">
            <Feather name="chevron-left" size={30} color="#fff" />
          </Pressable>
          <Text style={styles.desc} numberOfLines={3}>
            {foto.descripcion?.trim() || "Sin descripción"}
          </Text>
          <Pressable onPress={siguiente} disabled={i >= total - 1} hitSlop={12} style={i >= total - 1 && styles.apagado}
            accessibilityRole="button" accessibilityLabel="Foto siguiente">
            <Feather name="chevron-right" size={30} color="#fff" />
          </Pressable>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  barra: {
    position: "absolute", top: 0, left: 0, right: 0, zIndex: 2,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 10, backgroundColor: "rgba(0,0,0,0.45)",
  },
  titulo: { color: "#fff", fontSize: 15, fontFamily: "Inter_500Medium", flex: 1, textAlign: "center" },
  centro: { flex: 1, overflow: "hidden" },
  pie: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingHorizontal: 12, paddingTop: 12, backgroundColor: "rgba(0,0,0,0.55)",
  },
  desc: { flex: 1, color: "#fff", fontSize: 14, textAlign: "center" },
  apagado: { opacity: 0.25 },
});
