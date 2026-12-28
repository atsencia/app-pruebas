import React from "react";
import { View, Text, Pressable, StyleSheet, Clipboard, ToastAndroid, Platform, Alert } from "react-native";
import { Feather } from "@expo/vector-icons";
import type { Registro } from "@/app/search";
import { API_BASE } from "@/constants/api";
import { colors as T } from "@/constants/theme";

interface Props {
  registro: Registro;
  onEnviarLink: () => void;
}

// Colores de marca siempre con texto Noche encima (ver constants/theme.ts).
export const TIPO_CONFIG: Record<string, { label: string; bg: string }> = {
  inicio:      { label: "Inicio",      bg: T.euforia },
  seguimiento: { label: "Seguimiento", bg: T.dia },
  cierre:      { label: "Cierre",      bg: T.lime },
  fin:         { label: "Cierre",      bg: T.lime },   // actas viejas
};

export const tipoDe = (tipo: string) =>
  TIPO_CONFIG[tipo] ?? { label: tipo ? tipo.charAt(0).toUpperCase() + tipo.slice(1) : "Sin tipo", bg: T.surface };

// Estado de revisión del panel, en palabras del gestor.
export const ESTADO_REVISION: Record<string, { label: string; tono: "ok" | "pend" | "error" | "neutro" }> = {
  recibida:                 { label: "Recibida",                     tono: "neutro" },
  devuelta_gestor:          { label: "Devuelta para corregir",       tono: "error"  },
  en_interventoria:         { label: "En revisión de interventoría", tono: "pend"   },
  devuelta_interventoria:   { label: "En revisión de Social",        tono: "pend"   },
  confirmada_interventoria: { label: "Confirmada por interventoría", tono: "ok"     },
  // Solo llegan en estado_flujo (backend de dic 2026).
  corregida:                { label: "Corregida",                    tono: "ok"     },
  confirmada_pch:           { label: "Confirmada PCH",               tono: "pend"   },
  recibida_social:          { label: "Recibida Gestión Social",      tono: "pend"   },
  confirmada_social:        { label: "Confirmada Gestión Social",    tono: "pend"   },
  cerrada:                  { label: "Finalizada",                      tono: "ok"     },
};

/** Estado que se muestra: el real si el backend lo manda. */
export function estadoDe(r: Pick<Registro, "estado_revision" | "estado_flujo" | "estado_etiqueta">) {
  const clave = r.estado_flujo ?? r.estado_revision;
  if (!clave) return null;
  const e = ESTADO_REVISION[clave];
  return { label: r.estado_etiqueta ?? e?.label ?? clave, tono: e?.tono ?? ("neutro" as const) };
}

export function EstadoChip({ registro }: { registro: Registro }) {
  const e = estadoDe(registro);
  if (!e) return null;
  const estilo = { ok: chip.ok, pend: chip.pend, error: chip.error, neutro: chip.neutro }[e.tono];
  return (
    <View style={[chip.base, estilo]}>
      <Text style={chip.txt}>{e.label}</Text>
    </View>
  );
}

export const esDevuelta = (r: Registro) => r.estado_revision === "devuelta_gestor";

export default function RegistroCard({ registro, onEnviarLink }: Props) {
  const tipo = tipoDe(registro.tipo_acta);
  const devuelta = esDevuelta(registro);
  const actaUrl = `${API_BASE}/acta.html?id=${registro.carpeta}`;

  const handleCopiarUrl = () => {
    Clipboard.setString(actaUrl);
    if (Platform.OS === "android") {
      ToastAndroid.show("Link del acta copiado", ToastAndroid.SHORT);
    } else {
      Alert.alert("Copiado", "Link del acta copiado al portapapeles");
    }
  };

  return (
    <Pressable
      style={({ pressed }) => [styles.card, devuelta && styles.cardDevuelta, pressed && { opacity: 0.92 }]}
      onPress={onEnviarLink}
      accessibilityRole="button"
      accessibilityLabel={`Ver detalles de ${registro.nombre}`}
    >
      <View style={styles.header}>
        {devuelta && (
          <Feather name="alert-triangle" size={18} color={T.alerta} style={{ marginTop: 1 }}
            accessibilityLabel="Acta devuelta" />
        )}
        <Text style={styles.nombre} numberOfLines={1}>{registro.nombre || "Sin nombre"}</Text>
        <View style={[styles.badge, { backgroundColor: tipo.bg }]}>
          <Text style={styles.badgeText}>{tipo.label}</Text>
        </View>
      </View>

      <View style={styles.row}>
        <Feather name="credit-card" size={14} color={T.textSecondary} />
        <Text style={styles.docText}>C.C. {registro.cedula || "—"}</Text>
      </View>
      <View style={styles.row}>
        <Feather name="map-pin" size={14} color={T.textSecondary} />
        <Text style={styles.dirText} numberOfLines={2}>{registro.direccion || "—"}</Text>
      </View>

      {!!registro.estado_revision && (
        <View style={{ flexDirection: "row" }}>
          <EstadoChip registro={registro} />
        </View>
      )}

      <View style={styles.footer}>
        <Pressable
          style={({ pressed }) => [styles.btnSec, pressed && { opacity: 0.7 }]}
          onPress={handleCopiarUrl}
          accessibilityRole="button"
        >
          <Feather name="link" size={14} color={T.text} />
          <Text style={styles.btnSecTxt}>Copiar link</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.btnPri, pressed && { opacity: 0.85 }]}
          onPress={onEnviarLink}
          accessibilityRole="button"
        >
          <Text style={styles.btnPriTxt}>Detalles</Text>
          <Feather name="chevron-right" size={16} color={T.white} />
        </Pressable>
      </View>
    </Pressable>
  );
}

const chip = StyleSheet.create({
  base: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  ok: { backgroundColor: T.lime },
  pend: { backgroundColor: T.dia },
  error: { backgroundColor: T.alerta },
  neutro: { backgroundColor: T.surface },
  txt: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: T.text },
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: T.white, borderRadius: 16, borderWidth: 1, borderColor: T.border,
    padding: 16, gap: 8,
  },
  cardDevuelta: { borderColor: T.alerta, borderLeftWidth: 4 },
  header: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginBottom: 2 },
  nombre: { flex: 1, fontSize: 16, fontFamily: "Inter_700Bold", color: T.text },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, flexShrink: 0 },
  badgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: T.text },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  docText: { fontSize: 13, fontFamily: "Inter_400Regular", color: T.textSecondary },
  dirText: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", color: T.text, lineHeight: 19 },
  footer: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 8, marginTop: 6 },
  btnSec: {
    flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40,
    borderWidth: 1, borderColor: T.borderStrong, borderRadius: 12, paddingHorizontal: 14,
  },
  btnSecTxt: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: T.text },
  btnPri: {
    flexDirection: "row", alignItems: "center", gap: 4, minHeight: 40,
    backgroundColor: T.primary, borderRadius: 12, paddingLeft: 16, paddingRight: 12,
  },
  btnPriTxt: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: T.white },
});
