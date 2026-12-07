import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";


type Props ={
    onChange?:(value:boolean)=> void;
};

export default function TrueFalseButton({ onChange}: Props) {
  const [value, setValue] = useState(null); // null | true | false

  const handlePress = (val: any) => {
    setValue(val);
    onChange && onChange(val);
  };

  return (
    <View style={styles.container}>
      
      <Pressable
        style={[
          styles.button,
          value === true && styles.trueActive
        ]}
        onPress={() => handlePress(true)}
        accessibilityRole="button"
        accessibilityState={{ selected: value === true }}
        accessibilityLabel="Verdadero"
      >
        <Text style={[
          styles.text,
          value === true && styles.activeText
        ]}>
          Verdadero
        </Text>
      </Pressable>

      <Pressable
        style={[
          styles.button,
          value === false && styles.falseActive
        ]}
        onPress={() => handlePress(false)}
        accessibilityRole="button"
        accessibilityState={{ selected: value === false }}
        accessibilityLabel="Falso"
      >
        <Text style={[
          styles.text,
          value === false && styles.activeText
        ]}>
          Falso
        </Text>
      </Pressable>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    gap: 8,
  },
  button: {
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#EBEBEB",
    backgroundColor: "#fff",
    alignItems: "center",
  },
  text: {
    color: "#6A6A6A",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },

  // Estados activos
  trueActive: {
    backgroundColor: "#161616",
    borderColor: "#161616",
  },
  falseActive: {
    backgroundColor: "#161616",
    borderColor: "#161616",
  },
  activeText: {
    color: "#fff",
  },
});
