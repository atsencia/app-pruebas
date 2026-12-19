// Marca de agua de las fotos: brújula + coordenadas + fecha a la izquierda y
// los logos (PowerChina y Sencia) a la derecha, abajo. Es el mismo componente
// en la cámara (en vivo) y en WatermarkProcessor (quemado en la foto), así que
// lo que se ve al disparar es lo que queda.
//
// Todo se mide en "unidades" de un lienzo de 1080 de ancho y se multiplica por
// `escala`: en la foto (1080×1440) escala = 1; en la cámara, el ancho de la
// vista previa / 1080.
import React, { useEffect, useRef } from "react";
import { View, Text, Image, StyleSheet } from "react-native";
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from "react-native-svg";
import {
  MarcaGeo, formatearCoordenadas, formatearMomento, formatearRumbo,
} from "@/lib/geoMarca";
import { MapaMarca, TAM_TESELA, MEDIA_VENTANA, enCirculo } from "@/lib/teselas";
import { predioEn, etiquetaPredio } from "@/lib/predios";

const LOGO_POWERCHINA = require("../assets/images/marca/powerchina.png");
const LOGO_SENCIA     = require("../assets/images/marca/sencia-oscuro.png");

interface Props {
  marca: MarcaGeo;
  escala: number;
  /** En la cámara: aviso para mover el celular en ocho si la brújula está descalibrada. */
  avisoCalibrar?: boolean;
  /** Se llama cuando las teselas del mini mapa ya cargaron (o de una vez si no hay). */
  onMapaListo?: () => void;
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

/**
 * Mini mapa circular del tamaño de la brújula: mapa de MapTiler al norte, el
 * contorno del lote del proyecto (KMZ), un cono hacia donde mira la cámara y
 * el punto de la foto en el centro.
 */
function MiniMapa({ mapa, lat, lng, rumbo, tam, onListo }: {
  mapa: MapaMarca; lat: number; lng: number; rumbo: number | null; tam: number; onListo?: () => void;
}) {
  const s = tam / (2 * MEDIA_VENTANA);
  const lado = TAM_TESELA * s;
  const cargadas = useRef(0);
  const avisado = useRef(false);
  useEffect(() => { cargadas.current = 0; avisado.current = false; }, [mapa.teselas.join()]);
  const unaMas = () => {
    cargadas.current += 1;
    if (cargadas.current >= mapa.teselas.length && !avisado.current) { avisado.current = true; onListo?.(); }
  };

  const lote = predioEn(lat, lng);
  const puntosLote = lote?.anillo.map(([x, y]) => {
    const p = enCirculo(mapa, y, x, tam);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(" ");
  const c = tam / 2;
  const largo = tam * 0.34;
  const cono = (a: number) => {
    const r = ((a - 90) * Math.PI) / 180;
    return `${(c + largo * Math.cos(r)).toFixed(1)} ${(c + largo * Math.sin(r)).toFixed(1)}`;
  };

  return (
    <View style={{ width: tam, height: tam, borderRadius: tam / 2, overflow: "hidden", backgroundColor: "#ddd" }}>
      {mapa.teselas.map((uri, i) => (
        <Image key={uri} source={{ uri }} onLoad={unaMas} onError={unaMas} fadeDuration={0}
          style={{
            position: "absolute", width: lado, height: lado,
            left: ((i % 2) * TAM_TESELA - mapa.bx) * s + c,
            top: (Math.floor(i / 2) * TAM_TESELA - mapa.by) * s + c,
          }} />
      ))}
      <Svg width={tam} height={tam} style={StyleSheet.absoluteFill}>
        {puntosLote && <Polygon points={puntosLote} fill="rgba(255,92,36,0.18)" stroke="#FF5C24" strokeWidth={tam * 0.022} />}
        {rumbo !== null && (
          <Path d={`M${c} ${c} L${cono(rumbo - 28)} L${cono(rumbo + 28)} Z`} fill="rgba(22,22,22,0.35)" />
        )}
        <Circle cx={c} cy={c} r={tam * 0.06} fill="#E4002B" stroke="#fff" strokeWidth={tam * 0.022} />
        <Circle cx={c} cy={c} r={tam / 2 - tam * 0.012} fill="none" stroke="#fff" strokeWidth={tam * 0.024} />
      </Svg>
    </View>
  );
}

export default function MarcaAgua({ marca, escala, avisoCalibrar, onMapaListo }: Props) {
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
    !hayGps ? (marca.origen === "galeria" ? "De galería, sin GPS" : "Buscando GPS…") : null,
  ].filter(Boolean).join("   ·   ");
  if (detalle) lineas.push(detalle);
  const mapa = hayGps ? marca.mapa ?? null : null;
  const lote = hayGps ? predioEn(marca.latitud!, marca.longitud!) : null;
  if (lote) lineas.push(`${etiquetaPredio(lote)}   ·   ${lote.dir}`);

  // Sin mini mapa no hay teselas que esperar.
  useEffect(() => { if (!mapa) onMapaListo?.(); }, [mapa, onMapaListo]);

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
          {mapa && (
            <View style={{ alignItems: "center", gap: u(3) }}>
              <MiniMapa mapa={mapa} lat={marca.latitud!} lng={marca.longitud!} rumbo={marca.rumbo}
                tam={u(104)} onListo={onMapaListo} />
              {/* Atribución obligatoria de MapTiler / OpenStreetMap */}
              <Text style={[styles.txt, styles.credito, { fontSize: u(11) }]}>© MapTiler © OSM</Text>
            </View>
          )}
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
  credito: { opacity: 0.85, fontWeight: "500", letterSpacing: 0 },
  logos: { backgroundColor: "rgba(255,255,255,0.92)", alignItems: "center" },
  aviso: { alignSelf: "center", backgroundColor: "rgba(244,243,134,0.95)" },
  avisoTxt: { color: "#161616", fontWeight: "600" },
});
