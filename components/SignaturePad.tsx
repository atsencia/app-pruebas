import React, { useRef, useState, useCallback, useEffect } from "react";
import {
  View,
  PanResponder,
  StyleSheet,
  Pressable,
  Text,
  Alert,
  Image,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { Feather } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import ViewShot from "react-native-view-shot";

const C = Colors.light;

interface Point {
  x: number;
  y: number;
}

interface Props {
  // Firma a mano: paths SVG separados por "|". Firma con el nombre: PNG en
  // data URI (data:image/png;base64,...), igual que la firma por link.
  onSignatureChange: (firma: string | null) => void;
  // La firma que ya está en el formulario. El pad se desmonta cuando se cierra
  // la sección (y al abrir un borrador), así que con esto la vuelve a mostrar.
  value?: string | null;
  // Nombre del firmante (el input de arriba). Habilita "Firmar con el nombre".
  nombre?: string;
}

export const FUENTE_FIRMA_NOMBRE = "GreatVibes_400Regular";

type Modo = "dibujo" | "nombre" | "imagen";

// Dic 2026: por ahora todas las firmas son con el dedo. Las que ya se hicieron
// con el nombre se siguen mostrando y subiendo; solo se oculta el botón.
const FIRMA_CON_NOMBRE = false;

// Traduce una firma guardada al estado del pad:
// - "M…|M…": trazos SVG → se vuelven a dibujar y se puede seguir firmando.
// - "data:image/png…": firma con el nombre → vuelve al modo nombre.
// - http(s)/file/content: firma ya subida (al editar un acta) → se muestra la imagen.
const desdeValor = (v?: string | null): { modo: Modo; paths: string[]; imagen: string | null } => {
  if (!v) return { modo: "dibujo", paths: [], imagen: null };
  if (v.startsWith("data:")) return { modo: "nombre", paths: [], imagen: null };
  if (/^(https?|file|content):/.test(v)) return { modo: "imagen", paths: [], imagen: v };
  return { modo: "dibujo", paths: v.split("|").filter(Boolean), imagen: null };
};

export default function SignaturePad({ onSignatureChange, nombre = "", value }: Props) {
  const inicial = useRef(desdeValor(value)).current;
  const [paths, setPaths] = useState<string[]>(inicial.paths);
  // "dibujo": firma con el dedo. "nombre": el nombre en cursiva, capturado como PNG.
  // "imagen": firma que ya venía como archivo/URL; para cambiarla, "Limpiar".
  const [modo, setModo] = useState<Modo>(inicial.modo);
  const [imagen, setImagen] = useState<string | null>(inicial.imagen);
  const modoRef = useRef(modo);
  modoRef.current = modo;
  const shotRef = useRef<ViewShot>(null);
  const nombreFirma = nombre.trim();
  const currentPath = useRef<Point[]>([]);
  const allPaths = useRef<string[]>(inicial.paths);

  // Lo último que el pad le pasó al formulario. Si `value` cambia por otra vía
  // (se carga un borrador con la sección abierta), se vuelve a sincronizar.
  const ultimoEmitido = useRef<string | null | undefined>(value);
  const emitir = useCallback((firma: string | null) => {
    ultimoEmitido.current = firma;
    onSignatureChange(firma);
  }, [onSignatureChange]);
  // El PanResponder se crea una sola vez: usa siempre el emitir actual.
  const emitirRef = useRef(emitir);
  emitirRef.current = emitir;
  useEffect(() => {
    if (value === ultimoEmitido.current) return;
    ultimoEmitido.current = value;
    const e = desdeValor(value);
    allPaths.current = e.paths;
    setPaths(e.paths);
    setImagen(e.imagen);
    setModo(e.modo);
  }, [value]);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  const pointsToPath = (points: Point[]): string => {
    if (points.length === 0) return "";
    if (points.length === 1) {
      return `M${points[0].x},${points[0].y} L${points[0].x + 0.1},${points[0].y}`;
    }
    let d = `M${points[0].x},${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      d += ` L${points[i].x},${points[i].y}`;
    }
    return d;
  };

  // Guarda el trazo y le pasa la firma completa al formulario. Antes se
  // emitía en onTouchEnd, que llega ANTES de guardar el último trazo: una
  // firma de un solo trazo nunca llegaba y a las demás les faltaba el último.
  const terminarTrazo = () => {
    const pathStr = pointsToPath(currentPath.current);
    currentPath.current = [];
    if (pathStr) {
      allPaths.current = [...allPaths.current, pathStr];
      setPaths([...allPaths.current]);
    }
    if (modoRef.current === "dibujo" && allPaths.current.length > 0) {
      emitirRef.current(allPaths.current.join("|"));
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      // Con la firma por nombre puesta no se dibuja encima (primero "Limpiar").
      onStartShouldSetPanResponder: () => modoRef.current === "dibujo",
      onMoveShouldSetPanResponder: () => modoRef.current === "dibujo",
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        currentPath.current = [{ x: locationX, y: locationY }];
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        currentPath.current.push({ x: locationX, y: locationY });
        const pathStr = pointsToPath(currentPath.current);
        const preview = [...allPaths.current, pathStr];
        setPaths(preview);
      },
      // Dentro de un ScrollView, sin esto un trazo vertical lo toma el scroll
      // y el trazo se pierde.
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderRelease: () => terminarTrazo(),
      onPanResponderTerminate: () => terminarTrazo(),
    })
  ).current;

  const clearSignature = useCallback(() => {
    allPaths.current = [];
    setPaths([]);
    setImagen(null);
    setModo("dibujo");
    emitir(null);
  }, [emitir]);

  const firmarConNombre = () => {
    if (!nombreFirma) {
      Alert.alert("Falta el nombre", "Escribe primero el nombre del firmante.");
      return;
    }
    allPaths.current = [];
    setPaths([]);
    setImagen(null);
    setModo("nombre");
  };

  // En modo nombre la firma es la vista previa capturada como PNG; se vuelve a
  // capturar si cambia el nombre, para que la firma siempre diga lo que se ve.
  useEffect(() => {
    if (modo !== "nombre") return;
    if (!nombreFirma) {
      emitir(null);
      return;
    }
    let cancelado = false;
    // Un momento para que el texto termine de dibujarse antes de capturarlo.
    const t = setTimeout(async () => {
      try {
        const uri = await shotRef.current?.capture?.();
        if (!cancelado && uri) emitir(uri);
      } catch (e: any) {
        console.warn("[SignaturePad] no se pudo capturar la firma:", e?.message);
      }
    }, 150);
    return () => { cancelado = true; clearTimeout(t); };
    // onSignatureChange cambia en cada render del formulario; no debe recapturar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo, nombreFirma, dimensions.width]);

  const isEmpty = paths.length === 0 && modo === "dibujo";

  return (
    <View style={styles.container}>
      <View
        style={styles.padWrapper}
        onLayout={(e) =>
          setDimensions({
            width: e.nativeEvent.layout.width,
            height: e.nativeEvent.layout.height,
          })
        }
        {...panResponder.panHandlers}
      >
        {dimensions.width > 0 && (
          <Svg
            width={dimensions.width}
            height={dimensions.height}
            style={StyleSheet.absoluteFill}
          >
            {paths.map((d, i) => (
              <Path
                key={i}
                d={d}
                stroke={C.primary}
                strokeWidth={2.5}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </Svg>
        )}
        {modo === "imagen" && imagen && (
          <Image
            source={{ uri: imagen }}
            style={StyleSheet.absoluteFill}
            resizeMode="contain"
            accessibilityLabel="Firma guardada"
          />
        )}
        {modo === "nombre" && dimensions.width > 0 && (
          <ViewShot
            ref={shotRef}
            options={{ format: "png", quality: 1, result: "data-uri" }}
            style={[styles.nombreShot, { width: dimensions.width, height: dimensions.height }]}
          >
            <Text
              style={styles.nombreTexto}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.3}
            >
              {nombreFirma}
            </Text>
          </ViewShot>
        )}
        {isEmpty && (
          <View style={styles.placeholder} pointerEvents="none">
            <Feather name="edit-3" size={22} color={C.textSecondary} />
            <Text style={styles.placeholderText}>Firme en este espacio</Text>
          </View>
        )}
      </View>
      <View style={[styles.acciones, !FIRMA_CON_NOMBRE && { justifyContent: "flex-end" }]}>
        {FIRMA_CON_NOMBRE && (
        <Pressable
          style={({ pressed }) => [
            styles.nombreBtn,
            modo === "nombre" && styles.nombreBtnActivo,
            pressed && { opacity: 0.6 },
          ]}
          onPress={firmarConNombre}
          accessibilityRole="button"
          accessibilityLabel="Firmar con el nombre"
        >
          <Feather name="type" size={14} color={C.primary} />
          <Text style={styles.nombreBtnText}>Firmar con el nombre</Text>
        </Pressable>
        )}
        <Pressable
          style={({ pressed }) => [styles.clearBtn, pressed && { opacity: 0.6 }]}
          onPress={clearSignature}
          accessibilityRole="button"
          accessibilityLabel="Limpiar firma"
        >
          <Feather name="trash-2" size={14} color={C.error} />
          <Text style={styles.clearText}>Limpiar</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  padWrapper: {
    height: 170,
    backgroundColor: "#F7F7F7",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#B0B0B0",
    borderStyle: "dashed",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  placeholder: {
    alignItems: "center",
    gap: 6,
  },
  placeholderText: {
    fontSize: 13,
    color: C.textSecondary,
    fontFamily: "Inter_400Regular",
  },
  nombreShot: {
    position: "absolute",
    top: 0,
    left: 0,
    // Fondo blanco: la captura es la imagen que queda en el acta.
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  nombreTexto: {
    fontFamily: FUENTE_FIRMA_NOMBRE,
    fontSize: 52,
    color: "#000",
    textAlign: "center",
  },
  acciones: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  nombreBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.primary,
  },
  nombreBtnActivo: {
    backgroundColor: "#F7F7F7",
  },
  nombreBtnText: {
    fontSize: 14,
    color: C.primary,
    fontFamily: "Inter_600SemiBold",
  },
  clearBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  clearText: {
    fontSize: 14,
    color: "#601200",
    fontFamily: "Inter_600SemiBold",
  },
});
