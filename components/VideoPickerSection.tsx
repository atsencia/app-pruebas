// components/VideoPickerSection.tsx
import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
  Platform,
  ActivityIndicator,
  Image,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { moverAMedios, esTemporalApp } from "@/services/medios";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { Video as VideoCompressor } from "react-native-compressor";
import Colors from "@/constants/colors";
import MarcaVideo from "@/modules/marca-video";
import MarcaVideoProcessor from "./MarcaVideoProcessor";
import VideoPreviewModal from "./VideoPreviewModal";
import { MarcaGeo, marcaParaVideo, marcaVideoGaleria } from "@/lib/geoMarca";

const C = Colors.light;

// Copia el video al directorio cache de la app antes de exponer su uri al
// resto del flujo (compresión + FTPClient). Evita que expo-file-system
// tenga que leer directo desde content://, que en Android 13+ puede
// disparar permisos extra o simplemente no ser legible por VideoCompressor.
async function copiarAlCache(uri: string): Promise<string> {
  if (!uri.startsWith("content://")) return uri;

  const ext     = uri.split(".").pop()?.split("?")[0] ?? "mp4";
  const nombre  = `video_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
  const destino = `${FileSystem.cacheDirectory}${nombre}`;

  await FileSystem.copyAsync({ from: uri, to: destino });
  return destino;
}

export interface VideoItem {
  uri: string;
  thumbnail: string | null;
  duration: number | null;
  filename: string;
  // true mientras se está comprimiendo (y marcando) antes de subir. Si
  // algo falla, se sube el archivo sin bloquear nada.
  procesando?: boolean;
}

interface Props {
  videos: VideoItem[];
  onVideosChange: (videos: VideoItem[]) => void;
  /** Si viene, "Ver video" abre la vista previa del acta (WebView) en vez del
   *  reproductor propio (expo-video se caía en 1.0.10 por media3 mezclado). */
  onVerVideo?: (video: VideoItem) => void;
}

// JPEG del primer cuadro en la caché (se puede regenerar si Android la vacía).
async function miniaturaDe(uri: string): Promise<string | null> {
  if (!MarcaVideo?.miniatura || !uri.startsWith("file://")) return null;
  try {
    const nombre = (uri.split("/").pop() ?? "video").replace(/\.[^.]+$/, "");
    return await MarcaVideo.miniatura(uri, `${FileSystem.cacheDirectory}miniaturas/${nombre}.jpg`);
  } catch (e: any) {
    console.warn("[VideoPicker] Sin miniatura:", e?.message);
    return null;
  }
}

function formatDuration(ms: number | null): string {
  if (!ms) return "";
  const secs = Math.round(ms / 1000);
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function VideoPickerSection({ videos, onVideosChange, onVerVideo }: Props) {
  const [cameraPermission, requestCameraPermission] = ImagePicker.useCameraPermissions();
  const [mediaPermission, requestMediaPermission] = ImagePicker.useMediaLibraryPermissions();

  // Siempre refleja el último `videos` recibido por props, para poder
  // actualizar un ítem puntual cuando termina su compresión en segundo
  // plano sin depender de un closure viejo de la lista.
  const videosRef = React.useRef(videos);
  React.useEffect(() => { videosRef.current = videos; }, [videos]);

  const [viendo, setViendo] = React.useState<VideoItem | null>(null);
  const [miniaturaRota, setMiniaturaRota] = React.useState<Record<string, boolean>>({});

  // Videos locales que llegaron sin miniatura (borradores viejos, o se vació
  // la caché): se genera una vez por uri.
  const intentadas = React.useRef(new Set<string>());
  React.useEffect(() => {
    videos.forEach((v) => {
      if (v.procesando || (v.thumbnail && !miniaturaRota[v.uri]) || intentadas.current.has(v.uri)) return;
      intentadas.current.add(v.uri);
      miniaturaDe(v.uri).then((t) => {
        if (!t) return;
        setMiniaturaRota((m) => ({ ...m, [v.uri]: false }));
        onVideosChange(videosRef.current.map((x) => (x.uri === v.uri ? { ...x, thumbnail: t } : x)));
      });
    });
  }, [videos, miniaturaRota, onVideosChange]);

  // Marca de agua (dic 2026): se renderiza un PNG del tamaño del video, uno a
  // la vez, y el módulo nativo lo quema en todos los cuadros.
  const [pedidoMarca, setPedidoMarca] = React.useState<{
    id: number; ancho: number; alto: number; marca: MarcaGeo; listo: (png: string | null) => void;
  } | null>(null);
  const idMarca = React.useRef(0);
  const colaMarca = React.useRef<Promise<unknown>>(Promise.resolve());
  const pngDeMarca = (ancho: number, alto: number, marca: MarcaGeo) => {
    const tarea = colaMarca.current.then(() => new Promise<string | null>((resolve) => {
      setPedidoMarca({ id: ++idMarca.current, ancho, alto, marca, listo: (png) => { setPedidoMarca(null); resolve(png); } });
    }));
    colaMarca.current = tarea.catch(() => {});
    return tarea;
  };

  // Devuelve el video con la marca quemada, o el mismo si no se pudo.
  const marcarVideo = async (uri: string, marca: MarcaGeo): Promise<string> => {
    if (!MarcaVideo) return uri;
    let png: string | null = null;
    try {
      const d = await MarcaVideo.dimensiones(uri);
      if (!d.ancho || !d.alto) return uri;
      png = await pngDeMarca(d.ancho, d.alto, marca);
      if (!png) return uri;
      const salida = uri.replace(/(\.[^./]+)?$/, `_marca.mp4`);
      const marcado = await MarcaVideo.quemar(uri, png, salida);
      if (esTemporalApp(uri)) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
      return marcado;
    } catch (e: any) {
      console.warn("[VideoPicker] No se pudo poner la marca de agua:", e?.message);
      return uri;
    } finally {
      if (png) FileSystem.deleteAsync(png, { idempotent: true }).catch(() => {});
    }
  };

  // Comprime un video recién agregado y reemplaza su uri original por
  // la versión comprimida. Un video de varios minutos sin comprimir
  // puede pesar cientos de MB a GB, lo que hace la subida por FTP
  // muchísimo más lenta y propensa a que el SO mate la app a mitad de
  // camino. Si la compresión falla (formato raro, dispositivo viejo),
  // no se bloquea nada: se sube el archivo original.
  const comprimirYReemplazar = async (uriOriginal: string, marca: MarcaGeo) => {
    try {
      const uriComprimido = await VideoCompressor.compress(
        uriOriginal,
        {
          compressionMethod: "auto",
          // Más agresivo que el default (maxSize 640 sin límite de bitrate):
          // estos son videos de inspección/documentación, no necesitan
          // calidad de cámara. maxSize 480 + techo de bitrate reducen
          // bastante el peso final, lo que achica el tiempo de subida
          // por FTP — el cuello de botella real con videos largos.
          // Lado largo 854 = 480p (antes 480 de lado largo, ~270×480): con
          // menos resolución la marca de agua no se alcanzaba a leer.
          maxSize: 854,
          bitrate: 1_500_000, // ~1.5 Mbps
        },
      );
      // El comprimido sale en la caché: se pasa a medios/ (Android no lo vacía).
      const comprimido = await moverAMedios(uriComprimido);
      if (comprimido !== uriOriginal && esTemporalApp(uriOriginal)) {
        await FileSystem.deleteAsync(uriOriginal, { idempotent: true }).catch(() => {});
      }
      const fijo = await marcarVideo(comprimido, marca);
      const thumbnail = await miniaturaDe(fijo);
      intentadas.current.add(fijo);
      const actualizados = videosRef.current.map((v) =>
        v.uri === uriOriginal ? { ...v, uri: fijo, thumbnail, procesando: false } : v
      );
      onVideosChange(actualizados);
    } catch (e: any) {
      console.warn("[VideoPicker] Compresión falló, se sube el original:", e?.message);
      const fijo = await marcarVideo(await moverAMedios(uriOriginal), marca);
      const thumbnail = await miniaturaDe(fijo);
      intentadas.current.add(fijo);
      const actualizados = videosRef.current.map((v) =>
        v.uri === uriOriginal ? { ...v, uri: fijo, thumbnail, procesando: false } : v
      );
      onVideosChange(actualizados);
    }
  };

  const pickFromGallery = async () => {
    if (Platform.OS !== "web" && !mediaPermission?.granted) {
      const r = await requestMediaPermission();
      if (!r.granted) {
        Alert.alert("Permiso requerido", "Se necesita acceso a la galería.");
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,   // ← Versión compatible
      allowsMultipleSelection: true,
      quality: 1,
    });

    if (!result.canceled && result.assets?.length > 0) {
      const nuevos = result.assets.map((asset) => ({
        uri: asset.uri,
        thumbnail: null,
        duration: asset.duration ?? null,
        filename: asset.fileName ?? `video_${Date.now()}.mp4`,
        procesando: true,
      }));

      onVideosChange([...videos, ...nuevos]);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      nuevos.forEach((v) => comprimirYReemplazar(v.uri, marcaVideoGaleria()));
    }
  };

  const pickFromCamera = async () => {
    if (!cameraPermission?.granted) {
      const r = await requestCameraPermission();
      if (!r.granted) {
        Alert.alert("Permiso requerido", "Se necesita la cámara.");
        return;
      }
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      allowsEditing: false,
      quality: 0.8,
      videoMaxDuration: 300,
    });

    if (!result.canceled && result.assets?.[0]) {
      const asset = result.assets[0];
      const nuevo: VideoItem = {
        uri: asset.uri,
        thumbnail: null,
        duration: asset.duration ?? null,
        filename: asset.fileName ?? `video_${Date.now()}.mp4`,
        procesando: true,
      };

      onVideosChange([...videos, nuevo]);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      // Dónde y cuándo se grabó: posición actual y hora de inicio.
      comprimirYReemplazar(nuevo.uri, await marcaParaVideo(asset.duration ?? null));
    }
  };

  // Picker nativo de archivos — en Android muestra Google Drive (y cualquier
  // otro proveedor en la nube instalado) como origen gracias al Storage
  // Access Framework, igual que ya hace PhotoPickerSection para fotos.
  const pickFromDrive = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: "video/*",
      multiple: true,
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets?.length) return;

    const nuevos: VideoItem[] = await Promise.all(
      result.assets.map(async (asset) => ({
        uri: await copiarAlCache(asset.uri),
        thumbnail: null,
        duration: null,
        filename: asset.name ?? `video_${Date.now()}.mp4`,
        procesando: true,
      }))
    );

    onVideosChange([...videos, ...nuevos]);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    nuevos.forEach((v) => comprimirYReemplazar(v.uri, marcaVideoGaleria()));
  };

  const removeVideo = async (index: number) => {
    const video = videos[index];
    if (video && !video.procesando && esTemporalApp(video.uri)) {
      await FileSystem.deleteAsync(video.uri, { idempotent: true }).catch(() => {});
    }
    onVideosChange(videos.filter((_, i) => i !== index));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const showOptions = () => {
    if (Platform.OS === "web") {
      pickFromGallery();
      return;
    }
    Alert.alert("Agregar Video", "Selecciona el origen", [
      { text: "🎥 Grabar con Cámara", onPress: pickFromCamera },
      { text: "📁 Galería", onPress: pickFromGallery },
      { text: "☁️ Drive / Archivos", onPress: pickFromDrive },
      { text: "Cancelar", style: "cancel" },
    ]);
  };

  return (
    <View style={styles.container}>
      {pedidoMarca && (
        <MarcaVideoProcessor
          key={pedidoMarca.id}
          ancho={pedidoMarca.ancho}
          alto={pedidoMarca.alto}
          marca={pedidoMarca.marca}
          onCapture={pedidoMarca.listo}
        />
      )}
      {videos.length > 0 ? (
        <View style={styles.videoList}>
          {videos.map((video, index) => (
            <View key={index} style={styles.videoCard}>
              <Pressable
                style={({ pressed }) => [styles.videoPreview, pressed && { opacity: 0.7 }]}
                onPress={() => (onVerVideo ? onVerVideo(video) : setViendo(video))}
                disabled={video.procesando}
                accessibilityRole="button"
                accessibilityLabel={`Ver video ${index + 1}`}
              >
                {video.thumbnail && !miniaturaRota[video.uri] ? (
                  <Image
                    source={{ uri: video.thumbnail }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                    onError={() => {
                      intentadas.current.delete(video.uri);
                      setMiniaturaRota((m) => ({ ...m, [video.uri]: true }));
                    }}
                  />
                ) : (
                  <View style={styles.videoIconBg}>
                    <Feather name="film" size={24} color={C.primary} />
                  </View>
                )}
                {!video.procesando && (
                  <View style={styles.playCentro}>
                    <Feather name="play" size={18} color="#fff" />
                  </View>
                )}
              </Pressable>

              <View style={styles.videoInfo}>
                <Text style={styles.videoFilename} numberOfLines={1}>
                  {video.filename}
                </Text>
                {video.duration !== null && (
                  <View style={styles.videoDurationRow}>
                    <Feather name="clock" size={11} color={C.textSecondary} />
                    <Text style={styles.videoDuration}>
                      {formatDuration(video.duration)}
                    </Text>
                  </View>
                )}
                <View style={styles.videoStatusBadge}>
                  {video.procesando ? (
                    <>
                      <ActivityIndicator size="small" color={C.primary} />
                      <Text style={styles.videoStatusText}>Comprimiendo y marcando...</Text>
                    </>
                  ) : (
                    <>
                      <Feather name="check-circle" size={11} color={C.accent} />
                      <Text style={styles.videoStatusText}>Listo</Text>
                    </>
                  )}
                </View>
              </View>

              <Pressable
                style={styles.removeVideoBtn}
                onPress={() => removeVideo(index)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Quitar video ${index + 1}`}
              >
                <Feather name="trash-2" size={16} color={C.error} />
              </Pressable>
            </View>
          ))}

          <Pressable
            style={({ pressed }) => [styles.addMoreVideoBtn, pressed && { opacity: 0.7 }]}
            onPress={showOptions}
            accessibilityRole="button"
            accessibilityLabel="Agregar otro video"
          >
            <Feather name="plus" size={16} color={C.primary} />
            <Text style={styles.addMoreVideoBtnText}>Agregar otro video</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          style={({ pressed }) => [styles.emptyBtn, pressed && { opacity: 0.8 }]}
          onPress={showOptions}
          accessibilityRole="button"
          accessibilityLabel="Agregar videos"
        >
          <View style={styles.emptyIconBg}>
            <Feather name="video" size={26} color={C.primary} />
          </View>
          <Text style={styles.emptyTitle}>Sin videos</Text>
          <Text style={styles.emptySubtitle}>
            Toca para grabar o seleccionar videos
          </Text>
          <View style={styles.emptyActions}>
            <View style={styles.emptyChip}>
              <Feather name="video" size={12} color={C.primary} />
              <Text style={styles.emptyChipText}>Grabar</Text>
            </View>
            <View style={styles.emptyChip}>
              <Feather name="folder" size={12} color={C.primary} />
              <Text style={styles.emptyChipText}>Galería</Text>
            </View>
            <View style={styles.emptyChip}>
              <Feather name="cloud" size={12} color={C.primary} />
              <Text style={styles.emptyChipText}>Drive</Text>
            </View>
          </View>
        </Pressable>
      )}

      {!onVerVideo && <VideoPreviewModal
        uri={viendo?.uri ?? null}
        titulo={viendo?.filename}
        onClose={() => setViendo(null)}
      />}

      <Text style={styles.footerText}>
        {videos.length} video{videos.length !== 1 ? "s" : ""} agregados
      </Text>
    </View>
  );
}

/* ====================== STYLES ====================== */
const styles = StyleSheet.create({
  container: { gap: 10 },
  videoList: { gap: 10 },
  videoCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: "#EBEBEB",
  },
  videoPreview: {
    width: 88,
    height: 88,
    overflow: "hidden",
    borderRadius: 12,
    backgroundColor: "#F7F7F7",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
    flexShrink: 0,
    borderWidth: 1,
    borderColor: C.border,
  },
  videoIconBg: { justifyContent: "center", alignItems: "center" },
  playCentro: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
  },
  videoInfo: { flex: 1, gap: 4 },
  videoFilename: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.text },
  videoDurationRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  videoDuration: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary },
  videoStatusBadge: { flexDirection: "row", alignItems: "center", gap: 4 },
  videoStatusText: { fontSize: 13, fontFamily: "Inter_500Medium", color: "#161616" },
  removeVideoBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F7F7",
  },
  addMoreVideoBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 52,
    borderRadius: 12,
    backgroundColor: "#F7F7F7",
    borderWidth: 1.5,
    borderColor: "#B0B0B0",
    borderStyle: "dashed",
  },
  addMoreVideoBtnText: { fontSize: 15, fontFamily: "Inter_500Medium", color: C.primary },

  emptyBtn: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 20,
    backgroundColor: "#F7F7F7",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#B0B0B0",
    borderStyle: "dashed",
  },
  emptyIconBg: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: C.text },
  emptySubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    paddingHorizontal: 20,
  },
  emptyActions: { flexDirection: "row", gap: 8, marginTop: 4 },
  emptyChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#EBEBEB",
  },
  emptyChipText: { fontSize: 13, fontFamily: "Inter_500Medium", color: C.primary },

  footerText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
  },
});