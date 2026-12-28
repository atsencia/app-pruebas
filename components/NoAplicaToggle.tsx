import React from "react";
import { Alert, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { colors as T } from "@/constants/theme";

const explicar = () => Alert.alert(
  "¿Cuándo usar \"No aplica\"?",
  "Cuando el propietario no tiene ese dato, no lo quiso dar o el predio es de una entidad. En el acta sale \"No aplica\". Sin correo no le llega el acta finalizada. No escribas correos ni números inventados.",
);

/** Interruptor pequeño que va debajo de un dato del dueño. */
export default function NoAplicaToggle({ dato, value, onChange, disabled = false }: {
  dato: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean;
}) {
  return (
    <View style={styles.fila}>
      <Switch
        value={value} onValueChange={onChange} disabled={disabled}
        trackColor={{ false: "#D9D9D9", true: T.lime }} ios_backgroundColor="#D9D9D9"
        style={styles.switch} accessibilityLabel={`${dato}: no aplica o no lo dio`}
      />
      <Text style={styles.txt}>No aplica o no lo dio</Text>
      <Pressable onPress={explicar} hitSlop={12} accessibilityRole="button" accessibilityLabel="Cuándo usar No aplica">
        <Feather name="info" size={17} color={T.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  switch: { transform: [{ scale: 0.8 }], marginLeft: -4 },
  txt: { fontSize: 13, fontFamily: "Inter_400Regular", color: T.textSecondary },
});
