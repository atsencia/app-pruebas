import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  Pressable,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { colors as T, INPUT_HEIGHT, MIN_TOUCH } from "@/constants/theme";
import RegistroCard from "@/components/RegistroCard";
import RegistroDetailSheet from "@/components/Registrodetailsheet";
import { useAuth } from "@/contexts/AuthContext";
import { API_BASE } from "@/constants/api";

const FILTROS = [
  { key: "todos", label: "Todos" },
  { key: "inicio", label: "Inicio" },
  { key: "seguimiento", label: "Seguimiento" },
  { key: "cierre", label: "Cierre" },
];

export type Registro = {
  id: number;
  nombre: string;
  cedula: string;
  direccion: string;
  tipo_acta: string;
  carpeta: string;
  registro_uuid: string;    // ← nuevo
  prop_correo: string | null;  // ← renombrado
  inter_correo: string | null; // actas viejas; desde dic 2026 lo maneja el panel
  estado: string;
  // Flujo de revisión del panel (recibida, devuelta_gestor, en_interventoria,
  // devuelta_interventoria, confirmada_interventoria, cerrada). Puede faltar
  // si el backend es una versión anterior.
  estado_revision?: string;
  // Estado real y su nombre (backend de dic 2026). estado_revision trae solo
  // los 6 de siempre, para los app viejos.
  estado_flujo?: string;
  estado_etiqueta?: string;
  nota_revision?: string | null;
};

export default function SearchScreen() {
  const [modoDevueltas, setModoDevueltas] = useState(false);
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [selected, setSelected] = useState<Registro | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resultados, setResultados] = useState<Registro[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [foco, setFoco] = useState(false);

  const topPadding = Platform.OS === "web" ? Math.max(insets.top, 67) : insets.top;

  // Actas viejas guardaron "fin"; el formulario hoy manda "cierre".
  const coincideTipo = (r: Registro) =>
    filtro === "todos" || r.tipo_acta === filtro || (filtro === "cierre" && r.tipo_acta === "fin");

  const fetchRegistros = useCallback(async (q: string) => {
    setLoading(true);
    setError(null);
    try {
      const url = `${API_BASE}/api/registros/buscar?q=${encodeURIComponent(q)}`;
      const response = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${user?.token}`,
        },
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "No se pudo buscar. Revisa la conexión.");
      }
      const data = await response.json();
      const lista = Array.isArray(data) ? data : data.registros ?? data.data ?? [];
      setResultados(lista);
    } catch (e: any) {
      setError(e.message || "No se pudo conectar al servidor");
      setResultados([]);
    } finally {
      setLoading(false);
    }
  }, [user?.token]);

  const fetchDevueltas = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/api/registros/devueltos`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${user?.token}`,
        },
      });
      if (!response.ok) throw new Error("Error al obtener devueltas");
      const data = await response.json();
      setResultados(data.data ?? []);
    } catch (e: any) {
      setError(e.message || "No se pudo conectar");
      setResultados([]);
    } finally {
      setLoading(false);
    }
  }, [user?.token]);

  // Busca 1 s después de la última tecla.
  useEffect(() => {
    if (modoDevueltas) {
      fetchDevueltas();
      return;
    }
    // El backend pide al menos 2 letras: con menos no se busca (antes salía error).
    if (query.trim().length < 2) {
      setResultados([]);
      setError(null);
      setLoading(false);
      return;
    }
    const timer = setTimeout(() => fetchRegistros(query.trim()), 1000);
    return () => clearTimeout(timer);
  }, [query, fetchRegistros, modoDevueltas, fetchDevueltas]);

  const visibles = resultados.filter(coincideTipo);

  const abrirDetalle = (registro: Registro) => {
    setSelected(registro);
    setSheetVisible(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const faltaTexto = !modoDevueltas && query.trim().length < 2;
  const conteo = loading
    ? "Buscando…"
    : faltaTexto
    ? "Escribe al menos 2 letras para buscar"
    : error
    ? error
    : visibles.length === 0
    ? "Sin resultados"
    : visibles.length === 1
    ? "1 registro"
    : `${visibles.length} registros`;

  return (
    <View style={styles.root}>
      {/* Barra superior: misma que el formulario */}
      <View style={[styles.topBar, { paddingTop: topPadding + 10 }]}>
        <Pressable
          onPress={() => router.push("/form")}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Volver"
        >
          <Feather name="arrow-left" size={20} color={T.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.topBarTitle}>Buscar registros</Text>
          <Text style={styles.topBarSub}>Actas de vecindad</Text>
        </View>
      </View>

      {/* Búsqueda */}
      <View style={styles.searchContainer}>
        <View style={[styles.searchWrap, foco && styles.searchWrapFoco]}>
          <Feather name="search" size={18} color={T.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Nombre, documento, dirección…"
            placeholderTextColor={T.textSecondary}
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFoco(true)}
            onBlur={() => setFoco(false)}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            editable={!modoDevueltas}
          />
          {loading
            ? <ActivityIndicator size="small" color={T.primary} />
            : query.length > 0 && (
              <Pressable onPress={() => setQuery("")} hitSlop={10} accessibilityLabel="Borrar búsqueda">
                <Feather name="x" size={18} color={T.textSecondary} />
              </Pressable>
            )}
        </View>

        {/* Filtros + devueltas */}
        <FlatList
          data={FILTROS}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.chips}
          renderItem={({ item }) => {
            const sel = filtro === item.key;
            return (
              <Pressable
                style={[styles.chip, sel && styles.chipSel]}
                onPress={() => setFiltro(item.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: sel }}
              >
                <Text style={[styles.chipTxt, sel && styles.chipTxtSel]}>{item.label}</Text>
              </Pressable>
            );
          }}
          ListFooterComponent={
            <Pressable
              style={[styles.chip, styles.chipDevueltas, modoDevueltas && styles.chipSel]}
              onPress={() => {
                setModoDevueltas(!modoDevueltas);
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: modoDevueltas }}
            >
              <Feather name="alert-triangle" size={14} color={modoDevueltas ? T.white : T.alerta} />
              <Text style={[styles.chipTxt, modoDevueltas && styles.chipTxtSel]}>Devueltas</Text>
            </Pressable>
          }
        />
      </View>

      <Text style={[styles.countText, !!error && { color: T.error }]}>{conteo}</Text>

      <FlatList
        data={visibles}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Feather name={modoDevueltas ? "check" : "search"} size={24} color={T.text} />
              </View>
              <Text style={styles.emptyText}>
                {modoDevueltas
                  ? "No tienes actas devueltas"
                  : !faltaTexto ? `Sin resultados para "${query.trim()}"` : "Escribe un nombre, documento o dirección"}
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <RegistroCard registro={item} onEnviarLink={() => abrirDetalle(item)} />
        )}
      />

      <RegistroDetailSheet
        visible={sheetVisible}
        registro={selected}
        onClose={() => setSheetVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.background },
  topBar: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingHorizontal: 16, paddingBottom: 18,
    backgroundColor: T.background, borderBottomWidth: 1, borderBottomColor: T.border,
  },
  iconBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, backgroundColor: T.surface, justifyContent: "center", alignItems: "center" },
  topBarTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: T.text, letterSpacing: -0.3 },
  topBarSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: T.textSecondary, marginTop: 1 },
  searchContainer: { paddingTop: 16, gap: 12, borderBottomWidth: 1, borderBottomColor: T.border, paddingBottom: 14 },
  searchWrap: {
    flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 16,
    backgroundColor: T.white, borderRadius: 12, borderWidth: 1, borderColor: T.borderStrong,
    paddingHorizontal: 14, minHeight: INPUT_HEIGHT,
  },
  searchWrapFoco: { borderColor: T.bengala, borderWidth: 2, paddingHorizontal: 13 },
  searchInput: { flex: 1, fontSize: 16, fontFamily: "Inter_400Regular", paddingVertical: 12, color: T.text },
  chips: { gap: 8, paddingHorizontal: 16 },
  chip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    borderWidth: 1, borderColor: T.borderStrong, borderRadius: 999,
    paddingHorizontal: 16, minHeight: 40, backgroundColor: T.white,
  },
  chipSel: { backgroundColor: T.primary, borderColor: T.primary },
  chipDevueltas: { marginLeft: 8 },
  chipTxt: { fontSize: 14, fontFamily: "Inter_500Medium", color: T.text },
  chipTxtSel: { color: T.white },
  countText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: T.textSecondary, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  listContent: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 32 },
  empty: { alignItems: "center", paddingVertical: 48, gap: 12 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: T.surface, justifyContent: "center", alignItems: "center" },
  emptyText: { fontSize: 15, fontFamily: "Inter_500Medium", color: T.textSecondary, textAlign: "center", paddingHorizontal: 24 },
});
