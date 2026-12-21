// Vista previa del acta antes de que firme el propietario: la misma plantilla
// del panel (acta.html del backend) con los datos y fotos del celular. Abajo,
// el "Check del Propietario": al marcarlo y volver, se habilita su firma.
import React, { useEffect, useState } from "react";
import { Modal, View, Text, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { WebView } from "react-native-webview";
import * as FileSystem from "expo-file-system/legacy";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors as T } from "@/constants/theme";
import { armarHtmlVistaPrevia, obtenerPlantillaActa } from "@/services/plantillaActa";

interface Props {
  visible: boolean;
  /** Misma forma que GET /api/registros/:uuid/acta: { registro, acta, multimedia } */
  datosActa: object | null;
  yaRevisado: boolean;
  onCerrar: () => void;
  onRevisado: () => void;
  /** "videos": abierta desde "Ver video": sin el Check del Propietario y
   *  bajando sola hasta la sección de videos. */
  irA?: "videos";
}

// Espera a que acta_data.js pinte los videos (llegan por el fetch simulado) y
// baja hasta la sección. Reintenta unos segundos por si la página tarda.
const JS_IR_A_VIDEOS = `(function () {
  var intentos = 0;
  function ir() {
    var el = document.getElementById("modulo-video");
    var listo = el && document.querySelector("#video-grid .video-card, #video-grid video");
    if (listo || (el && intentos > 15)) { el.scrollIntoView({ block: "start" }); return; }
    if (intentos++ < 40) setTimeout(ir, 150);
  }
  ir();
})(); true;`;

export default function VistaPreviaActa({ visible, datosActa, yaRevisado, onCerrar, onRevisado, irA }: Props) {
  const insets = useSafeAreaInsets();
  const [html, setHtml] = useState<string | null>(null);
  const [estado, setEstado] = useState<"cargando" | "listo" | "sin_plantilla">("cargando");
  const [deCache, setDeCache] = useState(false);
  const [check, setCheck] = useState(yaRevisado);

  useEffect(() => {
    if (!visible || !datosActa) return;
    let vivo = true;
    setEstado("cargando");
    setCheck(yaRevisado);
    obtenerPlantillaActa().then((p) => {
      if (!vivo) return;
      if (!p) { setEstado("sin_plantilla"); return; }
      setDeCache(p.deCache);
      setHtml(armarHtmlVistaPrevia(p, datosActa));
      setEstado("listo");
    });
    return () => { vivo = false; };
  }, [visible, datosActa, yaRevisado]);

  const volver = () => {
    if (check && !yaRevisado) onRevisado();
    onCerrar();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCerrar}>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.barra}>
          <Pressable onPress={onCerrar} hitSlop={12} accessibilityRole="button" accessibilityLabel="Cerrar vista previa">
            <Feather name="x" size={24} color={T.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.titulo}>{irA === "videos" ? "Videos del acta" : "Vista previa del acta"}</Text>
            <Text style={styles.sub}>
              Así quedará el acta. Pellizca para acercar.{deCache ? " (formato guardado, sin conexión)" : ""}
            </Text>
          </View>
        </View>

        <View style={styles.cuerpo}>
          {estado === "cargando" && <ActivityIndicator style={{ marginTop: 40 }} color={T.primary} />}
          {estado === "sin_plantilla" && (
            <View style={styles.vacio}>
              <Feather name="wifi-off" size={28} color={T.textSecondary} />
              <Text style={styles.vacioTxt}>
                Para la primera vista previa se necesita conexión (se descarga el formato del acta).
                Después funciona sin señal.
              </Text>
            </View>
          )}
          {estado === "listo" && html && (
            <WebView
              originWhitelist={["*"]}
              source={{ html, baseUrl: FileSystem.documentDirectory ?? "file:///" }}
              allowFileAccess
              allowFileAccessFromFileURLs
              allowUniversalAccessFromFileURLs
              mixedContentMode="always"
              setBuiltInZoomControls
              setDisplayZoomControls={false}
              scalesPageToFit
              injectedJavaScript={irA === "videos" ? JS_IR_A_VIDEOS : undefined}
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction
              style={{ flex: 1, backgroundColor: "#fff" }}
            />
          )}
        </View>

        {irA !== "videos" && (
        <View style={[styles.pie, { paddingBottom: insets.bottom + 12 }]}>
          <Pressable
            style={styles.checkFila}
            onPress={() => setCheck((c) => !c)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: check }}
          >
            <View style={[styles.checkBox, check && styles.checkBoxOn]}>
              {check && <Feather name="check" size={18} color={T.white} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.checkTitulo}>Check del Propietario</Text>
              <Text style={styles.checkTxt}>Revisé el acta con el propietario y está de acuerdo con su contenido.</Text>
            </View>
          </Pressable>
          <Pressable
            style={[styles.btn, !check && styles.btnOff]}
            onPress={volver}
            disabled={!check}
            accessibilityRole="button"
          >
            <Feather name="edit-3" size={18} color={check ? T.white : T.textSecondary} />
            <Text style={[styles.btnTxt, !check && { color: T.textSecondary }]}>Volver para firmar</Text>
          </Pressable>
        </View>
        )}
        {irA === "videos" && <View style={{ height: insets.bottom }} />}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.background },
  barra: {
    flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: T.border,
  },
  titulo: { fontSize: 17, fontFamily: "Inter_700Bold", color: T.text },
  sub: { fontSize: 12.5, fontFamily: "Inter_400Regular", color: T.textSecondary, marginTop: 2 },
  cuerpo: { flex: 1, backgroundColor: "#E9E9E9" },
  vacio: { alignItems: "center", gap: 12, padding: 32, marginTop: 30 },
  vacioTxt: { textAlign: "center", fontSize: 14, color: T.textSecondary, lineHeight: 20 },
  pie: { paddingHorizontal: 16, paddingTop: 12, gap: 12, borderTopWidth: 1, borderTopColor: T.border, backgroundColor: T.white },
  checkFila: { flexDirection: "row", alignItems: "center", gap: 12 },
  checkBox: {
    width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: T.primary,
    alignItems: "center", justifyContent: "center",
  },
  checkBoxOn: { backgroundColor: T.primary },
  checkTitulo: { fontSize: 15, fontFamily: "Inter_700Bold", color: T.text },
  checkTxt: { fontSize: 13, fontFamily: "Inter_400Regular", color: T.textSecondary, marginTop: 2 },
  btn: {
    flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center",
    backgroundColor: T.primary, borderRadius: 12, height: 52,
  },
  btnOff: { backgroundColor: T.surface },
  btnTxt: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: T.white },
});
