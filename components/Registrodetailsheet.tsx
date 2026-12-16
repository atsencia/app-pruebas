import React from "react";
import { View, Text, Modal, Pressable, StyleSheet, Alert } from "react-native";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import type { Registro } from "@/app/search";
import { colors as T, MIN_TOUCH } from "@/constants/theme";
import { EstadoChip, esDevuelta, tipoDe } from "./RegistroCard";

interface Props {
  visible: boolean;
  registro: Registro | null;
  onClose: () => void;
}

// Desde el app solo se editan las actas que Social devolvió al gestor.
// Mismo criterio que `editable` en getActa del backend.
// Los links de firma (propietario, Interventoría…) se envían desde el panel.

export default function RegistroDetailSheet({ visible, registro, onClose }: Props) {
  if (!registro) return null;

  const tipo = tipoDe(registro.tipo_acta);
  const editable = esDevuelta(registro);

  const editar = () => {
    Alert.alert(
      "¿Editar esta acta?",
      "Se abrirá el formulario con los datos del registro para que puedas modificarlos.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Editar",
          onPress: () => {
            onClose();
            setTimeout(() => {
              router.push({ pathname: "/form", params: { registro_uuid: registro.registro_uuid } });
            }, 300);
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />

      <View style={styles.sheet}>
        <View style={styles.handle} />

        <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Cerrar">
          <Feather name="x" size={20} color={T.text} />
        </Pressable>

        <View style={styles.badgeRow}>
          <View style={[styles.badge, { backgroundColor: tipo.bg }]}>
            <Text style={styles.badgeText}>{tipo.label}</Text>
          </View>
          <EstadoChip estado={registro.estado_revision} />
        </View>

        <Text style={styles.nombre}>{registro.nombre || "Sin nombre"}</Text>
        <Text style={styles.doc}>C.C. {registro.cedula || "—"}</Text>

        <View style={styles.divider} />

        <InfoRow icon="map-pin" label="Dirección" value={registro.direccion || "—"} />
        <InfoRow icon="mail" label="Correo prop." value={registro.prop_correo ?? "No registrado"} />
        <InfoRow icon="folder" label="Carpeta" value={registro.carpeta} mono />

        {registro.estado_revision === "devuelta_gestor" && !!registro.nota_revision && (
          <View style={styles.nota}>
            <Feather name="alert-triangle" size={18} color={T.alerta} />
            <View style={{ flex: 1 }}>
              <Text style={styles.notaTitulo}>Qué corregir</Text>
              <Text style={styles.notaTxt}>{registro.nota_revision}</Text>
            </View>
          </View>
        )}

        <View style={styles.divider} />

        {editable ? (
          <Pressable
            style={({ pressed }) => [styles.actionBtn, styles.btnPri, pressed && { opacity: 0.85 }]}
            onPress={editar}
            accessibilityRole="button"
          >
            <Feather name="edit-2" size={18} color={T.white} />
            <Text style={styles.btnPriTxt}>Editar acta</Text>
          </Pressable>
        ) : (
          <View style={[styles.actionBtn, styles.btnBloq]}>
            <Feather name="lock" size={18} color={T.textSecondary} />
            <Text style={styles.btnBloqTxt}>
              {registro.estado_revision === "cerrada"
                ? "Acta cerrada: no se puede editar"
                : "Solo se editan las actas devueltas"}
            </Text>
          </View>
        )}
      </View>
    </Modal>
  );
}

function InfoRow({ icon, label, value, mono = false }: { icon: any; label: string; value: string; mono?: boolean }) {
  return (
    <View style={rowStyles.row}>
      <Feather name={icon} size={15} color={T.textSecondary} style={rowStyles.icon} />
      <Text style={rowStyles.label}>{label}</Text>
      <Text style={[rowStyles.value, mono && rowStyles.mono]} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const rowStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 6 },
  icon: { marginTop: 2, width: 16 },
  label: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: T.textSecondary, width: 92, paddingTop: 1 },
  value: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", color: T.text, lineHeight: 20 },
  mono: {
    fontSize: 12, color: T.textSecondary, backgroundColor: T.surface,
    borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, overflow: "hidden",
  },
});

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(22,22,22,0.5)" },
  sheet: {
    backgroundColor: T.background, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingBottom: 36, paddingTop: 12,
  },
  handle: { width: 40, height: 4, backgroundColor: T.borderStrong, borderRadius: 2, alignSelf: "center", marginBottom: 20 },
  closeBtn: {
    position: "absolute", top: 14, right: 16, width: 40, height: 40, borderRadius: 20,
    backgroundColor: T.surface, justifyContent: "center", alignItems: "center",
  },
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10, paddingRight: 48 },
  badge: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: T.text },
  nombre: { fontSize: 22, fontFamily: "Inter_700Bold", color: T.text, letterSpacing: -0.3, marginBottom: 2 },
  doc: { fontSize: 14, fontFamily: "Inter_400Regular", color: T.textSecondary },
  divider: { height: 1, backgroundColor: T.border, marginVertical: 14 },
  nota: { flexDirection: "row", gap: 10, backgroundColor: T.white, borderWidth: 1, borderColor: T.alerta, borderLeftWidth: 4, borderRadius: 12, padding: 12, marginTop: 8 },
  notaTitulo: { fontSize: 13, fontFamily: "Inter_700Bold", color: T.text, marginBottom: 2 },
  notaTxt: { fontSize: 14, fontFamily: "Inter_400Regular", color: T.text, lineHeight: 20 },
  actionBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
    borderRadius: 14, minHeight: MIN_TOUCH + 4, paddingHorizontal: 16,
  },
  btnPri: { backgroundColor: T.primary },
  btnPriTxt: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: T.white },
  btnBloq: { backgroundColor: T.surface },
  btnBloqTxt: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: T.textSecondary },
});
