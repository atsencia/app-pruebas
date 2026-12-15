// Marca de agua de las fotos: brújula + coordenadas + fecha a la izquierda y
// los logos (PowerChina y Sencia) a la derecha, abajo. Es el mismo componente
// en la cámara (en vivo) y en WatermarkProcessor (quemado en la foto), así que
// lo que se ve al disparar es lo que queda.
//
// Todo se mide en "unidades" de un lienzo de 1080 de ancho y se multiplica por
// `escala`: en la foto (1080×1440) escala = 1; en la cámara, el ancho de la
// vista previa / 1080.
import React from "react";
import { View, Text, Image, StyleSheet } from "react-native";
import Svg, { Circle, G, Line, Path, Text as SvgText } from "react-native-svg";
import {
  MarcaGeo, formatearCoordenadas, formatearMomento, formatearRumbo,
} from "@/lib/geoMarca";

const LOGO_POWERCHINA = require("../assets/images/marca/powerchina.png");
const LOGO_SENCIA     = require("../assets/images/marca/sencia-oscuro.png");

interface Props {
  marca: MarcaGeo;
  escala: number;
  /** En la cámara: aviso para mover el celular en ocho si la brújula está descalibrada. */
  avisoCalibrar?: boolean;
}

const proporcion = (src: number) => {
  const s = Image.resolveAssetSource(src);
  return s?.width && s?.height ? s.width / s.height : 4;
};

/** Rosa de los vientos girada para que su N apunte al norte real de la escena. */
function Rosa({ rumbo, tam }: { rumbo: number; tam: number }) {
  const c = 50;
  return (
    <Svg width={tam} height={tam} viewBox="0 0 100 100">
      <Circle cx={c} cy={c} r={47} fill="rgba(0,0,0,0.25)" stroke="#fff" strokeWidth={2.5} />
      <G rotation={-rumbo} origin={`${c}, ${c}`}>
        {Array.from({ length: 12 }).map((_, i) => (
          <Line
            key={i}
            x1={c} y1={6} x2={c} y2={i % 3 === 0 ? 15 : 11}
            stroke="#fff" strokeWidth={i % 3 === 0 ? 3 : 1.6}
            rotation={i * 30} origin={`${c}, ${c}`}
          />
        ))}
        {/* Aguja: punta norte en Bengala, sur blanca */}
        <Path d={`M${c} 18 L${c + 8} ${c} L${c - 8} ${c} Z`} fill="#FF5C24" />
        <Path d={`M${c} 82 L${c + 8} ${c} L${c - 8} ${c} Z`} fill="#fff" />
        <SvgText x={c} y={34} fill="#fff" fontSize={13} fontWeight="bold" textAnchor="middle"
          rotation={rumbo} origin={`${c}, 30`}>N</SvgText>
      </G>
      {/* Marca fija arriba = hacia donde mira la cámara */}
      <Path d={`M${c} 0 L${c + 6} 8 L${c - 6} 8 Z`} fill="#fff" />
      <Circle cx={c} cy={c} r={4} fill="#fff" />
    </Svg>
  );
}

export default function MarcaAgua({ marca, escala, avisoCalibrar }: Props) {
  const u = (n: number) => n * escala;
  const hayGps = marca.latitud !== null && marca.longitud !== null;
  const hayRumbo = marca.rumbo !== null;

  const altoPC = u(46);
  const altoSencia = u(30);

  const lineas: string[] = [];
  if (hayGps) lineas.push(formatearCoordenadas(marca.latitud!, marca.longitud!));
  const detalle = [
    hayRumbo ? `Rumbo ${formatearRumbo(marca.rumbo!)}` : null,
    marca.precision !== null ? `±${Math.round(marca.precision)} m` : null,
    !hayGps ? (marca.origen === "galeria" ? "Foto de galería sin GPS" : "Buscando GPS…") : null,
  ].filter(Boolean).join("   ·   ");
  if (detalle) lineas.push(detalle);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { padding: u(28), justifyContent: "flex-end" }]}>
      {avisoCalibrar && (
        <View style={[styles.aviso, { borderRadius: u(14), paddingHorizontal: u(20), paddingVertical: u(10), marginBottom: u(16) }]}>
          <Text style={[styles.avisoTxt, { fontSize: u(26) }]}>
            Brújula imprecisa: mueve el celular en forma de 8
          </Text>
        </View>
      )}
      <View style={styles.fila}>
        <View style={[styles.panel, { borderRadius: u(18), padding: u(14), gap: u(14) }]}>
          {hayRumbo && <Rosa rumbo={marca.rumbo!} tam={u(104)} />}
          <View style={{ gap: u(4), flexShrink: 1 }}>
            {lineas.map((l, i) => (
              <Text key={i} style={[styles.txt, { fontSize: u(i === 0 && hayGps ? 27 : 23) }]}>{l}</Text>
            ))}
            <Text style={[styles.txt, styles.fecha, { fontSize: u(25) }]}>{formatearMomento(marca.fecha)}</Text>
          </View>
        </View>

        <View style={[styles.logos, { borderRadius: u(18), paddingHorizontal: u(16), paddingVertical: u(12), gap: u(10) }]}>
          <Image source={LOGO_POWERCHINA} resizeMode="contain"
            style={{ height: altoPC, width: altoPC * proporcion(LOGO_POWERCHINA) }} />
          <Image source={LOGO_SENCIA} resizeMode="contain"
            style={{ height: altoSencia, width: altoSencia * proporcion(LOGO_SENCIA) }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 8 },
  panel: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(22,22,22,0.62)", flexShrink: 1 },
  txt: { color: "#fff", fontWeight: "600", letterSpacing: 0.2 },
  fecha: { opacity: 0.9, fontWeight: "500" },
  logos: { backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center" },
  aviso: { alignSelf: "center", backgroundColor: "rgba(244,243,134,0.95)" },
  avisoTxt: { color: "#161616", fontWeight: "600" },
});
