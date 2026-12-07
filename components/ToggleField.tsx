import React from "react";
import { View, Text, StyleSheet, Switch, Platform } from "react-native";
import { colors as T } from "@/constants/theme";


interface Props {
  label: string;
  description?: string;
  value: boolean;
  onChange: (val: boolean) => void;
}

export default function ToggleField({ label, description, value, onChange }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.textBlock}>
        <Text style={styles.label}>{label}</Text>
        {description ? (
          <Text style={styles.description}>{description}</Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: "#D9D9D9", true: T.lime }}
        thumbColor={Platform.OS === "android" ? (value ? T.primary : "#fff") : undefined}
        ios_backgroundColor="#D9D9D9"
        accessibilityLabel={label}
        accessibilityRole="switch"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    minHeight: 48,
  },
  textBlock: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: T.text,
    lineHeight: 22,
  },
  description: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: T.textSecondary,
    lineHeight: 18,
  },
});
