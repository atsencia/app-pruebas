// components/VideoPreviewModal.tsx
// Reproduce un video del acta en pantalla completa para revisar cómo quedó
// (marca de agua incluida) antes de enviarlo.
import React from "react";
import { Modal, View, Pressable, StyleSheet, Text } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { Feather } from "@expo/vector-icons";

interface Props {
  uri: string | null;
  titulo?: string;
  onClose: () => void;
}

function Reproductor({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.play();
  });
  return (
    <VideoView
      player={player}
      style={styles.video}
      contentFit="contain"
      nativeControls
      allowsFullscreen={false}
    />
  );
}

export default function VideoPreviewModal({ uri, titulo, onClose }: Props) {
  return (
    <Modal
      visible={!!uri}
      animationType="fade"
      onRequestClose={onClose}
      supportedOrientations={["portrait", "landscape"]}
      statusBarTranslucent
    >
      <View style={styles.fondo}>
        {/* key: un reproductor nuevo por video, se libera al cerrar */}
        {uri && <Reproductor key={uri} uri={uri} />}
        <View style={styles.barra}>
          <Text style={styles.titulo} numberOfLines={1}>{titulo ?? ""}</Text>
          <Pressable
            onPress={onClose}
            style={styles.cerrar}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Cerrar video"
          >
            <Feather name="x" size={24} color="#fff" />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: "#000", justifyContent: "center" },
  video: { flex: 1 },
  barra: {
    position: "absolute",
    top: 36,
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  titulo: { flex: 1, color: "#fff", fontSize: 15, fontFamily: "Inter_500Medium" },
  cerrar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
  },
});
