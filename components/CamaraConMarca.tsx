// Cámara dentro del app con la marca de agua en vivo (brújula, coordenadas,
// fecha y logos). Al disparar se congela lo que se ve en ese instante y se
// entrega junto con la foto; WatermarkProcessor lo quema igual en la imagen.
//
// Se queda abierta para tomar varias seguidas; "Listo" la cierra.
//
// modo "video" (dic 2026): graba con la marca en vivo encima (antes se abría
// la cámara del sistema y no se veía). Al terminar entrega el video y la
// marca del inicio; MarcaVideo la quema después en todos los cuadros.
import React, { useEffect, useRef, useState } from "react";
import {
  Modal, View, Text, Pressable, StyleSheet, ActivityIndicator, useWindowDimensions, Image,
} from "react-native";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MarcaAgua from "./MarcaAgua";
import { MarcaGeo, marcaDelMomento, useGeoBrujula } from "@/lib/geoMarca";
import { useTeselas } from "@/lib/miniMapa";

interface Props {
  visible: boolean;
  /** Cuántas fotos más caben (undefined = sin límite). */
  restantes?: number;
  onFoto?: (uri: string, marca: MarcaGeo) => void;
  onCerrar: () => void;
  modo?: "foto" | "video";
  /** modo video: el video grabado, la marca del momento en que empezó y su duración. */
  onVideo?: (uri: string, marca: MarcaGeo, duracionMs: number) => void;
}

const MAX_SEGUNDOS_VIDEO = 300;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function CamaraConMarca({ visible, restantes, onFoto, onCerrar, modo = "foto", onVideo }: Props) {
  const esVideo = modo === "video";
  const [permiso, pedirPermiso] = useCameraPermissions();
  const [permisoMic, pedirPermisoMic] = useMicrophonePermissions();
  const [grabando, setGrabando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  // Sin permiso de micrófono se graba sin audio en vez de no grabar.
  useEffect(() => {
    if (visible && esVideo && permisoMic && !permisoMic.granted && permisoMic.canAskAgain) pedirPermisoMic();
  }, [visible, esVideo, permisoMic, pedirPermisoMic]);
  useEffect(() => {
    if (!grabando) return;
    setSegundos(0);
    const t0 = Date.now();
    const id = setInterval(() => setSegundos(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(id);
  }, [grabando]);
  const camRef = useRef<CameraView>(null);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { pos, rumbo, calibrar } = useGeoBrujula(visible);
  // Mini mapa: baja las teselas de donde está el gestor mientras la cámara está abierta.
  useTeselas(pos?.coords.latitude ?? null, pos?.coords.longitude ?? null, visible);
  const [disparando, setDisparando] = useState(false);
  const [tomadas, setTomadas] = useState<string[]>([]);
  const [linterna, setLinterna] = useState(false);

  // Vista previa en 3:4 (foto) o 16:9 (video), igual que el archivo final:
  // así la marca queda en el mismo sitio que en la imagen o el video.
  // Cabe en el espacio entre las barras: en tablets (o pantallas bajas) el
  // 16:9 vertical a todo el ancho se salía y la marca quedaba fuera de vista.
  const [altoDisp, setAltoDisp] = useState(0);
  const proporcion = esVideo ? 16 / 9 : 4 / 3;
  const anchoPrev = altoDisp > 0 ? Math.min(width, Math.floor(altoDisp / proporcion)) : width;
  const altoPrev = Math.round(anchoPrev * proporcion);
  const sinCupo = restantes !== undefined && tomadas.length >= restantes;

  const cerrar = () => {
    if (grabando) camRef.current?.stopRecording();
    setTomadas([]);
    setLinterna(false);
    onCerrar();
  };

  const disparar = async () => {
    if (disparando || !camRef.current || sinCupo) return;
    setDisparando(true);
    const marca = marcaDelMomento(pos, rumbo); // lo que se ve AL disparar
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const foto = await camRef.current.takePictureAsync({ quality: 0.8, skipProcessing: false });
      if (foto?.uri) {
        setTomadas((t) => [...t, foto.uri]);
        onFoto?.(foto.uri, marca);
      }
    } catch (e) {
      console.warn("CamaraConMarca:", e);
    } finally {
      setDisparando(false);
    }
  };

  // Primer toque empieza, segundo toque para. La promesa de recordAsync se
  // resuelve al parar (o al llegar al máximo).
  const grabar = async () => {
    if (!camRef.current) return;
    if (grabando) { camRef.current.stopRecording(); return; }
    const marca = marcaDelMomento(pos, rumbo);
    const t0 = Date.now();
    setGrabando(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const video = await camRef.current.recordAsync({ maxDuration: MAX_SEGUNDOS_VIDEO });
      if (video?.uri) {
        onVideo?.(video.uri, marca, Date.now() - t0);
        setLinterna(false);
        onCerrar();
      }
    } catch (e) {
      console.warn("CamaraConMarca (video):", e);
    } finally {
      setGrabando(false);
    }
  };

  const contenido = () => {
    if (!permiso) return <ActivityIndicator color="#fff" />;
    if (!permiso.granted) {
      return (
        <View style={styles.sinPermiso}>
          <Feather name="camera-off" size={32} color="#fff" />
          <Text style={styles.sinPermisoTxt}>Se necesita permiso para usar la cámara.</Text>
          <Pressable style={styles.btnPermiso} onPress={pedirPermiso}>
            <Text style={styles.btnPermisoTxt}>Dar permiso</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <View style={{ width: anchoPrev, height: altoPrev, overflow: "hidden" }}>
        <CameraView
          ref={camRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          ratio={esVideo ? "16:9" : "4:3"}
          mode={esVideo ? "video" : "picture"}
          videoQuality="1080p"
          mute={esVideo && !permisoMic?.granted}
          enableTorch={linterna}
          animateShutter={!esVideo}
        />
        <MarcaAgua
          marca={marcaDelMomento(pos, rumbo)}
          escala={anchoPrev / 1080}
          avisoCalibrar={calibrar}
        />
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={cerrar} statusBarTranslucent>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.barraSup}>
          <Pressable onPress={cerrar} hitSlop={12} accessibilityRole="button" accessibilityLabel="Cerrar cámara">
            <Feather name="x" size={26} color="#fff" />
          </Pressable>
          <Text style={[styles.contador, grabando && styles.grabandoTxt]}>
            {esVideo ? (grabando ? `● ${mmss(segundos)} / ${mmss(MAX_SEGUNDOS_VIDEO)}` : "Video") : null}
            {!esVideo && tomadas.length > 0 ? `${tomadas.length} foto${tomadas.length === 1 ? "" : "s"}` : ""}
            {!esVideo && restantes !== undefined ? `  (máx. ${restantes})` : ""}
          </Text>
          <Pressable onPress={() => setLinterna((l) => !l)} hitSlop={12}
            accessibilityRole="button" accessibilityLabel={linterna ? "Apagar linterna" : "Encender linterna"}>
            <Feather name={linterna ? "zap" : "zap-off"} size={22} color="#fff" />
          </Pressable>
        </View>

        <View style={styles.centro} onLayout={(e) => setAltoDisp(e.nativeEvent.layout.height)}>
          {contenido()}
        </View>

        <View style={[styles.barraInf, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.lado}>
            {tomadas.length > 0 && (
              <Image source={{ uri: tomadas[tomadas.length - 1] }} style={styles.miniatura} />
            )}
          </View>
          {esVideo ? (
            <Pressable
              onPress={grabar}
              disabled={!permiso?.granted}
              style={({ pressed }) => [styles.obturador, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel={grabando ? "Detener grabación" : "Grabar video"}
            >
              <View style={grabando ? styles.detenerIn : styles.grabarIn} />
            </Pressable>
          ) : (
            <Pressable
              onPress={disparar}
              disabled={disparando || sinCupo || !permiso?.granted}
              style={({ pressed }) => [styles.obturador, (pressed || disparando) && { opacity: 0.6 }, sinCupo && { opacity: 0.3 }]}
              accessibilityRole="button"
              accessibilityLabel="Tomar foto"
            >
              <View style={styles.obturadorIn} />
            </Pressable>
          )}
          <View style={styles.lado}>
            {!esVideo && (
              <Pressable onPress={cerrar} style={styles.btnListo} accessibilityRole="button">
                <Text style={styles.btnListoTxt}>Listo</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  barraSup: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 18, paddingVertical: 12,
  },
  contador: { color: "#fff", fontSize: 14, fontFamily: "Inter_500Medium" },
  centro: { flex: 1, justifyContent: "center", alignItems: "center" },
  barraInf: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 24, paddingTop: 16,
  },
  lado: { width: 76, alignItems: "center" },
  miniatura: { width: 52, height: 52, borderRadius: 8, borderWidth: 2, borderColor: "#fff" },
  obturador: {
    width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: "#fff",
    alignItems: "center", justifyContent: "center",
  },
  obturadorIn: { width: 60, height: 60, borderRadius: 30, backgroundColor: "#fff" },
  grabarIn: { width: 60, height: 60, borderRadius: 30, backgroundColor: "#E5322D" },
  detenerIn: { width: 30, height: 30, borderRadius: 6, backgroundColor: "#E5322D" },
  grabandoTxt: { color: "#FF6B66" },
  btnListo: { backgroundColor: "#BAF486", paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  btnListoTxt: { color: "#161616", fontSize: 15, fontFamily: "Inter_600SemiBold" },
  sinPermiso: { alignItems: "center", gap: 14, padding: 32 },
  sinPermisoTxt: { color: "#fff", fontSize: 15, textAlign: "center" },
  btnPermiso: { backgroundColor: "#fff", paddingHorizontal: 20, paddingVertical: 12, borderRadius: 999 },
  btnPermisoTxt: { color: "#161616", fontFamily: "Inter_600SemiBold" },
});
