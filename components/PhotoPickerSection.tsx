  // components/PhotoPickerSection.tsx
  import React from "react";
  import {
    View,
    Text,
    StyleSheet,
    Pressable,
    Image,
    Alert,
    Platform, 
    TextInput,
  } from "react-native";
  import * as ImagePicker from "expo-image-picker";
  import * as DocumentPicker from "expo-document-picker";
  import * as FileSystem from "expo-file-system/legacy";
  import * as Haptics from "expo-haptics";
  import { Feather } from "@expo/vector-icons";
  import Colors from "@/constants/colors";
  import WatermarkProcessor from "./WatermarkProcessor";


  // ✅ FIX 1: Eliminado expo-media-library por completo.
  //    No se necesita — expo-image-picker gestiona sus propios permisos
  //    y NO pide WRITE_EXTERNAL_STORAGE ni el diálogo de "modificar foto".

  const C = Colors.light;

  interface Props {
    photos: { uri: string; descripcion: string }[];
    onPhotosChange: (photos: { uri: string; descripcion: string }[]) => void;
    showDescription?: boolean;
    maxPhotos?: number;
  }

  // ✅ FIX 2: Antes de exponer el URI al resto de la app (y al FTPClient),
  //    copiamos cada foto al directorio cache de la app.
  //    Esto evita que expo-file-system acceda directamente al MediaStore
  //    (content://media/...) y dispare el permiso "modificar foto" en Android 13+.
  async function copiarAlCache(uri: string): Promise<string> {
    if (!uri.startsWith("content://")) return uri; // file:// o remota: no hace falta

    const ext      = uri.split(".").pop()?.split("?")[0] ?? "jpg";
    const nombre   = `photo_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
    const destino  = `${FileSystem.cacheDirectory}${nombre}`;

    await FileSystem.copyAsync({ from: uri, to: destino });
    return destino; // file:// — expo-file-system y FTPClient lo leen sin permisos extra
  }

  export default function PhotoPickerSection({
    photos,
    onPhotosChange,
    showDescription = false,
    maxPhotos,
  }: Props) {
    const [cameraPermission, requestCameraPermission] =
      ImagePicker.useCameraPermissions();
    // const [mediaPermission, requestMediaPermission] =
    //   ImagePicker.useMediaLibraryPermissions();

    // ✅ Sin useEffect — no pedimos nada al montar el componente.
    //    Los permisos se piden solo cuando el usuario toca "Cámara" o "Galería".

    const hasLimit    = maxPhotos !== undefined;
    const currentCount = photos.length;


  // Al inicio del componente, agrega:
  const [pendingUris, setPendingUris] = React.useState<string[]>([]);
  const LOGO = require("../media/logo.png"); // logo de Consorcio C.C.A. (marca de agua)
  const photosRef = React.useRef(photos);
  React.useEffect(() => { photosRef.current = photos; }, [photos]);

  // Reemplaza copiarAlCache por este helper que encola el URI:
  const procesarFoto = (uri: string) => {
    setPendingUris((prev) => [...prev, uri]);
  };

  // Callback cuando WatermarkProcessor termina:
  const onWatermarkDone = async (processedUri: string, originalUri: string) => {
    if (originalUri.startsWith(FileSystem.cacheDirectory ?? "__")) {
      await FileSystem.deleteAsync(originalUri, { idempotent: true }).catch(() => {});
    }
    // ✅ Usa el ref para leer el valor más reciente sin cambiar el tipo del prop
    onPhotosChange([...photosRef.current, { uri: processedUri, descripcion: "" }]);
    setPendingUris((prev) => prev.filter((u) => u !== originalUri));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

    const updateDescripcion = (index: number, texto: string) => {
      const updated = photos.map((p, i) =>
        i === index ? { ...p, descripcion: texto } : p
      );
      onPhotosChange(updated);
    };

    const removePhoto = async (index: number) => {
      const foto = photos[index];
      // Limpiar del cache si fue copiada ahí
      if (foto.uri.startsWith(FileSystem.cacheDirectory ?? "__")) {
        await FileSystem.deleteAsync(foto.uri, { idempotent: true }).catch(() => {});
      }
      onPhotosChange(photos.filter((_, i) => i !== index));
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    const pickFromGallery = async () => {
      if (hasLimit && currentCount >= maxPhotos!) {
        Alert.alert("Límite alcanzado", `Máximo ${maxPhotos} fotos permitidas.`);
        return;
      }

      // if (Platform.OS !== "web" && !mediaPermission?.granted) {
      //   const r = await requestMediaPermission();
      //   if (!r.granted) {
      //     Alert.alert("Permiso requerido", "Se necesita acceso a la galería.");
      //     return;
      //   }
      // }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        selectionLimit: hasLimit ? maxPhotos! - currentCount : undefined,
        quality: 0.7,
      });

      if (!result.canceled) {
    const cacheUris = await Promise.all(
      result.assets.map((a) => copiarAlCache(a.uri))
    );
    cacheUris.forEach((uri) => procesarFoto(uri)); // ← encola en WatermarkProcessor
    // ⚠️ NO llames onPhotosChange aquí — lo hace onWatermarkDone
  }
    };

    // Picker nativo de archivos — en Android muestra Google Drive (y cualquier
    // otro proveedor en la nube instalado) como origen gracias al Storage
    // Access Framework, sin necesitar la API de Google ni OAuth.
    const pickFromDrive = async () => {
      if (hasLimit && currentCount >= maxPhotos!) {
        Alert.alert("Límite alcanzado", `Máximo ${maxPhotos} fotos permitidas.`);
        return;
      }

      const result = await DocumentPicker.getDocumentAsync({
        type: "image/*",
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      let assets = result.assets ?? [];
      const disponibles = hasLimit ? maxPhotos! - currentCount : assets.length;
      if (hasLimit && assets.length > disponibles) {
        Alert.alert(
          "Límite alcanzado",
          `Solo se agregaron ${disponibles} de ${assets.length} archivos (máximo ${maxPhotos} fotos).`
        );
        assets = assets.slice(0, disponibles);
      }

      const cacheUris = await Promise.all(
        assets.map((a) => copiarAlCache(a.uri))
      );
      cacheUris.forEach((uri) => procesarFoto(uri)); // ← encola en WatermarkProcessor
    };

    const pickFromCamera = async () => {
      if (hasLimit && currentCount >= maxPhotos!) {
        Alert.alert("Límite alcanzado", `Máximo ${maxPhotos} fotos permitidas.`);
        return;
      }

      if (!cameraPermission?.granted) {
        const r = await requestCameraPermission();
        if (!r.granted) {
          Alert.alert("Permiso requerido", "Se necesita acceso a la cámara.");
          return;
        }
      }

      const result = await ImagePicker.launchCameraAsync({
        quality: 0.7,
        allowsEditing: false,
      });

      if (!result.canceled) {
    const uri = await copiarAlCache(result.assets[0].uri);
    procesarFoto(uri); // ← encola
    // ⚠️ NO llames onPhotosChange aquí
      }
    };

    const showOptions = () => {
      if (Platform.OS === "web") {
        pickFromGallery();
        return;
      }
      Alert.alert("Agregar foto", "Selecciona el origen", [
        { text: "Cámara",   onPress: pickFromCamera  },
        { text: "Galería",  onPress: pickFromGallery },
        { text: "Drive / Archivos", onPress: pickFromDrive },
        { text: "Cancelar", style: "cancel"          },
      ]);
    };

    return (
      <View style={styles.container}>
        {/* Empty State */}
        {currentCount === 0 ? (
          <Pressable
            style={({ pressed }) => [styles.emptyBtn, pressed && { opacity: 0.8 }]}
            onPress={showOptions}
            accessibilityRole="button"
            accessibilityLabel="Agregar fotos"
          >
            <View style={styles.emptyIconBg}>
              <Feather name="camera" size={26} color={C.primary} />
            </View>
            <Text style={styles.emptyTitle}>Sin fotos</Text>
            <Text style={styles.emptySubtitle}>Toca para agregar fotos</Text>
            <View style={styles.emptyActions}>
              <View style={styles.emptyChip}>
                <Feather name="camera" size={12} color={C.primary} />
                <Text style={styles.emptyChipText}>Cámara</Text>
              </View>
              <View style={styles.emptyChip}>
                <Feather name="image" size={12} color={C.primary} />
                <Text style={styles.emptyChipText}>Galería</Text>
              </View>
              <View style={styles.emptyChip}>
                <Feather name="cloud" size={12} color={C.primary} />
                <Text style={styles.emptyChipText}>Drive</Text>
              </View>
            </View>
          </Pressable>
        ) : showDescription ? (
          /* MODO LISTA CON DESCRIPCIÓN */
          <>
            {photos.map((foto, index) => (
              <View key={index} style={styles.photoRow}>
                <View style={styles.thumbWrapper}>
                  <Image
                    source={{ uri: foto.uri }}
                    style={styles.thumb}
                    resizeMode="cover"
                  />
                  <Pressable
                    style={styles.removeBtn}
                    onPress={() => removePhoto(index)}
                    hitSlop={14}
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar foto ${index + 1}`}
                  >
                    <Feather name="x" size={11} color="#fff" />
                  </Pressable>
                  <View style={styles.thumbBadge}>
                    <Text style={styles.thumbBadgeText}>{index + 1}</Text>
                  </View>
                </View>

                <View style={styles.descContainer}>
                  <Text style={styles.descLabel}>Descripción</Text>
                  <TextInput
                    style={styles.descInput}
                    placeholder="Ej. Fachada frontal, grieta en muro..."
                    placeholderTextColor={C.textSecondary}
                    value={foto.descripcion}
                    onChangeText={(v) => updateDescripcion(index, v)}
                    multiline
                    numberOfLines={2}
                  />
                </View>
              </View>
            ))}
          </>
        ) : (
          /* MODO GRID */
          <View style={styles.grid}>
            {photos.map((foto, index) => (
              <View key={index} style={styles.gridPhotoWrapper}>
                <Image
                  source={{ uri: foto.uri }}
                  style={styles.gridPhoto}
                  resizeMode="cover"
                />
                <Pressable
                  style={styles.gridRemoveBtn}
                  onPress={() => removePhoto(index)}
                  hitSlop={13}
                  accessibilityRole="button"
                  accessibilityLabel={`Quitar foto ${index + 1}`}
                >
                  <Feather name="x" size={12} color="#fff" />
                </Pressable>
              </View>
            ))}

            <Pressable
              style={({ pressed }) => [styles.addTile, pressed && { opacity: 0.7 }]}
              onPress={showOptions}
              accessibilityRole="button"
              accessibilityLabel="Añadir foto"
            >
              <Feather name="plus" size={22} color={C.primary} />
              <Text style={styles.addTileText}>Añadir</Text>
            </Pressable>
          </View>
        )}

        {/* Botón Agregar más (siempre visible si hay fotos) */}
        {currentCount > 0 && (
          <Pressable
            style={({ pressed }) => [styles.addMoreBtn, pressed && { opacity: 0.7 }]}
            onPress={showOptions}
            accessibilityRole="button"
            accessibilityLabel="Agregar otra foto"
          >
            <Feather name="plus" size={16} color={C.primary} />
            <Text style={styles.addMoreText}>
              Agregar foto ({currentCount})
            </Text>
          </Pressable>
        )}


        {/* Procesador invisible — uno por cada foto pendiente */}
  {pendingUris.map((uri) => (
    <WatermarkProcessor
      key={uri}
      photoUri={uri}
      logoUri={LOGO}
      onCapture={(processed) => onWatermarkDone(processed, uri)}
    />
  ))}
      </View>
    );
  }

  /* ====================== STYLES ====================== */
  const THUMB     = 80;
  const TILE_SIZE = 104;

  const styles = StyleSheet.create({
    container: { gap: 12 },

    photoRow: {
      flexDirection: "row", gap: 12, alignItems: "flex-start",
      backgroundColor: "#fff", borderRadius: 12,
      borderWidth: 1, borderColor: "#EBEBEB", padding: 10,
    },
    thumbWrapper: { position: "relative", width: THUMB, height: THUMB, flexShrink: 0 },
    thumb:        { width: THUMB, height: THUMB, borderRadius: 12 },
    removeBtn: {
      position: "absolute", top: -6, right: -6,
      width: 22, height: 22, borderRadius: 11,
      backgroundColor: "rgba(15,34,56,0.85)",
      justifyContent: "center", alignItems: "center",
    },
    thumbBadge: {
      position: "absolute", bottom: 4, left: 4,
      backgroundColor: "rgba(0,0,0,0.5)", borderRadius: 6,
      paddingHorizontal: 5, paddingVertical: 1,
    },
    thumbBadgeText: { fontSize: 10, color: "#fff", fontFamily: "Inter_700Bold" },

    descContainer: { flex: 1, gap: 4 },
    descLabel: {
      fontSize: 13, fontFamily: "Inter_600SemiBold",
      color: C.textSecondary,
    },
    descInput: {
      backgroundColor: "#fff", borderRadius: 12,
      borderWidth: 1, borderColor: "#B0B0B0",
      paddingHorizontal: 12, paddingVertical: 10,
      fontSize: 15, fontFamily: "Inter_400Regular", color: C.text,
      minHeight: 52, textAlignVertical: "top",
    },

    grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    gridPhotoWrapper: {
      width: TILE_SIZE, height: TILE_SIZE,
      borderRadius: 12, overflow: "hidden", position: "relative",
    },
    gridPhoto:     { width: TILE_SIZE, height: TILE_SIZE },
    gridRemoveBtn: {
      position: "absolute", top: 4, right: 4,
      width: 22, height: 22, borderRadius: 11,
      backgroundColor: "rgba(15,34,56,0.85)",
      justifyContent: "center", alignItems: "center",
    },
    addTile: {
      width: TILE_SIZE, height: TILE_SIZE, borderRadius: 12,
      backgroundColor: "#F7F7F7", borderWidth: 1.5,
      borderColor: "#B0B0B0", borderStyle: "dashed",
      justifyContent: "center", alignItems: "center", gap: 4,
    },
    addTileText: { fontSize: 13, fontFamily: "Inter_500Medium", color: C.primary },

    emptyBtn: {
      alignItems: "center", gap: 8, paddingVertical: 20,
      backgroundColor: "#F7F7F7", borderRadius: 16,
      borderWidth: 1.5, borderColor: "#B0B0B0", borderStyle: "dashed",
    },
    emptyIconBg: {
      width: 52, height: 52, borderRadius: 26,
      backgroundColor: "#fff", justifyContent: "center", alignItems: "center",
    },
    emptyTitle:    { fontSize: 16, fontFamily: "Inter_600SemiBold", color: C.text },
    emptySubtitle: {
      fontSize: 13, fontFamily: "Inter_400Regular",
      color: C.textSecondary, textAlign: "center", paddingHorizontal: 20,
    },
    emptyActions:  { flexDirection: "row", gap: 8, marginTop: 4 },
    emptyChip: {
      flexDirection: "row", alignItems: "center", gap: 4,
      backgroundColor: "#fff", paddingHorizontal: 12, paddingVertical: 6,
      borderRadius: 999, borderWidth: 1, borderColor: "#EBEBEB",
    },
    emptyChipText: { fontSize: 13, fontFamily: "Inter_500Medium", color: C.primary },

    addMoreBtn: {
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
      minHeight: 52, borderRadius: 12,
      borderWidth: 1.5, borderColor: "#B0B0B0",
      backgroundColor: "#F7F7F7", borderStyle: "dashed",
    },
    addMoreText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.primary },
  });