// Personal en sitio: el equipo de PowerChina (profesional técnico y gestor
// social, de una cuadrilla) y, si fueron, acompañantes de Sencia y de
// Interventoría. No firman los recuadros del acta: quedan en observaciones y
// sus firmas se suben como evidencia fotográfica (ver FtpuploadServices.js).
//
// Al elegir la cuadrilla se precargan nombre, cédula, cargo y firma de las
// dos personas (desde el panel). En el acta queda dicho que la firma fue
// precargada; si la persona está, puede "Firmar aquí" para reemplazarla.
import React, { useEffect, useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, Image, ActivityIndicator } from "react-native";
import { Feather } from "@expo/vector-icons";
import SignaturePad from "./SignaturePad";
import ToggleField from "./ToggleField";
import { colors as T, INPUT_HEIGHT } from "@/constants/theme";
import { Cuadrilla, actualizarCuadrillas, cuadrillasGuardadas } from "@/services/cuadrillas";

export interface PersonaSitio {
  nombre: string;
  cedula: string;
  cargo:  string;
  celular?: string;      // opcional (dic 2026): contacto, no se exige
  correo?:  string;
  firma:  string | null;
  precargada?: boolean;  // la firma vino de la cuadrilla, no se hizo en este acta
}

export interface Acompanante extends PersonaSitio { activo: boolean }

export interface PersonalSitio {
  cuadrillaId:   number | null;
  cuadrilla:     string;          // nombre, p. ej. "Cuadrilla 1"
  tecnico:       PersonaSitio;    // Residente Civil
  social:        PersonaSitio;    // Profesional Social (gestor social)
  sencia:        Acompanante;
  interventoria: Acompanante;
}

const persona = (cargo = ""): PersonaSitio => ({ nombre: "", cedula: "", cargo, celular: "", correo: "", firma: null, precargada: false });

export const PERSONAL_SITIO_VACIO: PersonalSitio = {
  cuadrillaId: null,
  cuadrilla: "",
  tecnico: persona("Residente Civil"),
  social: persona("Profesional Social"),
  sencia: { ...persona(), activo: false },
  interventoria: { ...persona(), activo: false },
};

/** ¿Están las firmas obligatorias (técnico y gestor social) y las de los acompañantes activos? */
export const faltantesPersonalSitio = (p: PersonalSitio): string[] => {
  const f: string[] = [];
  const revisar = (x: PersonaSitio, rol: string) => {
    if (!x.nombre.trim()) f.push(`${rol}: nombre`);
    if (!x.firma) f.push(`${rol}: firma`);
  };
  revisar(p.tecnico, "Profesional técnico");
  revisar(p.social, "Gestor social");
  if (p.sencia.activo) revisar(p.sencia, "Acompañante de Sencia");
  if (p.interventoria.activo) revisar(p.interventoria, "Acompañante de Interventoría");
  return f;
};

interface Props {
  value: PersonalSitio;
  onChange: (p: PersonalSitio) => void;
  token?: string | null;
}

function Campo({ label, ...rest }: { label: string } & React.ComponentProps<typeof TextInput>) {
  const [foco, setFoco] = useState(false);
  return (
    <View style={styles.campo}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        autoCorrect
        spellCheck
        {...rest}
        placeholderTextColor={T.textSecondary}
        style={[styles.input, foco && styles.inputFoco]}
        onFocus={() => setFoco(true)}
        onBlur={() => setFoco(false)}
      />
    </View>
  );
}

function BloquePersona({
  titulo, p, onChange, cuadrilla,
}: { titulo: string; p: PersonaSitio; onChange: (p: PersonaSitio) => void; cuadrilla?: string }) {
  const set = (k: keyof PersonaSitio, v: any) => onChange({ ...p, [k]: v });
  return (
    <View style={styles.bloque}>
      <Text style={styles.bloqueTitulo}>{titulo}</Text>
      <Campo label="Nombre completo" placeholder="Nombre y apellidos" value={p.nombre}
        onChangeText={(v) => set("nombre", v)} />
      <View style={styles.fila}>
        <View style={{ flex: 1 }}>
          <Campo label="Cédula" placeholder="Ej. 12345678" keyboardType="numeric" value={p.cedula}
            onChangeText={(v) => set("cedula", v.replace(/\D/g, ""))} />
        </View>
        <View style={{ flex: 1 }}>
          <Campo label="Cargo" placeholder="Cargo" value={p.cargo} onChangeText={(v) => set("cargo", v)} />
        </View>
      </View>
      <View style={styles.fila}>
        <View style={{ flex: 1 }}>
          <Campo label="Celular (opcional)" placeholder={cuadrilla ? "No está en la cuadrilla: pídelo" : "Ej. 3001234567"} keyboardType="phone-pad" maxLength={15}
            value={p.celular ?? ""} onChangeText={(v) => set("celular", v.replace(/\D/g, ""))} />
        </View>
        <View style={{ flex: 1 }}>
          <Campo label="Correo (opcional)" placeholder={cuadrilla ? "No está en la cuadrilla: pídelo" : "correo@ejemplo.com"} keyboardType="email-address"
            autoCapitalize="none" autoCorrect={false} value={p.correo ?? ""} onChangeText={(v) => set("correo", v.trim())} />
        </View>
      </View>

      <Text style={styles.label}>Firma</Text>
      {p.precargada && p.firma ? (
        <View style={styles.precargada}>
          <Image source={{ uri: p.firma }} style={styles.firmaImg} resizeMode="contain" />
          <View style={styles.precargadaPie}>
            <Feather name="paperclip" size={13} color={T.primary} />
            <Text style={styles.precargadaTxt}>
              Firma precargada de {cuadrilla || "la cuadrilla"}. Quedará anotado en observaciones.
            </Text>
          </View>
          <Pressable style={styles.btnSec} onPress={() => onChange({ ...p, firma: null, precargada: false })}
            accessibilityRole="button">
            <Feather name="edit-3" size={14} color={T.primary} />
            <Text style={styles.btnSecTxt}>Firmar aquí en su lugar</Text>
          </Pressable>
        </View>
      ) : (
        <SignaturePad value={p.firma} nombre={p.nombre}
          onSignatureChange={(sig) => onChange({ ...p, firma: sig, precargada: false })} />
      )}
      {p.firma && !p.precargada && (
        <View style={styles.ok}>
          <Feather name="check-circle" size={13} color="#2E7D32" />
          <Text style={styles.okTxt}>Firma capturada</Text>
        </View>
      )}
    </View>
  );
}

export default function PersonalSitioSection({ value, onChange, token }: Props) {
  const [cuadrillas, setCuadrillas] = useState<Cuadrilla[]>([]);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refrescar = async () => {
    setCargando(true); setError(null);
    try {
      const lista = await actualizarCuadrillas(token);
      setCuadrillas(lista);
      setGuardadoEn(new Date().toISOString());
    } catch {
      setError("Sin conexión: se muestran las cuadrillas guardadas en el celular.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cuadrillasGuardadas().then((g) => { setCuadrillas(g.cuadrillas); setGuardadoEn(g.guardadoEn); });
    refrescar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const elegir = (c: Cuadrilla | null) => {
    if (!c) {
      onChange({ ...value, cuadrillaId: null, cuadrilla: "",
        tecnico: persona("Residente Civil"), social: persona("Profesional Social") });
      return;
    }
    // Celular/correo vienen de la cuadrilla; si allá están vacíos se dejan
    // para escribirlos aquí y al enviar el acta se completan en la cuadrilla.
    const desde = (x: Cuadrilla["tecnico"], cargo: string, antes: PersonaSitio): PersonaSitio => ({
      nombre: x.nombre ?? "", cedula: x.cedula ?? "", cargo: x.cargo || cargo,
      celular: x.celular || antes.celular || "", correo: x.correo || antes.correo || "",
      firma: x.firma ?? null, precargada: !!x.firma,
    });
    onChange({
      ...value,
      cuadrillaId: c.id,
      cuadrilla: c.nombre,
      tecnico: desde(c.tecnico, "Residente Civil", value.tecnico),
      social: desde(c.social, "Profesional Social", value.social),
    });
  };

  const fechaCache = guardadoEn ? new Date(guardadoEn).toLocaleDateString("es-CO") : null;

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.cabCuadrilla}>
        <Text style={styles.label}>Equipo PowerChina</Text>
        <Pressable onPress={refrescar} hitSlop={10} disabled={cargando} accessibilityRole="button"
          accessibilityLabel="Actualizar cuadrillas">
          {cargando ? <ActivityIndicator size="small" color={T.primary} />
            : <Feather name="refresh-cw" size={16} color={T.primary} />}
        </Pressable>
      </View>
      <View style={styles.chips}>
        {cuadrillas.map((c) => {
          const sel = value.cuadrillaId === c.id;
          return (
            <Pressable key={c.id} onPress={() => elegir(c)}
              style={[styles.chip, sel && styles.chipSel]}
              accessibilityRole="button" accessibilityState={{ selected: sel }}>
              <Text style={[styles.chipTxt, sel && styles.chipTxtSel]}>{c.nombre}</Text>
            </Pressable>
          );
        })}
        <Pressable onPress={() => elegir(null)}
          style={[styles.chip, value.cuadrillaId === null && styles.chipSel]} accessibilityRole="button">
          <Text style={[styles.chipTxt, value.cuadrillaId === null && styles.chipTxtSel]}>Llenar a mano</Text>
        </Pressable>
      </View>
      {(error || (!cuadrillas.length && !cargando)) && (
        <Text style={styles.nota}>
          {error ?? "No hay cuadrillas guardadas. Conéctate y toca actualizar."}
          {fechaCache && cuadrillas.length ? ` (copia del ${fechaCache})` : ""}
        </Text>
      )}

      <BloquePersona titulo="Profesional técnico (Residente Civil)" p={value.tecnico} cuadrilla={value.cuadrilla}
        onChange={(p) => onChange({ ...value, tecnico: p })} />
      <BloquePersona titulo="Gestor social (Profesional Social)" p={value.social} cuadrilla={value.cuadrilla}
        onChange={(p) => onChange({ ...value, social: p })} />

      <ToggleField label="¿Acompañante de Sencia?" description="Opcional: si hubo alguien de Sencia en la visita, firma aquí."
        value={value.sencia.activo} onChange={(v) => onChange({ ...value, sencia: { ...value.sencia, activo: v } })} />
      {value.sencia.activo && (
        <BloquePersona titulo="Acompañante de Sencia" p={value.sencia}
          onChange={(p) => onChange({ ...value, sencia: { ...value.sencia, ...p } })} />
      )}

      <ToggleField label="¿Acompañante de Interventoría?" description="Opcional: si hubo alguien de Interventoría en la visita, firma aquí."
        value={value.interventoria.activo}
        onChange={(v) => onChange({ ...value, interventoria: { ...value.interventoria, activo: v } })} />
      {value.interventoria.activo && (
        <BloquePersona titulo="Acompañante de Interventoría" p={value.interventoria}
          onChange={(p) => onChange({ ...value, interventoria: { ...value.interventoria, ...p } })} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  campo: { gap: 8, marginBottom: 12 },
  label: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: T.textSecondary },
  input: {
    backgroundColor: T.background, borderRadius: 12, borderWidth: 1, borderColor: T.borderStrong, minHeight: INPUT_HEIGHT,
    paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, fontFamily: "Inter_400Regular", color: T.text,
  },
  inputFoco: { borderColor: T.bengala, borderWidth: 2, paddingHorizontal: 13 },
  fila: { flexDirection: "row", gap: 12 },
  bloque: { borderWidth: 1, borderColor: T.border, borderRadius: 14, padding: 14, gap: 4, backgroundColor: T.white },
  bloqueTitulo: { fontSize: 15, fontFamily: "Inter_700Bold", color: T.text, marginBottom: 10 },
  cabCuadrilla: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: T.borderStrong, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: T.background },
  chipSel: { backgroundColor: T.primary, borderColor: T.primary },
  chipTxt: { fontSize: 14, fontFamily: "Inter_500Medium", color: T.text },
  chipTxtSel: { color: T.white },
  nota: { fontSize: 12.5, fontFamily: "Inter_400Regular", color: T.textSecondary },
  precargada: { borderWidth: 1, borderColor: T.border, borderRadius: 12, padding: 10, gap: 8, backgroundColor: T.background },
  firmaImg: { width: "100%", height: 110, backgroundColor: T.white, borderRadius: 8 },
  precargadaPie: { flexDirection: "row", gap: 6, alignItems: "flex-start", backgroundColor: T.euforia, borderRadius: 8, padding: 8 },
  precargadaTxt: { flex: 1, fontSize: 12.5, fontFamily: "Inter_500Medium", color: T.text },
  btnSec: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingVertical: 6 },
  btnSecTxt: { fontSize: 13.5, fontFamily: "Inter_600SemiBold", color: T.primary, textDecorationLine: "underline" },
  ok: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  okTxt: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#2E7D32" },
});
