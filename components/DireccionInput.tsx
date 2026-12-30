import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { colors as T, fonts, radius } from "@/constants/theme";
import { armarDireccion, leerPartes, limpiarNumero, OTRA, VIAS, type Partes } from "@/lib/direccion";

/** Dirección por partes, como en el panel. `value` es el texto que va en el acta. */
export default function DireccionInput({ value, onChange, error = false }: {
  value: string; onChange: (v: string) => void; error?: boolean;
}) {
  const [partes, setPartes] = useState<Partes>(() => leerPartes(value));
  const [abierto, setAbierto] = useState(false);
  const [foco, setFoco] = useState<string | null>(null);

  // Solo se vuelve a leer si el texto cambió por fuera (borrador, plantilla).
  const enviado = useRef(value);
  useEffect(() => {
    if (value === enviado.current) return;
    enviado.current = value;
    setPartes(leerPartes(value));
  }, [value]);

  const cambiar = (cambio: Partial<Partes>) => {
    const nuevas = { ...partes, ...cambio };
    setPartes(nuevas);
    enviado.current = armarDireccion(nuevas);
    onChange(enviado.current);
  };

  const campo = (clave: string) => ({
    onFocus: () => { setFoco(clave); setAbierto(false); },
    onBlur: () => setFoco((f) => (f === clave ? null : f)),
    placeholderTextColor: T.textSecondary,
    autoCorrect: false,
    style: [styles.input, clave !== "otra" && styles.numero, clave === "otra" && styles.otra, error && styles.error, foco === clave && styles.foco],
  });
  const numero = (clave: "via" | "cruce" | "placa", etiqueta: string, ejemplo: string) => (
    <TextInput
      {...campo(clave)} value={partes[clave]} onChangeText={(v) => cambiar({ [clave]: limpiarNumero(v) })}
      placeholder={ejemplo} accessibilityLabel={etiqueta} autoCapitalize="characters" maxLength={12}
    />
  );

  return (
    <View style={styles.caja}>
      <Pressable
        style={[styles.input, styles.boton, error && styles.error, abierto && styles.foco]}
        onPress={() => setAbierto(!abierto)}
        accessibilityRole="button" accessibilityState={{ expanded: abierto }}
        accessibilityLabel={`Tipo de vía: ${partes.tipo || "sin elegir"}`}
      >
        <Text style={[styles.botonTxt, !partes.tipo && { color: T.textSecondary }]}>{partes.tipo || "Tipo de vía"}</Text>
        <Feather name={abierto ? "chevron-up" : "chevron-down"} size={18} color={T.textSecondary} />
      </Pressable>
      {abierto && (
        <View style={styles.lista}>
          {[...VIAS, OTRA].map((tipo, i) => (
            <Pressable
              key={tipo} style={[styles.opcion, i > 0 && styles.linea, partes.tipo === tipo && styles.elegida]}
              onPress={() => { setAbierto(false); cambiar({ tipo }); }}
              accessibilityRole="button" accessibilityState={{ selected: partes.tipo === tipo }}
            >
              <Text style={[styles.opcionTxt, partes.tipo === tipo && { fontFamily: fonts.semibold }]}>
                {tipo === OTRA ? "Otra (sin nomenclatura)" : tipo}
              </Text>
              {partes.tipo === tipo && <Feather name="check" size={16} color={T.primary} />}
            </Pressable>
          ))}
        </View>
      )}
      {partes.tipo === OTRA ? (
        <TextInput {...campo("otra")} value={partes.otra} onChangeText={(otra) => cambiar({ otra })}
          placeholder="Ej. Movistar Arena, CL 57A entre KR 27 y KR 28" accessibilityLabel="Dirección" multiline />
      ) : (
        <View style={styles.fila}>
          {numero("via", "Número de la vía", "61C")}
          <Text style={styles.signo}>#</Text>
          {numero("cruce", "Número del cruce", "24")}
          <Text style={styles.signo}>-</Text>
          {numero("placa", "Placa", "10")}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { gap: 8 },
  input: {
    backgroundColor: T.background, borderRadius: radius.md, borderWidth: 1, borderColor: T.borderStrong, minHeight: 52,
    paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, fontFamily: fonts.regular, color: T.text,
  },
  foco: { borderColor: T.bengala, borderWidth: 2 },
  error: { borderColor: T.error, backgroundColor: "#FFF8F6" },
  boton: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  botonTxt: { flex: 1, fontSize: 16, fontFamily: fonts.regular, color: T.text },
  lista: { backgroundColor: T.background, borderRadius: radius.md, borderWidth: 1, borderColor: T.border, overflow: "hidden" },
  opcion: { minHeight: 52, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  linea: { borderTopWidth: 1, borderTopColor: T.border },
  elegida: { backgroundColor: T.surface },
  opcionTxt: { fontSize: 16, fontFamily: fonts.regular, color: T.text },
  fila: { flexDirection: "row", alignItems: "center", gap: 8 },
  numero: { flex: 1, minWidth: 0, paddingHorizontal: 8, textAlign: "center" },
  otra: { minHeight: 80, textAlignVertical: "top" },
  signo: { fontSize: 18, fontFamily: fonts.semibold, color: T.textSecondary },
});
