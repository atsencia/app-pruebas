import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Platform,
  Alert,
  Animated,
  TouchableOpacity,
} from "react-native";
import { router } from "expo-router";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/contexts/AuthContext";
import SignaturePad from "@/components/SignaturePad";
import { quitarM, conM, partirFrenteFondo, unirFrenteFondo } from "@/lib/metros";
import {
  CasoFirmaPropietario, ErroresFirmaPropietario, ASISTENTE_VACIO, AsistenteFirma,
  erroresFirmaPropietario, firmaPropietarioResuelta, normalizarCasoFirma,
} from "@/lib/firmaPropietario";
import MapPicker from "../components/MapPicker";
import PhotoPickerSection from "@/components/PhotoPickerSection";
import VideoPickerSection from "@/components/VideoPickerSection";
import ToggleField from "@/components/ToggleField";
import NoAplicaToggle from "@/components/NoAplicaToggle";
import { errorNoAplica, hayNoAplica, normalizarNoAplica, type CampoNoAplica, type NoAplica } from "@/lib/noAplica";
import Colors from "@/constants/colors";
import { colors as T, INPUT_HEIGHT } from "@/constants/theme";
import { API_BASE } from "@/constants/api";
import { useLocalSearchParams } from "expo-router";
import { useFormStore, useBorradores  } from '../store/zustand-state';
import { useUploadQueue } from '@/hooks/useUploadQueue';
import { generarIDUnico, firmasPersonalSitio } from '@/services/FtpuploadServices';
import PersonalSitioSection, { PERSONAL_SITIO_VACIO, PersonalSitio, faltantesPersonalSitio } from '@/components/PersonalSitioSection';
import { completarContactoCuadrilla } from '@/services/cuadrillas';
import VistaPreviaActa from '@/components/VistaPreviaActa';
import { OCULTOS } from '@/constants/camposOcultos';
import { precargarPlantillaActa } from '@/services/plantillaActa';
import QueueStatusBar from '@/components/QueueStatusBar';
import LoteMovistarArena from '@/components/LoteMovistarArena';
import { useLoteMovistarArena, CODIGO_PROYECTO_MOVISTAR, versionesDeLote, cabeceraDesdeActa } from '@/store/zustand-state';
import ElegirActaMadreModal, { ActaMadre } from '@/components/ElegirActaMadreModal';
import EncabezadoInicialModal, { fechaCorta } from '@/components/EncabezadoInicialModal';
import * as DocumentPicker from 'expo-document-picker';
import { useBorradoresActions } from '../hooks/useBorradoresActions';
import { usePredioTemplates } from '@/store/zustand-state';
import GuardarBorradorModal from '@/components/GuardarBorradorModal';
import TemplateSelector from '@/components/TemplateSelector';
import * as Crypto from 'expo-crypto'; 
const C             = Colors.light;
const SIDEBAR_WIDTH = 260;

// ─────────────────────────────────────────────
// TIPOS
// ─────────────────────────────────────────────

export interface FirmaPersona {
  nombre: string;
  cedula: string;
  cargo:  string;
  firma:  string | null;
}

export interface FirmaPropietarioPredio extends CasoFirmaPropietario {
  nombre:   string;
  correo:   string;
  celular:  string;
  firma:    string | null;
}

export interface VideoItem {
  uri:       string;
  thumbnail: string | null;
  duration:  number | null;
  filename:  string;
}

export interface FormData {
  tipoActa: "inicio" | "seguimiento" | "cierre" | "";
  nombre:     string;
  cedula:     string;
  direccion:  string;
  telefono:   string;
  propCorreo: string;
  tieneZona:  boolean;
  zonaDesc:   string;
  interCorreo: string;
  interNombre: string;
  interCargo:  string;
  firmaConcesionario:    FirmaPersona;
  firmaProfesional:      FirmaPersona;
  firmaPropietarioPredio: FirmaPropietarioPredio;
  latitud:  number | null;
  longitud: number | null;
  longitudFrenteYFondo: string;
  numeroPisos:          string;
  estrato:              string;
  anioConstruccion:     string;
  estaOcupada:          boolean;
  servicioAgua:           string;
  servicioAlcantarillado: string;
  servicioEnergia:        string;
  servicioTelefono:       string;
  servicioGas:            string;
  servicioOtros:          string;
  usoResidencial:   string;
  usoComercial:     string;
  usoIndustrial:    string;
  usoInstitucional: string;
  usoRecreacional:  string;
  usoBaldio:        string;
  usoBIC:           string;
  usoMixto:         string;
  usoOtro:          string;
  tieneGaraje:          boolean;
  cantidadGarajes:      string;
  usoGaraje:            string;
  usoGarajeComercial:   string;
  usoGarajeResidencial: string;
  anchoAccesoVehicular: string;
  fisurasCerradas:     boolean;
  fisurasCerradasDesc: string;
  fisurasAbiertas:     boolean;
  fisurasAbiertasDesc: string;
  grietas:             boolean;
  grietasDesc:         string;
  // Formato AYS-GESO (dic 2026), ítems 3.2 a 3.5. Opcionales.
  humedadesDesc:       string;
  marcosPuertasDesc:   string;
  marcosVentanasDesc:  string;
  roturasVidrioDesc:   string;
  acabadosPisos: string;
  estadoFachada: string;
  verticalidad:      boolean;
  verticalidadNotas: string;
  planTopografico:          boolean;
  observacionesProfesional: string;
  fotos:        { uri: string; descripcion: string }[];
  fotosFachada: { uri: string; descripcion: string }[];
  videos:       VideoItem[];
  documentosAdicionales: { uri: string; nombre: string; descripcion: string }[];
  tipoRegistro:   'normal' | 'acta_madre' | 'zona_proyecto';
  codigoProyecto: string;
  encabezadoVersion: number | null;
  actaMadreUuid: string | null;
  personalSitio: PersonalSitio | null;
  revisionPropietario: { fecha: string } | null;
  propietarioNoAplica: NoAplica | null;
}

interface FieldErrors extends ErroresFirmaPropietario {
  noAplicaMotivo?: string;
  nombre?:    string;
  cedula?:    string;
  direccion?: string;
}

// ─────────────────────────────────────────────
// CONSTANTES
// ─────────────────────────────────────────────

// El backend arma las URLs de fotos/videos/firmas con el host de la petición y
// un prefijo "/backend/" fijo, que solo existe detrás del nginx del dominio
// principal: por :9000 (donde pega el app) esa ruta da 404, las miniaturas
// salen en blanco y, al re-subir un acta editada, esos archivos no se podían
// bajar y se perdían. Igual que el panel (acta_data.js: urlLocal), nos
// quedamos con el tramo "/api/registros/..." sobre el API_BASE del app.
const urlDelServidor = (url?: string | null) => {
  if (typeof url !== "string") return url;
  const i = url.indexOf("/api/registros/");
  return i === -1 ? url : `${API_BASE}${url.slice(i)}`;
};
const conFirmaLocal = <T extends { firma?: string | null }>(firmante?: T | null) =>
  firmante ? { ...firmante, firma: urlDelServidor(firmante.firma) ?? null } : firmante;

const TIPO_ACTA_OPTIONS: { value: FormData["tipoActa"]; label: string }[] = [
  { value: "inicio",      label: "Inicio"      },
  { value: "seguimiento", label: "Seguimiento" },
  { value: "cierre",      label: "Cierre"      },
];

const SERVICIOS = [
  { key: "servicioAgua",           label: "Agua"           },
  { key: "servicioAlcantarillado", label: "Alcantarillado" },
  { key: "servicioEnergia",        label: "Energía"        },
  { key: "servicioTelefono",       label: "Teléfono"       },
  { key: "servicioGas",            label: "Gas"            },
] as const;

const USOS_ACTUALES = [
  { key: "usoResidencial",   label: "Residencial"              },
  { key: "usoComercial",     label: "Comercial"                },
  { key: "usoIndustrial",    label: "Industrial"               },
  { key: "usoInstitucional", label: "Institucional"            },
  { key: "usoRecreacional",  label: "Recreacional"             },
  { key: "usoBaldio",        label: "Baldío"                   },
  { key: "usoBIC",           label: "Bien de Interés Cultural" },
  { key: "usoMixto",         label: "Mixto"                    },
  { key: "usoOtro",          label: "Otro ¿cuál?"              },
] as const;

const SIDEBAR_ITEMS: { icon: any; label: string; route: string; description: string }[] = [
  { icon: "upload-cloud", label: "Cola de subida",    route: "/queue",         description: "Ver estado de los envíos"  },
  { icon: "search",       label: "Buscar registros",  route: "/search",        description: "Consultar actas existentes"},
];

const SERVICIO_OPTIONS = ["Si", "No", "No Aplica"];

// Uso actual del predio: texto libre (antes era un select Si/No/N/A).
// Vacío o solo espacios → "N/A"; si escribió algo se envía tal cual, con
// un tope de USO_MAX_CHARS (el mismo que aplica el acta al mostrarlo).
const USO_MAX_CHARS = 70;
const textoUso = (v?: string) => (v ?? "").trim().slice(0, USO_MAX_CHARS).trim() || "N/A";

// ─────────────────────────────────────────────
// SUB-COMPONENTE: SELECT FIELD
// ─────────────────────────────────────────────

interface SelectFieldProps {
  label:    string;
  value:    string;
  options:  string[];
  onChange: (v: string) => void;
  defaultEmpty?: string;
}

function SelectField({ label, value, options, onChange, defaultEmpty }: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const displayValue = value || defaultEmpty || options[0];
  return (
    <View style={styles.fieldContainer}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable
        style={[styles.input, styles.selectBtn, open && styles.inputFocused]}
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${displayValue}`}
      >
        <Text style={[styles.selectBtnText, !value && { color: C.textSecondary }]}>{displayValue}</Text>
        <Feather name={open ? "chevron-up" : "chevron-down"} size={18} color={C.textSecondary} />
      </Pressable>
      {open && (
        <View style={styles.selectDropdown}>
          {options.map((opt) => (
            <Pressable
              key={opt}
              style={[styles.selectOption, value === opt && styles.selectOptionActive]}
              onPress={() => { onChange(opt); setOpen(false); }}
              accessibilityRole="button"
              accessibilityState={{ selected: value === opt }}
            >
              <Text style={[styles.selectOptionText, value === opt && styles.selectOptionTextActive]}>{opt}</Text>
              {value === opt && <Feather name="check" size={16} color={C.primary} />}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────
// METROS: frente, fondo y ancho de acceso se escriben como número y se guardan
// con la "M" ya concatenada ("10 M x 20 M", "3.5 M"), que es lo que sale en el
// acta y el Excel. Los valores viejos sin "M" se muestran tal cual.
// ─────────────────────────────────────────────

/** Campo numérico con la "M" de metros a la derecha. */
function InputMetros({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <View style={styles.metrosWrap}>
      <Input style={[styles.input, styles.metrosInput]} placeholder={placeholder} placeholderTextColor={C.textSecondary}
        value={value} onChangeText={(v) => onChange(v.replace(/[^\d.,]/g, ""))} keyboardType="decimal-pad" />
      <Text style={styles.metrosSufijo}>M</Text>
    </View>
  );
}

// ─────────────────────────────────────────────
// SUB-COMPONENTE: INPUT (TextInput con borde que se oscurece al enfocar)
// ─────────────────────────────────────────────

function Input({ style, onFocus, onBlur, ...rest }: React.ComponentProps<typeof TextInput>) {
  const [focused, setFocused] = useState(false);
  // Autocorrector y corrección ortográfica del teclado en los campos de texto
  // (dic 2026). En correo no: cambiaría la dirección.
  const esCorreo = rest.keyboardType === "email-address";
  return (
    <TextInput
      autoCorrect={!esCorreo}
      spellCheck={!esCorreo}
      autoCapitalize={esCorreo ? "none" : "sentences"}
      {...rest}
      style={[style, focused && styles.inputFocused]}
      onFocus={(e) => { setFocused(true); onFocus?.(e); }}
      onBlur={(e) => { setFocused(false); onBlur?.(e); }}
    />
  );
}

// ─────────────────────────────────────────────
// SUB-COMPONENTE: ENCABEZADO DE SECCIÓN (icono en círculo + título + estado)
// ─────────────────────────────────────────────

function SectionHeading({ icon, title, done, statusLabel }: { icon: any; title: string; done?: boolean; statusLabel?: string }) {
  return (
    <>
      <View style={[styles.sectionIconBg, done && styles.sectionIconBgDone]}>
        <Feather name={done ? "check" : icon} size={18} color={T.primary} />
      </View>
      <View style={styles.sectionHeadText}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {statusLabel ? (
          <View style={[styles.statusChip, done && styles.statusChipDone]}>
            <Text style={[styles.statusChipText, done && styles.statusChipTextDone]}>{statusLabel}</Text>
          </View>
        ) : null}
      </View>
    </>
  );
}

// ─────────────────────────────────────────────
// SUB-COMPONENTE: COLLAPSIBLE SECTION (con badge de estado)
// ─────────────────────────────────────────────

interface CollapsibleSectionProps {
  icon: any;
  title: string;
  filled: boolean;
  filledLabel?: string;
  emptyLabel?: string;
  children: React.ReactNode;
}

function CollapsibleSection({ icon, title, filled, children }: CollapsibleSectionProps) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.section}>
      <Pressable
        style={[styles.sectionHeader, open && styles.sectionHeaderOpen]}
        onPress={() => setOpen(!open)}
        android_ripple={{ color: "rgba(0,0,0,0.05)" }}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${filled ? "completo" : "pendiente"}`}
        accessibilityState={{ expanded: open }}
      >
        <SectionHeading icon={icon} title={title} done={filled} statusLabel={filled ? "Completo" : "Pendiente"} />
        <Feather name={open ? "chevron-up" : "chevron-down"} size={20} color={C.textSecondary} />
      </Pressable>
      {open && <View style={styles.sectionBody}>{children}</View>}
    </View>
  );
}

// ─────────────────────────────────────────────
// SUB-COMPONENTE: FIRMA SECTION (colapsable)
// ─────────────────────────────────────────────

interface FirmaSectionProps {
  icon: any; title: string; signed: boolean; children: React.ReactNode;
}

function FirmaSection({ icon, title, signed, children }: FirmaSectionProps) {
  const [open, setOpen] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;
  const toggle = () => {
    const toValue = open ? 0 : 1;
    setOpen(!open);
    Animated.timing(anim, { toValue, duration: 220, useNativeDriver: false }).start();
  };
  return (
    <View style={styles.section}>
      <Pressable
        style={[styles.sectionHeader, open && styles.sectionHeaderOpen]}
        onPress={toggle}
        android_ripple={{ color: "rgba(0,0,0,0.05)" }}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${signed ? "firmado" : "sin firmar"}`}
        accessibilityState={{ expanded: open }}
      >
        <SectionHeading icon={icon} title={title} done={signed} statusLabel={signed ? "Firmado" : "Pendiente"} />
        <Feather name={open ? "chevron-up" : "chevron-down"} size={20} color={C.textSecondary} />
      </Pressable>
      {open && <View style={styles.sectionBody}>{children}</View>}
    </View>
  );
}

// ─────────────────────────────────────────────
// COMPONENTE PRINCIPAL
// ─────────────────────────────────────────────

export default function FormScreen() {
  const { agregarALaCola } = useUploadQueue();
  
  const form      = useFormStore((state: any) => state.formData);
  // Defensivo: borradores guardados antes de que existiera este campo no lo
  // tienen (persist de zustand hace merge superficial, no repone campos
  // nuevos dentro de formData), así que sin esto rompería con un TypeError
  // al abrir un borrador viejo.
  const documentosAdicionales: { uri: string; nombre: string; descripcion: string }[] = form.documentosAdicionales ?? [];
  const setField  = useFormStore((state: any) => state.setField);
  const clearForm = useFormStore((state: any) => state.clearForm);
  const totalBorradores = useBorradores((s: any) => s.borradores.filter((b: any) => b.estado === 'borrador').length);
  const { registro_uuid } = useLocalSearchParams<{ registro_uuid?: string }>();
  const isEditing = !!registro_uuid;
  const [loadingActa, setLoadingActa] = useState(false);

  const insets           = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

      const { guardar } = useBorradoresActions();
      const { crearDesdeForm } = usePredioTemplates();
      const { loteActivo, iniciarLote, registrarZonaSubida, cerrarLote, agregarVersion, usarVersion, usarActaMadre } = useLoteMovistarArena();

      const [modalEncabezadoVisible, setModalEncabezadoVisible] = useState(false);
      const [modalMadreVisible,     setModalMadreVisible]      = useState(false);
      const [modalBorradorVisible, setModalBorradorVisible]   = useState(false);
      const [modalTemplateVisible, setModalTemplateVisible]   = useState(false);
      const [borradorActivoId,     setBorradorActivoId]       = useState<string | null>(null);
      const [vistaPreviaVisible,   setVistaPreviaVisible]     = useState(false);
      // "videos": abierta desde "Ver video" (sin el check, baja a los videos).
      const [vistaPreviaModo,      setVistaPreviaModo]        = useState<"revision" | "videos">("revision");
      const [datosVistaPrevia,     setDatosVistaPrevia]       = useState<object | null>(null);

  // Borradores y formularios anteriores a dic 2026 no traen personalSitio.
  const personalSitio: PersonalSitio = form.personalSitio ?? PERSONAL_SITIO_VACIO;

  // Deja el formato del acta guardado para la vista previa sin señal.
  useEffect(() => { precargarPlantillaActa(); }, []);

  // ── Cargar acta existente ──────────────────
  useEffect(() => {
    if (!registro_uuid) return;
    const cargarActa = async () => {
      setLoadingActa(true);
      try {
        const response = await fetch(
          `${API_BASE}/api/registros/${registro_uuid}/acta`,
          { headers: { "Authorization": `Bearer ${user?.token}` } }
        );
        if (!response.ok) throw new Error("No se pudo cargar el acta");
        const data = await response.json();
        // Ya pasó a interventoría o está cerrada: no se edita (el backend lo
        // marca con registro.editable; ver RevisionController.js).
        if (data.registro?.editable === false) {
          Alert.alert(
            "No se puede editar",
            data.registro.motivo_no_editable
              ?? (data.registro.estado_revision === "cerrada"
                ? "El acta ya está finalizada."
                : "Solo se pueden editar las actas que te devuelven."),
          );
          router.back();
          return;
        }
        const f = data.acta;
        setField("tipoActa",    f.tipoActa    ?? "");
        // Sin selector de tipo de registro, al editar se respeta el del registro.
        setField("tipoRegistro",      f.tipoRegistro      ?? "normal");
        setField("codigoProyecto",    f.codigoProyecto    ?? "");
        setField("encabezadoVersion", f.encabezadoVersion ?? null);
        setField("actaMadreUuid",     f.actaMadreUuid     ?? null);
        setField("nombre",      f.nombre      ?? "");
        setField("cedula",      f.cedula      ?? "");
        setField("direccion",   f.direccion   ?? "");
        // Una zona sube solo su "Zona / Unidad" como dirección y el processor la
        // guarda ya concatenada con la de la madre. Al editarla se precarga esa
        // dirección completa en el campo de la zona: antes quedaba vacío y al
        // re-subir el acta quedaba sin dirección (el processor no vuelve a
        // concatenar en una carpeta que ya existe).
        if (f.tipoRegistro === "zona_proyecto") setField("zonaDesc", f.direccion ?? "");
        setField("telefono",    f.telefono    ?? "");
        setField("propCorreo",  f.firmaPropietario?.correo   ?? "");
        setField("interCorreo", f.firmaInterventoria?.correo ?? "");
        setField("interNombre", f.firmaInterventoria?.nombre ?? "");
        setField("interCargo",  f.firmaInterventoria?.cargo  ?? "");
        setField("latitud",     f.georef?.latitud  ?? f.latitud  ?? null);
        setField("longitud",    f.georef?.longitud ?? f.longitud ?? null);
        setField("numeroPisos",          f.numeroPisos          ?? "");
        setField("estrato",              f.estrato              ?? "");
        setField("anioConstruccion",     f.anioConstruccion     ?? "");
        setField("longitudFrenteYFondo", f.longitudFrenteYFondo ?? "");
        setField("estaOcupada",          f.estaOcupada          ?? false);
        setField("servicioAgua",           f.servicioAgua           ?? "");
        setField("servicioAlcantarillado", f.servicioAlcantarillado ?? "");
        setField("servicioEnergia",        f.servicioEnergia        ?? "");
        setField("servicioTelefono",       f.servicioTelefono       ?? "");
        setField("servicioGas",            f.servicioGas            ?? "");
        setField("servicioOtros",          f.servicioOtros          ?? "");
        // Hasta la 1.0.11 estos no se cargaban y se perdían al volver a subir.
        for (const { key } of USOS_ACTUALES) setField(key, f[key] && f[key] !== "N/A" ? f[key] : "");
        setField("usoGaraje",            f.usoGaraje            ?? "");
        setField("usoGarajeComercial",   f.usoGarajeComercial   ?? "");
        setField("usoGarajeResidencial", f.usoGarajeResidencial ?? "");
        setField("propietarioNoAplica",  f.propietarioNoAplica  ?? null);
        setField("tieneGaraje",          f.tieneGaraje          ?? false);
        setField("cantidadGarajes",      f.cantidadGarajes      ?? "");
        setField("anchoAccesoVehicular", f.anchoAccesoVehicular ?? "");
        setField("fisurasCerradas",     f.fisurasCerradas     ?? false);
        setField("fisurasCerradasDesc", f.fisurasCerradasDesc ?? "");
        setField("fisurasAbiertas",     f.fisurasAbiertas     ?? false);
        setField("fisurasAbiertasDesc", f.fisurasAbiertasDesc ?? "");
        setField("grietas",             f.grietas             ?? false);
        setField("grietasDesc",         f.grietasDesc         ?? "");
        setField("humedadesDesc",       f.humedadesDesc       ?? "");
        setField("marcosPuertasDesc",   f.marcosPuertasDesc   ?? "");
        setField("marcosVentanasDesc",  f.marcosVentanasDesc  ?? "");
        setField("roturasVidrioDesc",   f.roturasVidrioDesc   ?? "");
        setField("acabadosPisos",  f.acabadosPisos  ?? "");
        setField("estadoFachada",  f.estadoFachada  ?? "");
        setField("verticalidad",      f.verticalidad      ?? false);
        setField("verticalidadNotas", f.verticalidadNotas ?? "");
        setField("planTopografico",          f.planTopografico          ?? false);
        setField("observacionesProfesional", f.observacionesProfesional ?? "");
        setField("firmaConcesionario",     conFirmaLocal(f.firmaConcesionario)     ?? { nombre: "", cedula: "", cargo: "", firma: null });
        setField("firmaProfesional",       conFirmaLocal(f.firmaProfesional)       ?? { nombre: "", cedula: "", cargo: "", firma: null });
        const fpp = conFirmaLocal(f.firmaPropietarioPredio) ?? { nombre: "", correo: "", celular: "", firma: null };
        if (f.tipoRegistro !== "zona_proyecto") {
          // Antes eran dos apartados; ahora uno solo: se completan entre sí.
          fpp.nombre  = fpp.nombre  || (f.nombre ?? "");
          fpp.celular = fpp.celular || (f.telefono ?? "");
          fpp.correo  = fpp.correo  || (f.firmaPropietario?.correo ?? "");
          if (!f.telefono && fpp.celular) setField("telefono", fpp.celular);
          if (!f.firmaPropietario?.correo && fpp.correo) setField("propCorreo", fpp.correo);
        }
        // El panel corrigió el acta después de que el dueño firmó: lo que firmó
        // era otra versión, así que vuelve a revisar y a firmar.
        const otraFirma = !!data.registro?.corregida_por && !!fpp.firma;
        if (otraFirma) fpp.firma = null;
        setField("firmaPropietarioPredio", fpp);
        // Las firmas del personal en sitio vienen como "fotos" (evidencia) con
        // tipo firma_sitio: no son fotos del formulario, vuelven a personalSitio.
        const todasFotos: any[] = data.multimedia?.fotos ?? [];
        setField("fotos", todasFotos.filter((ff) => ff.tipo !== "firma_sitio").map((ff: any) => ({
          uri: urlDelServidor(ff.url), descripcion: ff.descripcion ?? "",
        })));
        if (!f.personalSitio) setField("personalSitio", PERSONAL_SITIO_VACIO);
        if (f.personalSitio) {
          const urlFirma = (archivo?: string | null) =>
            archivo ? urlDelServidor(todasFotos.find((ff) => ff.nombre === archivo)?.url) ?? null : null;
          const conUrl = (p: any, base: any) => ({ ...base, ...(p ?? {}), firma: urlFirma(p?.firma) });
          setField("personalSitio", {
            ...PERSONAL_SITIO_VACIO,
            cuadrillaId: f.personalSitio.cuadrillaId ?? null,
            cuadrilla:   f.personalSitio.cuadrilla   ?? "",
            tecnico:       conUrl(f.personalSitio.tecnico,       PERSONAL_SITIO_VACIO.tecnico),
            social:        conUrl(f.personalSitio.social,        PERSONAL_SITIO_VACIO.social),
            sencia:        conUrl(f.personalSitio.sencia,        PERSONAL_SITIO_VACIO.sencia),
            interventoria: conUrl(f.personalSitio.interventoria, PERSONAL_SITIO_VACIO.interventoria),
          });
        }
        setField("revisionPropietario", otraFirma ? null : f.revisionPropietario ?? null);
        if (otraFirma) {
          Alert.alert("Hay que firmar otra vez",
            `${data.registro.corregida_por} corrigió el acta después de que el propietario firmó. Revísenla juntos y pídele la firma de nuevo.`);
        }
        setField("fotosFachada", data.multimedia?.fotosFachada?.map((ff: any) => ({
          uri: urlDelServidor(ff.url), descripcion: ff.descripcion ?? "",
        })) ?? []);
        setField("videos", data.multimedia?.videos?.map((v: any) => ({
          uri: urlDelServidor(v.url), thumbnail: null, duration: null, filename: v.nombre, descripcion: v.descripcion,
        })) ?? []);
        // Sin esto, al re-subir el acta el datos.json nuevo salía sin los
        // documentos anexos que ya tenía.
        setField("documentosAdicionales", data.multimedia?.documentos?.map((d: any) => ({
          uri: urlDelServidor(d.url), nombre: d.nombre, descripcion: d.descripcion ?? "",
        })) ?? []);
      } catch (e: any) {
        Alert.alert("Error", "No se pudo cargar el acta para editar");
      } finally {
        setLoadingActa(false);
      }
    };
    cargarActa();
  }, [registro_uuid, user?.token]);

  // ── Sidebar ────────────────────────────────
  const sidebarAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;

  const openSidebar = () => {
    setSidebarOpen(true);
    Animated.spring(sidebarAnim, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
  };

  const closeSidebar = () => {
    Animated.timing(sidebarAnim, { toValue: -SIDEBAR_WIDTH, duration: 220, useNativeDriver: true })
      .start(() => setSidebarOpen(false));
  };

  const navigateTo = (route: string) => {
    closeSidebar();
    setTimeout(() => router.push(route as any), 240);
  };

  // ── Tipo de registro según la entrada del sidebar ─────────────────────
  // Ya no hay selector: "Nueva Acta" abre una acta regular, y Predio Coliseo →
  // "Nueva Acta Inicial" / "Nueva Zona" abren esos tipos. Como cambiar de tipo
  // vacía el formulario, si ya hay algo escrito se pide confirmación.
  const formTieneDatos = () =>
    form.fotos.length + form.fotosFachada.length + form.videos.length + documentosAdicionales.length > 0 ||
    [form.zonaDesc, form.estadoFachada, form.acabadosPisos, form.observacionesProfesional,
     form.fisurasCerradasDesc, form.fisurasAbiertasDesc, form.grietasDesc].some(t => (t ?? '').trim() !== '') ||
    // en una zona nombre/cédula/dirección vienen precargados del encabezado: no cuentan
    (!esZona && [form.nombre, form.cedula, form.direccion].some(t => (t ?? '').trim() !== ''));

  // Empezó otra acta: la devuelta que tenía abierta queda libre para PowerChina
  // y Social. Sin señal no pasa nada: el turno se vence solo.
  const soltarTurnos = () => {
    fetch(`${API_BASE}/api/turnos/soltar`, {
      method: "POST", headers: { Authorization: `Bearer ${user?.token}` },
    }).catch(() => {});
  };

  const conConfirmacion = (accion: () => void) => {
    const empezar = () => { soltarTurnos(); accion(); };
    if (!formTieneDatos()) { empezar(); return; }
    Alert.alert(
      'Descartar el formulario actual',
      'Se perderá lo que ya escribiste. Si lo necesitas, guárdalo antes como borrador.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Descartar y continuar', style: 'destructive', onPress: empezar },
      ]
    );
  };

  const nuevaActaRegular = () => conConfirmacion(() => {
    clearForm();   // el estado inicial ya es tipoRegistro 'normal', sin código de proyecto
    setField('iniciado', true);
    closeSidebar();
    setTimeout(() => router.replace('/form'), 240);
  });

  // ── Lote Predio Coliseo ─────────────────────
  const nuevaActaInicialMovistar = () => {
    const empezar = () => conConfirmacion(() => {
      clearForm();
      setField('tipoRegistro', 'acta_madre');
      setField('codigoProyecto', CODIGO_PROYECTO_MOVISTAR);
      closeSidebar();
      setTimeout(() => router.replace('/form'), 240);
    });
    if (loteActivo && loteActivo.totalZonas > 0) {
      Alert.alert(
        'Ya hay un lote activo',
        `Tiene ${loteActivo.totalZonas} zona(s) subida(s). ¿Iniciar una acta inicial nueva de todas formas?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Continuar', onPress: empezar },
        ]
      );
    } else {
      empezar();
    }
  };

  // Copia una versión del encabezado al formulario y marca cuál se usó. Las
  // coordenadas solo se copian al abrir la zona (`conCoords`): después cada
  // zona captura las suyas y una versión nueva no debe pisarlas.
  const aplicarCabecera = (cabecera: Record<string, any>, version: number, conCoords = false) => {
    Object.entries(cabecera).forEach(([k, v]) => {
      if (!conCoords && (k === 'latitud' || k === 'longitud')) return;
      setField(k, v);
    });
    setField('encabezadoVersion', version);
  };

  const nuevaZonaDelLote = () => {
    if (!loteActivo) return;
    conConfirmacion(() => {
      clearForm();
      setField('tipoRegistro', 'zona_proyecto');
      setField('codigoProyecto', loteActivo.codigoProyecto);
      // Lotes iniciados antes de guardar el UUID no lo tienen: el servidor
      // usa entonces la madre más reciente del proyecto.
      setField('actaMadreUuid', loteActivo.actaMadreUuid ?? null);
      // Mismo tipo que su madre (inicio/seguimiento/cierre); se puede cambiar.
      if (loteActivo.tipoActa) setField('tipoActa', loteActivo.tipoActa);
      aplicarCabecera(loteActivo.cabecera, loteActivo.versionActiva ?? 1, true);
      closeSidebar();
      setTimeout(() => router.replace('/form'), 240);
    });
  };

  // Elegir un acta madre ya subida (por cualquier gestor): baja su
  // encabezado y la deja como lote de este teléfono.
  const elegirActaMadre = async (madre: ActaMadre) => {
    try {
      const response = await fetch(
        `${API_BASE}/api/registros/${encodeURIComponent(madre.uuid)}/acta`,
        { headers: { "Authorization": `Bearer ${user?.token}` } }
      );
      if (!response.ok) throw new Error();
      const data = await response.json();
      usarActaMadre({
        codigoProyecto: data.acta?.codigoProyecto || CODIGO_PROYECTO_MOVISTAR,
        uuid:      madre.uuid,
        acta:      madre.acta,
        tipoActa:  madre.tipo_acta ?? '',
        direccion: madre.direccion,
        cabecera:  cabeceraDesdeActa(data.acta ?? {}),
      });
      setModalMadreVisible(false);
      Alert.alert('Acta madre elegida', 'Las zonas nuevas que subas quedan relacionadas con esta acta madre.');
    } catch {
      Alert.alert('Error', 'No se pudo traer la información del acta madre. Revisa la conexión.');
    }
  };

  // Popup "Verificar información inicial del acta"
  const usarVersionEncabezado = (numero: number) => {
    const cabecera = usarVersion(numero);
    if (cabecera) aplicarCabecera(cabecera, numero);
  };

  const guardarVersionEncabezado = (cabecera: Record<string, any>) => {
    const numero = agregarVersion(cabecera);
    if (numero) aplicarCabecera(cabecera, numero);
  };

  const cerrarLoteMovistar = () => {
    Alert.alert(
      'Cerrar lote',
      'Esto no afecta las actas ya subidas, solo el atajo del sidebar.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Cerrar lote', style: 'destructive', onPress: cerrarLote },
      ]
    );
  };

  // ── Estado del formulario ──────────────────
  const [errors,       setErrors]      = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const topPadding    = Platform.OS === "web" ? Math.max(insets.top, 67)    : insets.top;
  const bottomPadding = Platform.OS === "web" ? Math.max(insets.bottom, 34) : insets.bottom;

  const pisos            = parseInt(form.numeroPisos, 10);
  const showVerticalidad = !OCULTOS.verticalidad && !isNaN(pisos) && pisos >= 4;
  const esZona    = form.tipoRegistro === 'zona_proyecto';
  const esMadre   = form.tipoRegistro === 'acta_madre';
  const esNormal  = form.tipoRegistro === 'normal';

  // ── Inicio ────────────────────────────────
  // Sin un acta en curso no se muestra el formulario vacío: primero un botón
  // "¿Nueva acta?". `iniciado` vive en el store (persistido) para que el
  // formulario siga abierto tras el router.replace y al reabrir la app;
  // clearForm lo borra, así que al enviar se vuelve al inicio. No se sube:
  // el payload se arma campo por campo.
  const mostrarInicio = !isEditing && !loadingActa && esNormal && !form.iniciado && !formTieneDatos();
  const empezarActa = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setField('iniciado', true);
    soltarTurnos();
  };

  // Una zona es del mismo tipo que su acta madre: si la madre es la del lote
  // activo, el selector queda fijo (el processor lo fuerza igual en el servidor).
  const tipoActaDeMadre = esZona && !!form.actaMadreUuid &&
    loteActivo?.actaMadreUuid === form.actaMadreUuid ? (loteActivo?.tipoActa || '') : '';
  // En una zona con lote activo, propietario / interventoría / predio /
  // servicios / uso / acceso vienen del encabezado y se ocultan (se revisan y
  // editan desde el popup). Sin lote no hay de dónde precargarlos: se muestran.
  // Editando un registro ya enviado se muestra todo, tal como se guardó.
  const encabezadoColapsado = esZona && !isEditing && !!loteActivo && loteActivo.codigoProyecto === form.codigoProyecto;
  const versionEnUso = form.encabezadoVersion ?? loteActivo?.versionActiva ?? 1;
  const versionesLote = versionesDeLote(loteActivo);
  const fechaVersionEnUso = versionesLote.find((v: any) => v.numero === versionEnUso)?.creadoEn;
  const set = (key: keyof FormData, value: any) => setField(key, value);

  const setFirmaProp = (field: keyof FirmaPropietarioPredio, value: any) =>
    setField("firmaPropietarioPredio", { ...form.firmaPropietarioPredio, [field]: value });
  const limpiarError = (k: keyof FieldErrors) => { if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined })); };
  // Dueño no desea firmar / recibe asistencia al firmar: se excluyen entre sí.
  const quienCierra = user?.nombre && user.nombre !== user.username
    ? `${user.nombre} (${user.username})` : (user?.username ?? "");
  const setNoFirma = (v: boolean) => setField("firmaPropietarioPredio", {
    ...form.firmaPropietarioPredio, noFirma: v,
    noFirmaFecha: v ? new Date().toISOString() : null,
    ...(v ? { conAsistencia: false } : {}),
  });
  const setConAsistencia = (v: boolean) => setField("firmaPropietarioPredio", {
    ...form.firmaPropietarioPredio, conAsistencia: v,
    asistente: form.firmaPropietarioPredio.asistente ?? ASISTENTE_VACIO,
  });
  const setAsistente = (campo: keyof AsistenteFirma, v: string) => setField("firmaPropietarioPredio", {
    ...form.firmaPropietarioPredio,
    asistente: { ...(form.firmaPropietarioPredio.asistente ?? ASISTENTE_VACIO), [campo]: v },
  });
  // Un solo apartado de propietario (dic 2026): nombre, celular y correo son
  // también los del dueño que firma, así que se escriben en los dos lados.
  const CAMPO_FIRMA = { nombre: "nombre", telefono: "celular", propCorreo: "correo" } as const;
  const setPropietario = (campo: keyof typeof CAMPO_FIRMA, value: string) => {
    set(campo, value);
    setFirmaProp(CAMPO_FIRMA[campo], value);
  };

  const direccionFinal = (): string => {
    const base = (form.direccion ?? "").trim();
    if (form.tieneZona && (form.zonaDesc ?? "").trim()) {
      return `${base}, ${(form.zonaDesc ?? "").trim()}`;
    }
    return base;
  };

  // Datos del dueño que no aplican: al marcar uno se borra lo escrito.
  const na: NoAplica = form.propietarioNoAplica ?? {};
  const marcarNoAplica = (campo: CampoNoAplica, v: boolean) => {
    set("propietarioNoAplica", { ...na, [campo]: v });
    if (!v) return;
    if (campo === "cedula") { set("cedula", ""); limpiarError("cedula"); }
    // En una zona del lote el dato es el de su residente, no el del encabezado.
    else if (encabezadoColapsado) setFirmaProp(campo, "");
    else setPropietario(campo === "celular" ? "telefono" : "propCorreo", "");
  };
  const campoMotivoNoAplica = hayNoAplica(na) && (
    <Field label="Por qué no aplica" error={errors.noAplicaMotivo}>
      <Input style={[styles.input, errors.noAplicaMotivo && styles.inputError]}
        placeholder="Ej. no quiso dar el correo" placeholderTextColor={C.textSecondary}
        value={na.motivo ?? ""}
        onChangeText={(v) => { set("propietarioNoAplica", { ...na, motivo: v }); limpiarError("noAplicaMotivo"); }} />
    </Field>
  );

  // ── Validación ──────────────────────────────
 const validate = (): boolean => {
  const e: FieldErrors = {};

  // En un acta devuelta la cabecera está bloqueada (la corrige el panel):
  // exigirla acá dejaría al gestor sin poder subirla.
  if (!isEditing) {
    const errNa = errorNoAplica(form.propietarioNoAplica);
    if (errNa) e.noAplicaMotivo = errNa;
  }
  if (!esZona && !isEditing) {
    // estos campos solo son requeridos si NO es zona
    if (!(form.nombre ?? '').trim())    e.nombre    = 'El nombre es requerido';
    if (na.cedula) {
      // marcada "No aplica"
    } else if (!(form.cedula ?? '').trim()) {
      e.cedula = 'La cédula es requerida';
    } else if (!/^\d{6,12}$/.test((form.cedula ?? '').trim())) {
      e.cedula = 'La cédula debe tener entre 6 y 12 dígitos';
    }
    if (!(form.direccion ?? '').trim()) e.direccion = 'La dirección es requerida';
  }

  // Dueño que no firma (motivo) o que firma con asistencia (datos de quien asiste).
  if (!esMadre) Object.assign(e, erroresFirmaPropietario(form.firmaPropietarioPredio));

  // codigoProyecto requerido si es madre o zona
  if ((esMadre || esZona) && !(form.codigoProyecto ?? '').trim()) {
    // puedes agregar un error específico o un Alert
    Alert.alert('Falta el código de proyecto', 'Ingresa el código antes de enviar.');
    return false;
  }

  setErrors(e);
  return Object.keys(e).length === 0;
};

  // ── JSON objetivo ───────────────────────────
  const buildDatos = () => ({
    tipoActa:  form.tipoActa,
    nombre:    (form.nombre   ?? "").trim(),
    cedula:    (form.cedula   ?? "").trim(),
     direccion: esZona
    ? (form.zonaDesc ?? '').trim()          // solo la zona, el processor concatena
    : direccionFinal(),  
    telefono:  (form.telefono ?? "").trim(),
    georef:    { latitud: form.latitud, longitud: form.longitud },
    latitud:   form.latitud,
    longitud:  form.longitud,
    longitudFrenteYFondo: form.longitudFrenteYFondo,
    numeroPisos:          form.numeroPisos,
    estrato:              form.estrato,
    anioConstruccion:     OCULTOS.anioConstruccion ? "" : form.anioConstruccion,
    estaOcupada:          form.estaOcupada,
    servicioAgua:           form.servicioAgua           || "No Aplica",
    servicioAlcantarillado: form.servicioAlcantarillado || "No Aplica",
    servicioEnergia:        form.servicioEnergia        || "No Aplica",
    servicioTelefono:       form.servicioTelefono       || "No Aplica",
    servicioGas:            form.servicioGas            || "No Aplica",
    servicioOtros:          form.servicioOtros,
    usoResidencial:   textoUso(form.usoResidencial),
    usoComercial:     textoUso(form.usoComercial),
    usoIndustrial:    textoUso(form.usoIndustrial),
    usoInstitucional: textoUso(form.usoInstitucional),
    usoRecreacional:  textoUso(form.usoRecreacional),
    usoBaldio:        textoUso(form.usoBaldio),
    usoBIC:           textoUso(form.usoBIC),
    usoMixto:         textoUso(form.usoMixto),
    usoOtro:          textoUso(form.usoOtro),
    tieneGaraje:          form.tieneGaraje,
    cantidadGarajes:      form.cantidadGarajes,
    usoGaraje:            form.usoGaraje,
    usoGarajeComercial:   form.usoGarajeComercial,
    usoGarajeResidencial: form.usoGarajeResidencial,
    anchoAccesoVehicular: form.anchoAccesoVehicular,
    fisurasCerradas:     form.fisurasCerradas,
    fisurasCerradasDesc: form.fisurasCerradasDesc,
    fisurasAbiertas:     form.fisurasAbiertas,
    fisurasAbiertasDesc: form.fisurasAbiertasDesc,
    grietas:             form.grietas,
    grietasDesc:         form.grietasDesc,
    humedadesDesc:       (form.humedadesDesc      ?? "").trim(),
    marcosPuertasDesc:   (form.marcosPuertasDesc  ?? "").trim(),
    marcosVentanasDesc:  (form.marcosVentanasDesc ?? "").trim(),
    roturasVidrioDesc:   (form.roturasVidrioDesc  ?? "").trim(),
    acabadosPisos:  form.acabadosPisos,
    estadoFachada:  form.estadoFachada,
    verticalidad:      showVerticalidad ? form.verticalidad : null,
    verticalidadNotas: form.verticalidadNotas,
    planTopografico:          OCULTOS.planTopografico ? undefined : form.planTopografico,
    observacionesProfesional: form.observacionesProfesional,
    firmaPropietario: {
      nombre: (form.nombre    ?? "").trim(),
      cedula: (form.cedula    ?? "").trim(),
      cargo:  "",
      firma:  null,
      correo: (form.propCorreo ?? "").trim(),
    },
    firmaInterventoria: {
      nombre: (form.interNombre ?? "").trim(),
      cedula: "",
      cargo:  (form.interCargo  ?? "").trim(),
      firma:  null,
      correo: (form.interCorreo ?? "").trim(),
    },
    firmaConcesionario:     form.firmaConcesionario,
    firmaProfesional:       form.firmaProfesional,
    firmaPropietarioPredio: normalizarCasoFirma(form.firmaPropietarioPredio, quienCierra),
    // Las firmas van como data URI/archivo; FtpuploadServices las sube como
    // evidencia y deja aquí solo el nombre del archivo.
    personalSitio,
    revisionPropietario: form.revisionPropietario ?? null,
    propietarioNoAplica: normalizarNoAplica(form.propietarioNoAplica),
    // Avisa al servidor que esta versión sí carga los usos al editar.
    usosCargados: true,
    fotosCount:        form.fotos.length,
    fotosFachadaCount: form.fotosFachada.length,
    videosCount:       form.videos.length,
      tipoRegistro:   form.tipoRegistro,
      codigoProyecto: form.codigoProyecto || null,
      // Versión del encabezado con la que se llenó la zona (V1, V2…); solo aplica a zonas.
      encabezadoVersion: esZona ? (form.encabezadoVersion ?? null) : null,
      // UUID del acta madre de la zona: el servidor la liga a esa madre exacta.
      actaMadreUuid: esZona ? (form.actaMadreUuid ?? null) : null,
  });

  // ── Submit ──────────────────────────────────
  const handleSubmit = async (confirmado = false) => {
    if (!validate()) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    const faltan = faltantesPersonalSitio(personalSitio);
    if (faltan.length && !confirmado) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      Alert.alert(
        "Falta información del personal en sitio",
        `${faltan.map((x) => `• ${x}`).join("\n")}\n\n¿Enviar el acta de todas formas?`,
        [
          { text: "Completar", style: "cancel" },
          { text: "Enviar igual", style: "destructive", onPress: () => handleSubmit(true) },
        ],
      );
      return;
    }
    setIsSubmitting(true);
    try {
      const formulario = {
        nombre:        (form.nombre ?? '').trim(),
        apellido:      (form.cedula ?? '').trim(),
         direccion: esZona
          ? (form.zonaDesc ?? '').trim()
          : direccionFinal(),
        georef:        { latitud: form.latitud, longitud: form.longitud },
        fotos:         form.fotos,
        fotosFachada:  form.fotosFachada,
        videos:        form.videos.map((v: any) => ({ uri: v.uri, descripcion: v.descripcion })),
        documentosAdicionales,
        extra:         buildDatos(), //lo q dice el pana claudio
        // Un acta madre nueva sale con su UUID ya fijo, para guardarlo en el
        // lote activo (sus zonas lo mandan). Las demás lo reciben al encolarse.
        registro_uuid: isEditing ? registro_uuid : (esMadre ? generarIDUnico() : undefined),
        revisado_por:  user?.username ?? null,
      };
      await agregarALaCola(formulario);
      if (esMadre && form.codigoProyecto === CODIGO_PROYECTO_MOVISTAR) {
        iniciarLote(form, formulario.registro_uuid);
      } else if (
        esZona &&
        form.codigoProyecto === CODIGO_PROYECTO_MOVISTAR &&
        loteActivo?.codigoProyecto === form.codigoProyecto
      ) {
        registrarZonaSubida();
      }
      // Celular/correo que la cuadrilla no tenía: se completan allá (sin esperar).
      completarContactoCuadrilla(user?.token, personalSitio.cuadrillaId, personalSitio);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push({
        pathname: '/success',
        params: {
          numeroRegistro:    formulario.registro_uuid ?? 'En cola',
          nombre:            (form.nombre ?? '').trim(),
          fotosCount:        String(form.fotos.length),
          fotosFachadaCount: String(form.fotosFachada.length),
          videosCount:       String(form.videos.length),
          enCola:            'true',
        },
      });
      clearForm();
    } catch (e: any) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Error', e.message || 'No se pudo encolar el registro');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Vista previa del acta ───────────────────
  // Misma forma que GET /api/registros/:uuid/acta, con archivos locales.
  const abrirVistaPrevia = (modo: "revision" | "videos" = "revision") => {
    const d = buildDatos();
    const media = (lista: { uri: string; descripcion?: string }[]) =>
      lista.map((x) => ({ url: x.uri, descripcion: x.descripcion ?? "" }));
    setDatosVistaPrevia({
      registro: {
        id: null,
        num_acta: "VISTA PREVIA",
        tipo_acta: form.tipoActa,
        // Las actas nuevas salen en el formato 2 (AYS-GESO-FO001); sin esto
        // acta_data.js cae al formato 1.
        formato_acta: 2,
        estado: "completa",
        nombre: d.nombre,
        cedula: d.cedula,
        direccion: d.direccion,
        creado_en: new Date().toISOString(),
        firmas_link: {},
      },
      acta: d,
      multimedia: {
        fotos: [
          ...media(form.fotos),
          ...firmasPersonalSitio(personalSitio).map((f) => ({ url: f.raw, descripcion: f.desc, tipo: "firma_sitio" })),
        ],
        fotosFachada: media(form.fotosFachada),
        videos: form.videos.map((v: any, i: number) => ({ url: v.uri, nombre: v.filename || `Video ${i + 1}`, descripcion: "" })),
        documentos: documentosAdicionales.map((doc) => ({ url: doc.uri, nombre: doc.nombre, descripcion: doc.descripcion })),
      },
    });
    setVistaPreviaModo(modo);
    setVistaPreviaVisible(true);
  };

  // ── Preguardado ─────────────────────────────
  const handlePreguardado = async () => {
    console.log("hola mundo");
    setModalBorradorVisible(true);
  };
const handleGuardarBorrador = (nombre: string) => {
  const b = guardar(nombre, form, null, borradorActivoId as any);
  setBorradorActivoId(b.id);
  setModalBorradorVisible(false);
};

const handleGuardarComoTemplate = (nombre: string) => {
  crearDesdeForm(nombre, form);
  setModalTemplateVisible(false);
};

const handleAplicarTemplate = (campos: Record<string, any>) => {
  Object.entries(campos).forEach(([k, v]) => setField(k, v));
};

  const handleLogout = async () => { await logout(); router.replace("/login"); };

  // ─────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────
  // Progreso del acta: mismas condiciones "completo" que usan las secciones.
  const progresoSecciones = [
    !!((form.nombre ?? "").trim() && ((form.cedula ?? "").trim() || na.cedula) && (form.direccion ?? "").trim()),
    form.latitud !== null || form.fotosFachada.length > 0 || !!(form.acabadosPisos ?? "").trim() || !!(form.estadoFachada ?? "").trim(),
    ...(esMadre ? [] : [form.fotos.length > 0]),
    faltantesPersonalSitio(personalSitio).length === 0,
    // Acta madre: el dueño firma al final por link (todo el lote); aquí
    // basta con sus datos de contacto.
    esMadre
      ? !!((form.firmaPropietarioPredio.celular ?? "").trim() || (form.firmaPropietarioPredio.correo ?? "").trim())
      : firmaPropietarioResuelta(form.firmaPropietarioPredio),
  ];
  const seccionesCompletas = progresoSecciones.filter(Boolean).length;

  return (
    <View style={[styles.root, { backgroundColor: T.background }]}>

      {/* ── TOP BAR ── */}
      <View style={[styles.topBar, { paddingTop: topPadding + 10, backgroundColor: T.background, borderBottomWidth: 1, borderBottomColor: T.border }]}>
        <Pressable
          onPress={openSidebar}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Abrir menú"
        >
          <Feather name="menu" size={20} color={T.text} />
        </Pressable>
        <View style={styles.topBarCenter}>
          <Text style={styles.topBarTitle}>
            {mostrarInicio ? "Inicio"
              : isEditing ? "Editar Registro"
              : esMadre ? "Acta Inicial · Predio Coliseo"
              : esZona  ? "Nueva Zona · Predio Coliseo"
              : "Nueva Acta"}
          </Text>
          <Text style={styles.topBarSub}>Operador: {user?.username}</Text>
        </View>
        <Pressable
          onPress={handleLogout}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.6 }]}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Cerrar sesión"
        >
          <Feather name="log-out" size={18} color={T.text} />
        </Pressable>
      </View>

      {mostrarInicio ? (
        <View style={styles.inicio}>
          <View style={styles.inicioIcon}>
            <Feather name="file-plus" size={36} color={T.primary} />
          </View>
          <Text style={styles.inicioTitulo}>¿Nueva acta?</Text>
          <Text style={styles.inicioTexto}>
            Empieza un acta de vecindad regular. Para Predio Coliseo usa el menú.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.inicioBtn, pressed && styles.submitBtnPressed]}
            onPress={empezarActa}
            accessibilityRole="button"
            accessibilityLabel="Nueva acta"
          >
            <Feather name="plus" size={20} color="#fff" />
            <Text style={styles.submitText}>Nueva acta</Text>
          </Pressable>
          {totalBorradores > 0 && (
            <Pressable
              style={({ pressed }) => [styles.inicioBtnSec, pressed && { opacity: 0.7 }]}
              onPress={() => router.push('/borradores' as any)}
              accessibilityRole="button"
              accessibilityLabel="Ver borradores"
            >
              <Feather name="save" size={18} color={T.primary} />
              <Text style={styles.preguardadoText}>
                Seguir un borrador ({totalBorradores})
              </Text>
            </Pressable>
          )}
        </View>
      ) : (<>
      {/* ── PROGRESO ── */}
      <View
        style={styles.progressWrap}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`Progreso del acta: ${seccionesCompletas} de ${progresoSecciones.length} secciones completas`}
      >
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${(seccionesCompletas / progresoSecciones.length) * 100}%` }]} />
        </View>
        <Text style={styles.progressText}>{seccionesCompletas} de {progresoSecciones.length} secciones completas</Text>
      </View>

      {/* ── FORMULARIO ── */}
      <KeyboardAwareScrollView
        bottomOffset={24}
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: 24 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* El tipo de registro (regular / acta inicial / por zona) ya no se elige
            aquí: lo define la entrada del sidebar con la que se abrió el formulario
            (Nueva Acta, Predio Coliseo → Nueva Acta Inicial / Nueva Zona). */}
    <View style={styles.tipoActaCard}>
      <Text style={styles.tipoActaLabel}>TIPO DE ACTA</Text>
      <View style={styles.tipoActaRow}>
        {TIPO_ACTA_OPTIONS.map((opt) => {
          const active = form.tipoActa === opt.value;
          return (
            <Pressable
              key={opt.value}
              style={({ pressed }) => [
                styles.tipoActaBtn,
                active && styles.tipoActaBtnActive,
                (tipoActaDeMadre || isEditing) && !active && { opacity: 0.45 },
                pressed && !tipoActaDeMadre && !isEditing && { opacity: 0.8 },
              ]}
              onPress={() => set("tipoActa", opt.value)}
              disabled={!!tipoActaDeMadre || isEditing}
              accessibilityRole="button"
              accessibilityLabel={opt.label}
              accessibilityState={{ selected: active, disabled: !!tipoActaDeMadre }}
            >
              <Text style={[styles.tipoActaBtnText, active && styles.tipoActaBtnTextActive]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {!!tipoActaDeMadre && (
        <Text style={styles.tipoActaNota}>Es el mismo tipo de su acta madre.</Text>
      )}
    </View>

        {/* 1. DATOS DEL PROPIETARIO, */}

        {/* <TemplateSelector
        onAplicar={handleAplicarTemplate}
        onGuardarActual={() => setModalTemplateVisible(true)}
      /> */}
        {/* Zona del lote: con qué acta madre queda relacionada. */}
        {esZona && !!form.actaMadreUuid && (
          <View style={styles.madreBanner}>
            <Feather name="link" size={14} color={C.primary} />
            <Text style={styles.madreBannerTxt} numberOfLines={2}>
              Relacionada con{' '}
              <Text style={styles.madreBannerFuerte}>
                {loteActivo?.actaMadreUuid === form.actaMadreUuid && loteActivo?.actaMadreEtiqueta
                  ? loteActivo.actaMadreEtiqueta
                  : `el acta madre ${form.actaMadreUuid}`}
              </Text>
            </Text>
          </View>
        )}

        {encabezadoColapsado ? (
          <View style={styles.encabezadoCard}>
            <View style={styles.encabezadoHeader}>
              <View style={styles.encabezadoIconBg}>
                <Feather name="file-text" size={18} color={C.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.encabezadoTitulo}>Información inicial del acta</Text>
                <Text style={styles.encabezadoSub}>
                  Se llenará con el encabezado <Text style={styles.encabezadoVersionTxt}>V{versionEnUso}</Text>
                  {fechaCorta(fechaVersionEnUso) ? ` · ${fechaCorta(fechaVersionEnUso)}` : ''}
                </Text>
              </View>
            </View>
            <Text style={styles.encabezadoResumen} numberOfLines={2}>
              {(form.direccion ?? '').trim() || 'Sin dirección'} · {(form.nombre ?? '').trim() || 'Sin propietario'}
            </Text>
            <Pressable
              style={({ pressed }) => [styles.encabezadoBtn, pressed && { opacity: 0.85 }]}
              onPress={() => setModalEncabezadoVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Verificar información inicial del acta"
            >
              <Feather name="eye" size={15} color="#fff" />
              <Text style={styles.encabezadoBtnTxt}>Verificar información inicial del acta</Text>
            </Pressable>
          </View>
        ) : (
        <>
         <CollapsibleSection
          icon="user"
          title="Datos del Propietario"
          filled={!!((form.nombre ?? "").trim() && (form.cedula ?? "").trim() && (form.direccion ?? "").trim())}
          filledLabel="Datos completos"
          emptyLabel="Faltan datos"
        >
          {/* Bloqueo visual cuando es edición desde Actas Predio Coliseo */}
          {isEditing && (
            <View style={styles.lockedBanner}>
              <Feather name="lock" size={13} color="#7C3AED" />
              <Text style={styles.lockedBannerText}>
                La cabecera no se edita al corregir un acta. Si hay un error aquí, pídele a Coordinación o a PowerChina que lo corrija desde el panel.
              </Text>
            </View>
          )}

          <Field label="Nombre completo" error={errors.nombre}>
            <Input
              style={[styles.input, errors.nombre && styles.inputError, isEditing && styles.inputLocked]}
              placeholder="Ej. Juan García López"
              autoCorrect={false} autoCapitalize="words"
              placeholderTextColor={C.textSecondary}
              value={form.nombre}
              onChangeText={(v) => {
                if (isEditing) return;
                setPropietario("nombre", v);
                if (errors.nombre) setErrors((e) => ({ ...e, nombre: undefined }));
              }}
              editable={!isEditing}
            />
          </Field>

          <Field label="Cédula de identidad" error={errors.cedula}>
            <Input
              style={[styles.input, errors.cedula && styles.inputError, isEditing && styles.inputLocked]}
              placeholder="Ej. 12345678"
              placeholderTextColor={C.textSecondary}
              value={form.cedula}
              onChangeText={(v) => {
                if (isEditing) return;
                set("cedula", v.replace(/\D/g, ""));
                if (errors.cedula) setErrors((e) => ({ ...e, cedula: undefined }));
              }}
              keyboardType="numeric"
              maxLength={12}
              editable={!isEditing && !na.cedula}
            />
            <NoAplicaToggle dato="Cédula" value={!!na.cedula} disabled={isEditing} onChange={(v) => marcarNoAplica("cedula", v)} />
          </Field>

          <Field label="Celular">
            <Input
              style={[styles.input, isEditing && styles.inputLocked]}
              placeholder="Ej. 3001234567"
              placeholderTextColor={C.textSecondary}
              value={form.telefono}
              onChangeText={(v) => { if (!isEditing) setPropietario("telefono", v.replace(/\D/g, "")); }}
              keyboardType="phone-pad"
              maxLength={15}
              editable={!isEditing && !na.celular}
            />
            <NoAplicaToggle dato="Celular" value={!!na.celular} disabled={isEditing} onChange={(v) => marcarNoAplica("celular", v)} />
          </Field>

          <Field label="Correo electrónico">
            <Input
              style={[styles.input, isEditing && styles.inputLocked]}
              placeholder="propietario@correo.com"
              placeholderTextColor={C.textSecondary}
              value={form.propCorreo}
              onChangeText={(v) => { if (!isEditing) setPropietario("propCorreo", v.trim()); }}
              keyboardType="email-address"
              editable={!isEditing && !na.correo}
            />
            <NoAplicaToggle dato="Correo" value={!!na.correo} disabled={isEditing} onChange={(v) => marcarNoAplica("correo", v)} />
          </Field>
          {campoMotivoNoAplica}

          {esMadre && (
            <InfoBox text="El dueño no firma aquí: al final, Social le envía desde el panel un solo link (&quot;Firmas del lote&quot;) a este celular o correo, y con esa firma quedan firmadas esta acta y todas sus zonas." />
          )}

          <Field label="Dirección" error={errors.direccion}>
            <Input
              style={[styles.input, styles.inputMultiline, errors.direccion && styles.inputError, isEditing && styles.inputLocked]}
              placeholder="Calle, número, barrio, ciudad..."
              autoCorrect={false}
              placeholderTextColor={C.textSecondary}
              value={form.direccion}
              onChangeText={(v) => {
                if (isEditing) return;
                set("direccion", v);
                if (errors.direccion) setErrors((e) => ({ ...e, direccion: undefined }));
              }}
              multiline
              numberOfLines={3}
              editable={!isEditing}
            />
          </Field>    

          {/* ZONA / APARTAMENTO — no aplica dentro de una acta "Por Zona" */}
          {!esZona && (
            <View pointerEvents={isEditing ? "none" : "auto"} style={isEditing ? { opacity: 0.6 } : undefined}>
              <ToggleField
                label="¿El predio se divide en zonas / apartamentos?"
                value={form.tieneZona ?? false}
                onChange={(v) => { set("tieneZona", v); if (!v) set("zonaDesc", ""); }}
              />
              {form.tieneZona && (
                <View style={styles.zonaContainer}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Input
                      style={[styles.input, styles.zonaInput]}
                      placeholder="Ej. Torre 1 Apto 234 / Zona B"
                      autoCorrect={false}
                      placeholderTextColor={C.textSecondary}
                      value={form.zonaDesc ?? ""}
                      onChangeText={(v) => set("zonaDesc", v)}
                    />
                    {form.zonaDesc?.trim() ? (
                      <View style={styles.zonaPreview}>
                        <Feather name="eye" size={11} color={C.primary} />
                        <Text style={styles.zonaPreviewText} numberOfLines={2}>
                          Se enviará como: {form.direccion.trim()
                            ? `${form.direccion.trim()}, ${form.zonaDesc.trim()}`
                            : form.zonaDesc.trim()}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              )}
            </View>
          )}
        </CollapsibleSection>
        </>
        )}

        {/* Zona con lote: el propietario viene del encabezado, pero quien firma
            es el dueño o residente de esta zona. */}
        {encabezadoColapsado && (
          <Section icon="home" title="Dueño o residente de la zona">
            <InfoBox text="Persona que firma esta acta: el propietario o residente de la zona." />
            <Field label="Nombre completo">
              <Input style={styles.input} placeholder="Nombre y apellidos" placeholderTextColor={C.textSecondary}
                value={form.firmaPropietarioPredio.nombre} onChangeText={(v) => setFirmaProp("nombre", v)}
                autoCorrect={false} autoCapitalize="words" />
            </Field>
            <Field label="Celular">
              <Input style={styles.input} placeholder="Ej. 3001234567" placeholderTextColor={C.textSecondary}
                value={form.firmaPropietarioPredio.celular}
                onChangeText={(v) => setFirmaProp("celular", v.replace(/\D/g, ""))}
                keyboardType="phone-pad" maxLength={15} editable={!na.celular} />
              <NoAplicaToggle dato="Celular" value={!!na.celular} onChange={(v) => marcarNoAplica("celular", v)} />
            </Field>
            <Field label="Correo electrónico">
              <Input style={styles.input} placeholder="propietario@correo.com" placeholderTextColor={C.textSecondary}
                value={form.firmaPropietarioPredio.correo} onChangeText={(v) => setFirmaProp("correo", v.trim())}
                keyboardType="email-address" editable={!na.correo} />
              <NoAplicaToggle dato="Correo" value={!!na.correo} onChange={(v) => marcarNoAplica("correo", v)} />
            </Field>
            {campoMotivoNoAplica}
          </Section>
        )}

        {/* PERSONAL EN SITIO — selección de cuadrilla arriba (dic 2026). Va en
            observaciones, no en los recuadros de firma. */}
        <FirmaSection icon="users" title="Personal en sitio" signed={faltantesPersonalSitio(personalSitio).length === 0}>
          <InfoBox text="Equipo PowerChina de la visita y acompañantes. No firman los recuadros del acta: quedan en observaciones y sus firmas se adjuntan como evidencia fotográfica. El Representante Delegado de Sencia y el Profesional Técnico del acta firman después, fuera del app." />
          <PersonalSitioSection
            value={personalSitio}
            onChange={(p) => set("personalSitio", p)}
            token={user?.token}
          />
        </FirmaSection>

        {!encabezadoColapsado && (
        <>
        {/* 2. INTERVENTORÍA: ya no se captura en el app (dic 2026). Los links de
            firma van al usuario "Interventoría" del panel. Los campos inter* se
            conservan en el form para no borrar los datos de actas viejas al editarlas. */}

        {/* 3. DATOS DEL PREDIO */}
          <Section icon="home" title="Datos del Predio">
          <View style={styles.row}>
            <View style={styles.rowHalf}>
              <Field label="Frente">
                <InputMetros placeholder="Ej. 10" value={partirFrenteFondo(form.longitudFrenteYFondo).frente}
                  onChange={(v) => set("longitudFrenteYFondo", unirFrenteFondo(v, partirFrenteFondo(form.longitudFrenteYFondo).fondo))} />
              </Field>
            </View>
            <View style={styles.rowHalf}>
              <Field label="Fondo">
                <InputMetros placeholder="Ej. 20" value={partirFrenteFondo(form.longitudFrenteYFondo).fondo}
                  onChange={(v) => set("longitudFrenteYFondo", unirFrenteFondo(partirFrenteFondo(form.longitudFrenteYFondo).frente, v))} />
              </Field>
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.rowHalf}>
              <Field label="No. de pisos">
                <Input style={styles.input} placeholder="Ej. 2" placeholderTextColor={C.textSecondary}
                  value={form.numeroPisos} onChangeText={(v) => set("numeroPisos", v.replace(/\D/g, ""))} keyboardType="numeric" maxLength={2} />
              </Field>
            </View>
            <View style={styles.rowHalf}>
              <Field label="Estrato">
                <Input style={styles.input} placeholder="Ej. 3" placeholderTextColor={C.textSecondary}
                  value={form.estrato} onChangeText={(v) => set("estrato", v.replace(/\D/g, ""))} keyboardType="numeric" maxLength={1} />
              </Field>
            </View>
          </View>
          {!OCULTOS.anioConstruccion && (
          <View style={styles.row}>
            <View style={styles.rowHalf}>
              <Field label="Año construcción">
                <Input style={styles.input} placeholder="Ej. 1998" placeholderTextColor={C.textSecondary}
                  value={form.anioConstruccion} onChangeText={(v) => set("anioConstruccion", v.replace(/\D/g, ""))} keyboardType="numeric" maxLength={4} />
              </Field>
            </View>
          </View>
          )}
          <View style={styles.divider} />
          <ToggleField label="¿Está ocupada actualmente?" value={form.estaOcupada} onChange={(v) => set("estaOcupada", v)} />
        </Section>
        </>
        )}
        {/* 4-B. UBICACIÓN Y ZONA — solo visible si ES zona */}
        {esZona && (
          <Section icon="map-pin" title="Ubicación de la Zona">
            <InfoBox text="Indica a qué zona del predio corresponde esta acta y captura su ubicación." />
            
            <Field label="Zona / Unidad">
              <Input
                style={styles.input}
                placeholder="Ej. Cabina 2, Palco Norte, Zona VIP, Local 14..."
                autoCorrect={false}
                placeholderTextColor={C.textSecondary}
                value={form.zonaDesc ?? ''}
                onChangeText={(v) => set('zonaDesc', v)}
              />
            </Field>

            <MapPicker
              latitud={form.latitud}
              longitud={form.longitud}
              onLocationChange={(lat, lng) => {
                setField('latitud', lat);
                setField('longitud', lng);
              }}
            />
          </Section>
        )}
        {/* 4. INSPECCIÓN DE FACHADA Y UBICACIÓN */}
          <CollapsibleSection
          icon="map"
          title="Cerramiento y Estados de Fachada"
          filled={
            form.latitud !== null ||
            form.fotosFachada.length > 0 ||
            !!(form.acabadosPisos ?? "").trim() ||
            !!(form.estadoFachada ?? "").trim()
          }
          filledLabel="Con información"
          emptyLabel="Sin georef ni fotos"
        >
          <InfoBox text="Registra la ubicación del predio, el estado exterior, y adjunta las fotografías de fachada." />
          {/* Georeferenciación — no aplica en "Por Zona", ya tiene su propio mapa arriba */}
          {!esZona && (
            <>
              <View style={styles.fachadaSubHeader}>
                <View style={styles.fachadaSubIconBg}><Feather name="map-pin" size={12} color={C.primary} /></View>
                <Text style={styles.fachadaSubTitle}>Georeferenciación</Text>
              </View>
              <MapPicker latitud={form.latitud} longitud={form.longitud}
                onLocationChange={(lat, lng) => { setField("latitud", lat); setField("longitud", lng); }} />
              <View style={styles.fachadaDivider} />
            </>
          )}
          <View style={styles.fachadaSubHeader}>
            <View style={styles.fachadaSubIconBg}><Feather name="grid" size={12} color={C.primary} /></View>
            <Text style={styles.fachadaSubTitle}>Acabados, Cerramiento y Estados de Fachada</Text>
          </View>
          <Field label="Tipo de acabados en pisos y su estado">
            <Input style={[styles.input, styles.inputMultilineSmall]}
              placeholder="Ej. Cerámica — buen estado, sin grietas visibles" placeholderTextColor={C.textSecondary}
              value={form.acabadosPisos} onChangeText={(v) => set("acabadosPisos", v)} multiline numberOfLines={2} />
          </Field>
          <Field label="Cerramiento y estados de fachada">
            <Input style={[styles.input, styles.inputMultilineSmall]}
              placeholder="Ej. Pintura — buen estado, con mantenimiento reciente" placeholderTextColor={C.textSecondary}
              value={form.estadoFachada} onChangeText={(v) => set("estadoFachada", v)} multiline numberOfLines={2} />
          </Field>
          <View style={styles.fachadaDivider} />
          <View style={styles.fachadaSubHeader}>
            <View style={styles.fachadaSubIconBg}><Feather name="image" size={12} color={C.primary} /></View>
            <Text style={styles.fachadaSubTitle}>Fotografías de Fachada</Text>
          </View>
          <Text style={styles.fachadaSubDesc}>
            Fotos del exterior del predio. Se guardarán como fachada_001.jpg, fachada_002.jpg, etc.
          </Text>
          <PhotoPickerSection photos={form.fotosFachada} onPhotosChange={(fotos) => set("fotosFachada", fotos)} />
        </CollapsibleSection>

        {/* 5-7. SERVICIOS, USO ACTUAL Y ACCESO VEHICULAR — en una zona con lote vienen del encabezado */}
        {!encabezadoColapsado && (
        <>
        {/* 5. SERVICIOS PÚBLICOS */}
         <Section icon="zap" title="Servicios Públicos">
          <InfoBox text="Seleccione el estado de cada servicio. En 'Otros' describa servicios adicionales." />
          <View style={styles.servicesGrid}>
            {SERVICIOS.map(({ key, label }) => (
              <View key={key} style={styles.serviceItem}>
                <SelectField label={label} value={(form as any)[key]} options={SERVICIO_OPTIONS}
                  onChange={(v) => set(key as keyof FormData, v)} defaultEmpty="No Aplica" />
              </View>
            ))}
            <View style={styles.serviceItem}>
              <Field label="Otros">
                <Input style={[styles.input, styles.serviceInput]} placeholder="Describa cuál..."
                  placeholderTextColor={C.textSecondary} value={form.servicioOtros}
                  onChangeText={(v) => set("servicioOtros", v)} />
              </Field>
            </View>
          </View>
        </Section>

        {/* 6. USO ACTUAL */}
          <Section icon="layers" title="Uso Actual del Predio">
          <InfoBox text={`Escriba el uso (máx. ${USO_MAX_CHARS} caracteres). Si lo deja vacío se enviará como 'N/A'.`} />
          {USOS_ACTUALES.map(({ key, label }) => (
            <View key={key} style={styles.usoRow}>
              <Text style={styles.usoLabel}>{label}</Text>
              <View style={styles.usoInputContainer}>
                <Input style={styles.input} placeholder="N/A" placeholderTextColor={C.textSecondary}
                  value={(form as any)[key]} onChangeText={(v) => set(key as keyof FormData, v)}
                  maxLength={USO_MAX_CHARS} />
              </View>
            </View>
          ))}
        </Section>

        {/* 7. ACCESO VEHICULAR */}
          <Section icon="truck" title="Acceso Vehicular">
          <ToggleField label="¿Tiene garaje?" value={form.tieneGaraje} onChange={(v) => set("tieneGaraje", v)} />
          {form.tieneGaraje && (
            <>
              <View style={styles.row}>
                <View style={styles.rowHalf}>
                  <Field label="Cantidad de garajes">
                    <Input style={styles.input} placeholder="Ej. 1" placeholderTextColor={C.textSecondary}
                      value={form.cantidadGarajes} onChangeText={(v) => set("cantidadGarajes", v.replace(/\D/g, ""))} keyboardType="numeric" maxLength={2} />
                  </Field>
                </View>
                <View style={styles.rowHalf}>
                  <Field label="Se usa como">
                    <Input style={styles.input} placeholder="Ej. Tienda" placeholderTextColor={C.textSecondary}
                      value={form.usoGaraje} onChangeText={(v) => set("usoGaraje", v)} />
                  </Field>
                </View>
              </View>
              <View style={styles.row}>
                <View style={styles.rowHalf}>
                  <Field label="Uso comercial">
                    <Input style={styles.input} placeholder="Ej. Tienda" placeholderTextColor={C.textSecondary}
                      value={form.usoGarajeComercial} onChangeText={(v) => set("usoGarajeComercial", v)} />
                  </Field>
                </View>
                <View style={styles.rowHalf}>
                  <Field label="Uso residencial">
                    <Input style={styles.input} placeholder="Ej. Sí" placeholderTextColor={C.textSecondary}
                      value={form.usoGarajeResidencial} onChangeText={(v) => set("usoGarajeResidencial", v)} />
                  </Field>
                </View>
              </View>
            </>
          )}
          <Field label="Ancho de acceso vehicular">
            <InputMetros placeholder="Ej. 3.5" value={quitarM(form.anchoAccesoVehicular)}
              onChange={(v) => set("anchoAccesoVehicular", conM(v))} />
          </Field>
        </Section>
        </>
        )}

        {/* 8. EVALUACIÓN ESTRUCTURAL */}
  {!esMadre &&(
          <Section icon="alert-triangle" title="Evaluación Estructural">
          <InfoBox text="Las fisuras son discontinuidades en muros, vigas, columnas, losas y placas de entrepiso." />
          <ToggleField label="Fisuras superficiales" description="Discontinuidad cerrada que no afecta la calidad estructural."
            value={form.fisurasCerradas} onChange={(v) => set("fisurasCerradas", v)} />
          {form.fisurasCerradas && (
            <Input style={[styles.input, styles.inputMultilineSmall, styles.inputCrece, styles.inputIndented]}
              placeholder="Descripción de ubicación y alcance..." placeholderTextColor={C.textSecondary}
              value={form.fisurasCerradasDesc} onChangeText={(v) => set("fisurasCerradasDesc", v)} multiline />
          )}
          <View style={styles.divider} />
          <ToggleField label="Fisuras profundas" description="Discontinuidad abierta (0.2–2.0 mm) que puede afectar la estabilidad."
            value={form.fisurasAbiertas} onChange={(v) => set("fisurasAbiertas", v)} />
          {form.fisurasAbiertas && (
            <Input style={[styles.input, styles.inputMultilineSmall, styles.inputCrece, styles.inputIndented]}
              placeholder="Descripción de ubicación y alcance..." placeholderTextColor={C.textSecondary}
              value={form.fisurasAbiertasDesc} onChangeText={(v) => set("fisurasAbiertasDesc", v)} multiline />
          )}
          <View style={styles.divider} />
          <ToggleField label="Grietas" description="Discontinuidad abierta (>2.0 mm, prof. >10 mm) que afecta estabilidad."
            value={form.grietas} onChange={(v) => set("grietas", v)} />
          {form.grietas && (
            <Input style={[styles.input, styles.inputMultilineSmall, styles.inputCrece, styles.inputIndented]}
              placeholder="Descripción de ubicación y alcance..." placeholderTextColor={C.textSecondary}
              value={form.grietasDesc} onChangeText={(v) => set("grietasDesc", v)} multiline />
          )}
          <View style={styles.divider} />
          {([
            ["humedadesDesc",      "Humedades"],
            ["marcosPuertasDesc",  "Marcos de puertas"],
            ["marcosVentanasDesc", "Marcos de ventanas"],
            ["roturasVidrioDesc",  "Roturas de vidrio"],
          ] as const).map(([k, label]) => (
            <Field key={k} label={`${label} (opcional)`}>
              <Input style={[styles.input, styles.inputMultilineSmall, styles.inputCrece]}
                placeholder="Estado técnico y completo, o NA si no aplica" placeholderTextColor={C.textSecondary}
                value={(form as any)[k] ?? ""} onChangeText={(v) => set(k, v)} multiline />
            </Field>
          ))}
        </Section>
  )}

        {/* 9. VERTICALIDAD */}
        {showVerticalidad &&  !esMadre &&(
          <Section icon="bar-chart-2" title="Verticalidad (≥4 niveles)">
            <InfoBox text="Verificar por topografía la verticalidad a lo largo de un vértice de la edificación." />
            <ToggleField label="¿Se evidencia variación de verticalidad?" value={form.verticalidad} onChange={(v) => set("verticalidad", v)} />
            <Field label="Notas y observaciones topográficas">
              <Input style={[styles.input, styles.inputMultilineSmall]}
                placeholder="Descripción del resultado del levantamiento topográfico..."
                placeholderTextColor={C.textSecondary} value={form.verticalidadNotas}
                onChangeText={(v) => set("verticalidadNotas", v)} multiline numberOfLines={2} />
            </Field>
          </Section>
        )}

        {/* 10. DOCUMENTACIÓN ADICIONAL */}
       
<Section icon="file-text" title="Documentación Adicional">
  {!OCULTOS.planTopografico && (
  <ToggleField
    label="Plano de ubicación topográfica radicado"
    description="Incluye predios, vías y demás zonas involucradas en la actividad."
    value={form.planTopografico}
    onChange={(v) => set("planTopografico", v)}
  />
  )}

  {!esZona && (
    <>
      <Text style={{ fontSize: 12, fontFamily: 'Inter_600SemiBold', color: C.textSecondary,
        textTransform: 'uppercase', marginTop: 4 }}>
        Documentación adicional
      </Text>
      <Text style={{ fontSize: 12, fontFamily: 'Inter_400Regular', color: C.textSecondary }}>
        Planos, licencias, permisos u otro soporte del predio (PDF, Word, Excel o imagen — máx. 20 MB c/u).
      </Text>

      {documentosAdicionales.map((doc, idx) => (
        <View key={`${doc.uri}-${idx}`} style={{
          flexDirection: 'row', alignItems: 'center', gap: 10,
          borderWidth: 1, borderColor: C.border, backgroundColor: C.inputBg,
          borderRadius: 12, padding: 12,
        }}>
          <Feather name="file-text" size={18} color={C.primary} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontFamily: 'Inter_600SemiBold', color: C.text }} numberOfLines={1}>
              {doc.nombre}
            </Text>
            <Input
              style={{ fontSize: 12, fontFamily: 'Inter_400Regular', color: C.textSecondary, padding: 0, marginTop: 2 }}
              placeholder="Descripción (opcional)"
              placeholderTextColor={C.textSecondary}
              value={doc.descripcion}
              onChangeText={(v) => {
                const actualizados = documentosAdicionales.map((d, i) => i === idx ? { ...d, descripcion: v } : d);
                set("documentosAdicionales", actualizados);
              }}
            />
          </View>
          <Pressable
            onPress={() => set("documentosAdicionales", documentosAdicionales.filter((_, i) => i !== idx))}
            hitSlop={14}
            accessibilityRole="button"
            accessibilityLabel="Quitar documento"
            style={{ minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' }}
          >
            <Feather name="x" size={18} color={C.textSecondary} />
          </Pressable>
        </View>
      ))}

      <Pressable
        onPress={async () => {
          const result = await DocumentPicker.getDocumentAsync({
            type: [
              'application/pdf',
              'application/msword',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              'application/vnd.ms-excel',
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              'image/*',
            ],
            multiple: true,
            copyToCacheDirectory: true,
          });
          if (result.canceled || !result.assets?.length) return;

          const MAX_BYTES = 20 * 1024 * 1024;
          const validos: typeof documentosAdicionales = [];
          const rechazados: string[] = [];
          for (const asset of result.assets) {
            if ((asset.size ?? 0) > MAX_BYTES) {
              rechazados.push(`${asset.name} (pesa más de 20 MB)`);
              continue;
            }
            validos.push({ uri: asset.uri, nombre: asset.name, descripcion: "" });
          }
          if (rechazados.length) {
            Alert.alert("Algunos archivos no se agregaron", rechazados.join('\n'));
          }
          if (validos.length) {
            set("documentosAdicionales", [...documentosAdicionales, ...validos]);
          }
        }}
        accessibilityRole="button"
        accessibilityLabel="Agregar documento"
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
          borderWidth: 1.5, borderStyle: 'dashed', borderColor: T.borderStrong,
          backgroundColor: T.surface, borderRadius: 12, minHeight: 52, paddingHorizontal: 14,
        }}
      >
        <Feather name="upload" size={18} color={C.primary} />
        <Text style={{ fontSize: 15, fontFamily: 'Inter_600SemiBold', color: C.primary }}>
          Agregar documento
        </Text>
      </Pressable>
    </>
  )}

  <View style={styles.divider} />
  <Field label="Observaciones del profesional">
    <Input style={[styles.input, styles.inputMultiline]}
      placeholder="Cualquier observación adicional..." placeholderTextColor={C.textSecondary}
      value={form.observacionesProfesional} onChangeText={(v) => set("observacionesProfesional", v)}
      multiline numberOfLines={4} />
  </Field>
</Section>

        {/* 11. FOTOGRAFÍAS GENERALES */}
    {!esMadre &&(
              <Section icon="camera" title="Fotografías Generales">
          <InfoBox text="Fotos del interior, estructura, y demás elementos del predio." />
          <PhotoPickerSection photos={form.fotos} onPhotosChange={(fotos) => set("fotos", fotos)}
            showDescription={true} maxPhotos={15} />
        </Section>
    )}

        {/* 12. VIDEOS */}
{ !esMadre &&(
          <Section icon="video" title="Videos">
          <VideoPickerSection
            videos={form.videos}
            onVideosChange={(videos) => set("videos", videos)}
            onVerVideo={() => abrirVistaPrevia("videos")}
          />
        </Section>
)}

        {/* 14. RESUMEN (completo, antes de la firma del propietario) */}
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>Resumen del Registro</Text>
          <SummaryItem icon="file-text"   label="Tipo acta"       value={form.tipoActa ? form.tipoActa.charAt(0).toUpperCase() + form.tipoActa.slice(1) : "—"} filled={!!form.tipoActa} />
          <SummaryItem icon="user"        label="Nombre"          value={(form.nombre ?? "").trim() || "—"}  filled={!!(form.nombre ?? "").trim()} />
          <SummaryItem icon="credit-card" label="Cédula"          value={(form.cedula ?? "").trim() || "—"}  filled={!!(form.cedula ?? "").trim()} />
          <SummaryItem icon="map-pin"     label="Dirección"       value={direccionFinal() || "—"}             filled={!!direccionFinal()} />
          <SummaryItem icon="phone"       label="Teléfono"        value={(form.telefono ?? "").trim() || "—"} filled={!!(form.telefono ?? "").trim()} />
          <SummaryItem icon="home"        label="Pisos"           value={form.numeroPisos ? `${form.numeroPisos} pisos — estrato ${form.estrato || "?"}` : "—"} filled={!!form.numeroPisos} />
          <SummaryItem icon="map-pin"     label="Ubicación"       value={form.latitud !== null ? `${Number(form.latitud).toFixed(5)}, ${Number(form.longitud).toFixed(5)}` : "Sin capturar"} filled={form.latitud !== null} />
          <SummaryItem icon="zap"         label="Servicios"       value={SERVICIOS.map((sv) => `${sv.label}: ${(form as any)[sv.key] || "N/A"}`).join(" · ")} filled={SERVICIOS.some((sv) => !!(form as any)[sv.key])} />
          <SummaryItem icon="alert-triangle" label="Estructura"   value={[form.fisurasCerradas && "Fisuras superficiales", form.fisurasAbiertas && "Fisuras profundas", form.grietas && "Grietas"].filter(Boolean).join(", ") || "Sin hallazgos"} filled />
          <SummaryItem icon="camera"      label="Fotos generales" value={`${form.fotos.length} adjuntas`}        filled={form.fotos.length > 0} />
          <SummaryItem icon="image"       label="Fotos fachada"   value={`${form.fotosFachada.length} adjuntas`} filled={form.fotosFachada.length > 0} />
          <SummaryItem icon="video"       label="Videos"          value={`${form.videos.length} adjuntos`}       filled={form.videos.length > 0} />
          <SummaryItem icon="paperclip"   label="Documentos"      value={`${documentosAdicionales.length} adjuntos`} filled={documentosAdicionales.length > 0} />
          <SummaryItem icon="users"       label="Cuadrilla"       value={personalSitio.cuadrilla || "A mano"} filled={!!personalSitio.cuadrilla} />
          <SummaryItem icon="tool"        label="Prof. técnico"   value={personalSitio.tecnico.nombre.trim() ? `${personalSitio.tecnico.nombre.trim()}${personalSitio.tecnico.firma ? (personalSitio.tecnico.precargada ? " · firma precargada" : " · firmó") : " · sin firma"}` : "—"} filled={!!personalSitio.tecnico.firma} />
          <SummaryItem icon="heart"       label="Gestor social"   value={personalSitio.social.nombre.trim() ? `${personalSitio.social.nombre.trim()}${personalSitio.social.firma ? (personalSitio.social.precargada ? " · firma precargada" : " · firmó") : " · sin firma"}` : "—"} filled={!!personalSitio.social.firma} />
          {personalSitio.sencia.activo && (
            <SummaryItem icon="award"     label="Acomp. Sencia"   value={personalSitio.sencia.nombre.trim() || "—"} filled={!!personalSitio.sencia.firma} />
          )}
          {personalSitio.interventoria.activo && (
            <SummaryItem icon="briefcase" label="Acomp. Interv."  value={personalSitio.interventoria.nombre.trim() || "—"} filled={!!personalSitio.interventoria.firma} />
          )}
          {(form.observacionesProfesional ?? "").trim() ? (
            <View style={styles.resumenObs}>
              <Text style={styles.summaryLabel}>Observaciones</Text>
              <Text style={styles.resumenObsTxt}>{form.observacionesProfesional.trim()}</Text>
            </View>
          ) : null}
          {esMadre ? (
            <SummaryItem icon="home"      label="Firma propiet."  value="Por link al final, por todo el lote" filled />
          ) : (
            <SummaryItem icon="home"      label="Firma propiet."
              value={form.firmaPropietarioPredio.noFirma
                ? `No firma: ${(form.firmaPropietarioPredio.motivoNoFirma ?? "").trim() || "falta el motivo"}`
                : form.firmaPropietarioPredio.firma
                  ? (form.firmaPropietarioPredio.conAsistencia
                    ? `Capturada, con asistencia de ${(form.firmaPropietarioPredio.asistente?.nombre ?? "").trim() || "—"}`
                    : "Capturada")
                  : "Sin capturar"}
              filled={firmaPropietarioResuelta(form.firmaPropietarioPredio)} />
          )}
        </View>

        {/* 15. FIRMA — DUEÑO DEL PREDIO (primero revisa la vista previa) */}
        <FirmaSection icon="home" title={esMadre ? "Dueño del Predio" : "Firma del Dueño del Predio"}
          signed={esMadre ? !!((form.firmaPropietarioPredio.celular ?? "").trim() || (form.firmaPropietarioPredio.correo ?? "").trim()) : firmaPropietarioResuelta(form.firmaPropietarioPredio)}>
          {!esMadre && (<>
          <ToggleField label="Dueño no desea firmar" value={!!form.firmaPropietarioPredio.noFirma}
            onChange={(v) => { setNoFirma(v); limpiarError("motivoNoFirma"); }} />
          {form.firmaPropietarioPredio.noFirma && (
            <>
              <Field label="Motivo exacto por el que no desea firmar" error={errors.motivoNoFirma}>
                <Input style={[styles.input, styles.inputMultiline, errors.motivoNoFirma && styles.inputError]}
                  placeholder="Escribe el motivo tal como lo expresa el dueño..." placeholderTextColor={C.textSecondary}
                  value={form.firmaPropietarioPredio.motivoNoFirma ?? ""}
                  onChangeText={(v) => { setFirmaProp("motivoNoFirma", v); limpiarError("motivoNoFirma"); }}
                  multiline numberOfLines={4} />
              </Field>
              <InfoBox text={`En el acta y en observaciones quedará que el dueño no firmó, con este motivo, la fecha (${new Date(form.firmaPropietarioPredio.noFirmaFecha ?? Date.now()).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" })}) y quién cerró el acta: ${quienCierra || "el usuario del app"}.`} />
            </>
          )}
          </>)}
          {!(form.firmaPropietarioPredio.noFirma && !esMadre) && (
          <InfoBox text={esMadre
            ? "Acta inicial del lote: el dueño NO firma aquí. Al final, Social le envía desde el panel un solo link (\"Firmas del lote\") al celular o correo de Datos del Propietario, y con esa firma quedan firmadas esta acta y todas sus zonas."
            : `Firma manuscrita de ${(form.firmaPropietarioPredio.nombre ?? "").trim() || "el propietario o residente del predio"}. Sus datos de contacto van ${encabezadoColapsado ? "en Dueño o residente de la zona" : "en Datos del Propietario"}, arriba.`} />
          )}

          {!esMadre && (<>
          <Pressable
            style={({ pressed }) => [styles.vistaPreviaBtn, pressed && { opacity: 0.8 }]}
            onPress={() => abrirVistaPrevia("revision")}
            accessibilityRole="button"
          >
            <Feather name="eye" size={18} color={T.primary} />
            <Text style={styles.vistaPreviaTxt}>Ver vista previa del acta</Text>
          </Pressable>

          {!form.firmaPropietarioPredio.noFirma && (<>
          <ToggleField label="Recibe asistencia al firmar" value={!!form.firmaPropietarioPredio.conAsistencia}
            onChange={setConAsistencia} />
          {form.firmaPropietarioPredio.conAsistencia && (
            <>
              <InfoBox text="Datos de la persona que ayuda al dueño a firmar. Quedan en observaciones del acta; la firma y los datos del recuadro siguen siendo los del dueño." />
              <Field label="Nombre completo de quien asiste" error={errors.asistenteNombre}>
                <Input style={[styles.input, errors.asistenteNombre && styles.inputError]} autoCorrect={false} autoCapitalize="words"
                  placeholder="Nombre y apellidos" placeholderTextColor={C.textSecondary}
                  value={form.firmaPropietarioPredio.asistente?.nombre ?? ""}
                  onChangeText={(v) => { setAsistente("nombre", v); limpiarError("asistenteNombre"); }} />
              </Field>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Field label="Cédula" error={errors.asistenteCedula}>
                    <Input style={[styles.input, errors.asistenteCedula && styles.inputError]} keyboardType="number-pad"
                      placeholder="Solo números" placeholderTextColor={C.textSecondary}
                      value={form.firmaPropietarioPredio.asistente?.cedula ?? ""}
                      onChangeText={(v) => { setAsistente("cedula", v.replace(/\D/g, "")); limpiarError("asistenteCedula"); }} />
                  </Field>
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Celular" error={errors.asistenteCelular}>
                    <Input style={[styles.input, errors.asistenteCelular && styles.inputError]} keyboardType="phone-pad"
                      placeholder="3001234567" placeholderTextColor={C.textSecondary}
                      value={form.firmaPropietarioPredio.asistente?.celular ?? ""}
                      onChangeText={(v) => { setAsistente("celular", v); limpiarError("asistenteCelular"); }} />
                  </Field>
                </View>
              </View>
              <Field label="Correo de contacto" error={errors.asistenteCorreo}>
                <Input style={[styles.input, errors.asistenteCorreo && styles.inputError]} keyboardType="email-address"
                  placeholder="correo@ejemplo.com" placeholderTextColor={C.textSecondary}
                  value={form.firmaPropietarioPredio.asistente?.correo ?? ""}
                  onChangeText={(v) => { setAsistente("correo", v.trim()); limpiarError("asistenteCorreo"); }} />
              </Field>
            </>
          )}

          {form.revisionPropietario || form.firmaPropietarioPredio.firma ? (
            <>
              {form.revisionPropietario && (
                <View style={styles.sigConfirm}>
                  <Feather name="check-square" size={13} color="#2E7D32" />
                  <Text style={[styles.sigConfirmText, { color: "#2E7D32" }]}>Check del Propietario: revisó el acta</Text>
                </View>
              )}
              <Field label="Firma">
                <SignaturePad value={form.firmaPropietarioPredio.firma} nombre={form.firmaPropietarioPredio.nombre} onSignatureChange={(sig) => setFirmaProp("firma", sig)} />
              </Field>
              {form.firmaPropietarioPredio.firma && (
                <View style={styles.sigConfirm}>
                  <Feather name="check-circle" size={13} color="#2E7D32" />
                  <Text style={[styles.sigConfirmText, { color: "#2E7D32" }]}>Firma capturada</Text>
                </View>
              )}
            </>
          ) : (
            <View style={styles.firmaBloqueada}>
              <Feather name="lock" size={16} color={T.text} />
              <Text style={styles.firmaBloqueadaTxt}>
                Antes de firmar, el propietario revisa la vista previa del acta y se marca el Check del Propietario.
              </Text>
            </View>
          )}
          </>)}
          </>)}
        </FirmaSection>

        {Object.keys(errors).length > 0 && (
          <View style={styles.errorSummary}>
            <View style={styles.errorSummaryHeader}>
              <Feather name="alert-circle" size={18} color={T.error} />
              <Text style={styles.errorSummaryTitle}>
                Hay {Object.keys(errors).length} campo{Object.keys(errors).length > 1 ? "s" : ""} con error
              </Text>
            </View>
            {errors.nombre    && <Text style={styles.errorSummaryItem}>• Nombre: {errors.nombre}</Text>}
            {errors.cedula    && <Text style={styles.errorSummaryItem}>• Cédula: {errors.cedula}</Text>}
            {errors.direccion && <Text style={styles.errorSummaryItem}>• Dirección: {errors.direccion}</Text>}
            {([
              ["motivoNoFirma", "Firma del dueño"], ["asistenteNombre", "Asistencia"], ["asistenteCedula", "Asistencia"],
              ["asistenteCelular", "Asistencia"], ["asistenteCorreo", "Asistencia"],
            ] as const).map(([k, etiqueta]) => errors[k] ? (
              <Text key={k} style={styles.errorSummaryItem}>• {etiqueta}: {errors[k]}</Text>
            ) : null)}
          </View>
        )}

        {esMadre && (
          <InfoBox text="Esta es el acta principal del predio: de ella salen las actas de cada zona. Por eso aquí no se pide más material audiovisual; las fotos y videos se toman en cada zona." />
        )}

      </KeyboardAwareScrollView>

      {/* ── BARRA DE ACCIONES FIJA ── */}
      <View style={[styles.actionBar, { paddingBottom: Math.max(bottomPadding, 12) + 4 }]}>
        {/* PREGUARDADO */}
        <Pressable
          style={({ pressed }) => [styles.preguardadoBtn, pressed && styles.submitBtnPressed]}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); handlePreguardado(); }}
          accessibilityRole="button"
          accessibilityLabel="Guardar borrador"
        >
          <Feather name="save" size={18} color={T.primary} />
          <Text style={styles.preguardadoText}>Borrador</Text>
        </Pressable>

        {/* ENVIAR */}
        <Pressable
          style={({ pressed }) => [styles.submitBtn, pressed && styles.submitBtnPressed, isSubmitting && styles.submitBtnDisabled]}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); handleSubmit(); }}
          disabled={isSubmitting}
          accessibilityRole="button"
          accessibilityLabel={isEditing ? "Guardar cambios" : "Enviar registro"}
          accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Feather name={isEditing ? "edit-2" : "upload-cloud"} size={18} color="#fff" />
              <Text style={styles.submitText}>{isEditing ? "Guardar Cambios" : "Enviar Registro"}</Text>
            </>
          )}
        </Pressable>
      </View>

      </>)}

      {/* ── OVERLAY ── */}
      {sidebarOpen && (
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={closeSidebar} />
      )}

      {/* ── SIDEBAR ── */}
      <Animated.View
        style={[styles.sidebar, { paddingTop: topPadding + 8 }, { transform: [{ translateX: sidebarAnim }] }]}
      >
        {/* Cabecera */}
        <View style={styles.sidebarHeader}>
          <View style={styles.sidebarLogoRow}>
            <View style={styles.sidebarLogoBadge}>
              <Text style={styles.sidebarLogoText}>S</Text>
            </View>
            <View>
              <Text style={styles.sidebarAppName}>Sencia</Text>
              <Text style={styles.sidebarAppSub}>Actas de Vecindad</Text>
            </View>
          </View>
          <Pressable onPress={closeSidebar} hitSlop={8} style={styles.sidebarClose} accessibilityRole="button" accessibilityLabel="Cerrar menú">
            <Feather name="x" size={18} color={C.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.sidebarDivider} />

        {/* Cola de subida */}
        <QueueStatusBar onPress={() => navigateTo('/queue')} />

        <View style={styles.sidebarDivider} />

        {/* ★ Predio Coliseo — lote de actas con cabecera compartida ★ */}
        <LoteMovistarArena
          loteActivo={loteActivo}
          onNuevaActaInicial={nuevaActaInicialMovistar}
          onNuevaZona={nuevaZonaDelLote}
          onCerrarLote={cerrarLoteMovistar}
          onElegirActaMadre={() => setModalMadreVisible(true)}
        />
        <ElegirActaMadreModal
          visible={modalMadreVisible}
          codigoProyecto={loteActivo?.codigoProyecto || CODIGO_PROYECTO_MOVISTAR}
          token={user?.token}
          uuidActual={loteActivo?.actaMadreUuid}
          onClose={() => setModalMadreVisible(false)}
          onElegir={elegirActaMadre}
        />

        <View style={styles.sidebarDivider} />

        {/* Nueva acta regular (se resalta cuando es la que se está llenando) */}
        <Pressable
          style={({ pressed }) => [
            styles.sidebarItem,
            esNormal && !isEditing && styles.sidebarItemActive,
            pressed && { opacity: 0.7 },
          ]}
          onPress={nuevaActaRegular}
          accessibilityRole="button"
          accessibilityLabel="Nueva acta"
        >
          <View style={[styles.sidebarItemIcon, esNormal && !isEditing && styles.sidebarItemIconActive]}>
            <Feather name="plus-circle" size={16} color={esNormal && !isEditing ? "#fff" : C.primary} />
          </View>
          <View style={styles.sidebarItemText}>
            <Text style={[styles.sidebarItemLabel, esNormal && !isEditing && styles.sidebarItemLabelActive]}>Nueva Acta</Text>
            <Text style={styles.sidebarItemDesc}>Acta regular</Text>
          </View>
        </Pressable>
{/* Borradores con badge */}
<Pressable
  style={({ pressed }) => [styles.sidebarItem, pressed && { opacity: 0.7 }]}
  onPress={() => navigateTo('/borradores')}
  accessibilityRole="button"
  accessibilityLabel="Borradores"
>
  <View style={styles.sidebarItemIcon}>
    <Feather name="save" size={16} color={C.primary} />
  </View>
  <View style={styles.sidebarItemText}>
    <Text style={styles.sidebarItemLabel}>Borradores</Text>
    <Text style={styles.sidebarItemDesc}>Actas guardadas localmente</Text>
  </View>
  {totalBorradores > 0 && (
    <View style={styles.sidebarBadge}>
      <Text style={styles.sidebarBadgeText}>{totalBorradores}</Text>
    </View>
  )}
</Pressable>

{/* Resto de ítems */}
{SIDEBAR_ITEMS.map((item) => (
  <Pressable
    key={item.route}
    style={({ pressed }) => [styles.sidebarItem, pressed && { opacity: 0.7 }]}
    onPress={() => navigateTo(item.route)}
    accessibilityRole="button"
    accessibilityLabel={item.label}
  >
    <View style={styles.sidebarItemIcon}>
      <Feather name={item.icon} size={16} color={C.primary} />
    </View>
    <View style={styles.sidebarItemText}>
      <Text style={styles.sidebarItemLabel}>{item.label}</Text>
      <Text style={styles.sidebarItemDesc}>{item.description}</Text>
    </View>
    <Feather name="chevron-right" size={14} color={C.textSecondary} />
  </Pressable>
))}

        <View style={styles.sidebarDivider} />

        {/* Footer usuario */}
        <View style={styles.sidebarFooter}>
          <View style={styles.sidebarUserRow}>
            <View style={styles.sidebarUserAvatar}>
              <Text style={styles.sidebarUserAvatarText}>
                {(user?.nombre ?? user?.username)?.charAt(0).toUpperCase() ?? "U"}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sidebarUserName}>{user?.nombre ?? user?.username}</Text>
              <Text style={styles.sidebarUserRole}>Operador</Text>
            </View>
            <Pressable
              onPress={handleLogout}
              style={({ pressed }) => [styles.sidebarLogoutBtn, pressed && { opacity: 0.6 }]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Cerrar sesión"
            >
              <Feather name="log-out" size={16} color={C.error} />
            </Pressable>
          </View>
        </View>
      </Animated.View>

      {/* ── Loading overlay ── */}
      {loadingActa && (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: "rgba(255,255,255,0.85)", zIndex: 50,
          justifyContent: "center", alignItems: "center", gap: 12 }}>
          <ActivityIndicator size="large" color={C.primary} />
          <Text style={{ fontSize: 14, fontFamily: "Inter_500Medium", color: C.textSecondary }}>
            Cargando datos del registro...
          </Text>
        </View>
      )}


      <EncabezadoInicialModal
        visible={modalEncabezadoVisible}
        versiones={versionesLote}
        versionActiva={versionEnUso}
        onClose={() => setModalEncabezadoVisible(false)}
        onUsarVersion={usarVersionEncabezado}
        onGuardarNuevaVersion={guardarVersionEncabezado}
      />

      <VistaPreviaActa
        visible={vistaPreviaVisible}
        datosActa={datosVistaPrevia}
        yaRevisado={!!form.revisionPropietario}
        irA={vistaPreviaModo === "videos" ? "videos" : undefined}
        onCerrar={() => setVistaPreviaVisible(false)}
        onRevisado={() => set("revisionPropietario", { fecha: new Date().toISOString() })}
      />
      <GuardarBorradorModal
  visible={modalBorradorVisible}
  nombreSugerido={form.direccion || form.nombre || ''}
  onGuardar={handleGuardarBorrador}
  onCancelar={() => setModalBorradorVisible(false)}
/>

 <GuardarBorradorModal
  visible={modalTemplateVisible}
  nombreSugerido={form.nombre || ''}
  onGuardar={handleGuardarComoTemplate}
  onCancelar={() => setModalTemplateVisible(false)}
/>
    </View>
  );
}

// ─────────────────────────────────────────────
// SUB-COMPONENTES
// ─────────────────────────────────────────────

function Section({ icon, title, children }: { icon: any; title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={[styles.sectionHeader, styles.sectionHeaderOpen]}>
        <SectionHeading icon={icon} title={title} />
      </View>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <View style={styles.fieldContainer}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      {children}
      {error && (
        <View style={styles.fieldError} accessibilityRole="alert">
          <Feather name="alert-circle" size={14} color={T.error} />
          <Text style={styles.fieldErrorText}>{error}</Text>
        </View>
      )}
    </View>
  );
}

function InfoBox({ text }: { text: string }) {
  return (
    <View style={styles.infoBox}>
      <Feather name="info" size={16} color={C.primary} />
      <Text style={styles.infoText}>{text}</Text>
    </View>
  );
}

function SummaryItem({ icon, label, value, filled }: { icon: any; label: string; value: string; filled: boolean }) {
  return (
    <View style={styles.summaryItem}>
      <View style={[styles.summaryIconWrap, filled && styles.summaryIconWrapFilled]}>
        <Feather name={icon} size={14} color={T.primary} />
      </View>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={[styles.summaryValue, filled && styles.summaryValueFilled]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

// ─────────────────────────────────────────────
// ESTILOS
// ─────────────────────────────────────────────

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 18, gap: 12 },
  iconBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: T.surface, justifyContent: "center", alignItems: "center" },
  topBarCenter: { flex: 1 },
  topBarTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: T.text, letterSpacing: -0.3 },
  topBarSub:   { fontSize: 12, fontFamily: "Inter_400Regular", color: T.textSecondary, marginTop: 1 },

  progressWrap:  { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, gap: 6, backgroundColor: T.background,
    borderBottomWidth: 1, borderBottomColor: T.border },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: "#EBEBEB", overflow: "hidden" },
  progressFill:  { height: 6, borderRadius: 3, backgroundColor: T.lime },
  progressText:  { fontSize: 13, fontFamily: "Inter_600SemiBold", color: T.textSecondary },

  scroll:  { flex: 1 },

  inicio:       { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 14 },
  inicioIcon:   { width: 80, height: 80, borderRadius: 20, backgroundColor: T.surface,
    borderWidth: 1, borderColor: T.border, justifyContent: "center", alignItems: "center", marginBottom: 6 },
  inicioTitulo: { fontSize: 26, fontFamily: "Inter_700Bold", color: T.text },
  inicioTexto:  { fontSize: 15, fontFamily: "Inter_400Regular", color: T.textSecondary,
    textAlign: "center", maxWidth: 360, marginBottom: 10 },
  inicioBtn:    { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: T.primary, borderRadius: 12, height: 56, width: "100%", maxWidth: 360 },
  inicioBtnSec: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    borderRadius: 12, height: 52, width: "100%", maxWidth: 360, borderWidth: 1, borderColor: T.primary },
  content: { padding: 16, gap: 16 },

  actionBar: { flexDirection: "row", gap: 12, paddingHorizontal: 16, paddingTop: 12,
    backgroundColor: T.background, borderTopWidth: 1, borderTopColor: T.border },

  tipoActaCard: { backgroundColor: T.background, borderRadius: 16, padding: 16, gap: 12,
    borderWidth: 1, borderColor: T.border,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 1 },
  tipoActaLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.textSecondary },
  tipoActaRow:   { flexDirection: "row", gap: 10 },
  tipoActaBtn:   { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    minHeight: 48, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: T.border, backgroundColor: T.background },
  tipoActaBtnActive:     { backgroundColor: C.primary, borderColor: C.primary },
  tipoActaBtnText:       { fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.textSecondary },
  tipoActaBtnTextActive: { color: "#fff" },
  tipoActaNota:          { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: -4 },

  encabezadoCard: { backgroundColor: T.background, borderRadius: 16, padding: 16, gap: 12,
    borderWidth: 1, borderColor: T.border,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 1 },
  encabezadoHeader:     { flexDirection: "row", alignItems: "center", gap: 12 },
  encabezadoIconBg:     { width: 40, height: 40, borderRadius: 20, backgroundColor: T.surface, justifyContent: "center", alignItems: "center" },
  encabezadoTitulo:     { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text },
  encabezadoSub:        { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 2 },
  encabezadoVersionTxt: { fontFamily: "Inter_700Bold", color: C.primary },
  madreBanner: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: T.surface, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12,
  },
  madreBannerTxt:    { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: C.text },
  madreBannerFuerte: { fontFamily: "Inter_600SemiBold", color: C.primary },
  encabezadoResumen:    { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary, lineHeight: 18 },
  encabezadoBtn:        { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: T.primary, minHeight: 52, paddingHorizontal: 16, borderRadius: 12 },
  encabezadoBtnTxt:     { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" },

  section: { backgroundColor: T.background, borderRadius: 16, overflow: "hidden",
    borderWidth: 1, borderColor: T.border,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 1 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72,
    paddingHorizontal: 16, paddingVertical: 14, backgroundColor: T.background },
  sectionHeaderOpen: { borderBottomWidth: 1, borderBottomColor: T.border },
  sectionIconBg: { width: 40, height: 40, borderRadius: 20, backgroundColor: T.surface, justifyContent: "center", alignItems: "center" },
  sectionIconBgDone: { backgroundColor: T.lime },
  sectionHeadText: { flex: 1, alignItems: "flex-start", gap: 6 },
  sectionTitle:  { fontSize: 18, fontFamily: "Inter_700Bold", color: T.text, letterSpacing: -0.2 },
  sectionBody:   { padding: 16, gap: 16 },

  statusChip:         { backgroundColor: T.dia, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  statusChipDone:     { backgroundColor: T.lime },
  statusChipText:     { fontSize: 13, fontFamily: "Inter_600SemiBold", color: T.text },
  statusChipTextDone: { color: T.onLime },

  lockedBanner: { flexDirection: "row", alignItems: "flex-start", gap: 8,
    backgroundColor: "#F5F3FF", borderRadius: 12, padding: 12,
    borderLeftWidth: 3, borderLeftColor: "#7C3AED" },
  lockedBannerText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: "#6D28D9", lineHeight: 17 },

  fieldContainer: { gap: 8 },
  fieldLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: T.textSecondary },
  input: { backgroundColor: T.background, borderRadius: 12, borderWidth: 1, borderColor: T.borderStrong, minHeight: INPUT_HEIGHT,
    paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, fontFamily: "Inter_400Regular", color: T.text },
  inputFocused: { borderColor: T.bengala, borderWidth: 2, paddingHorizontal: 13 },
  inputMultiline:      { minHeight: 96, textAlignVertical: "top", paddingTop: 13 },
  inputMultilineSmall: { minHeight: 64, textAlignVertical: "top", paddingTop: 13 },
  // Crece con el texto hasta 3 veces su alto inicial; de ahí en adelante hace scroll por dentro.
  inputCrece:          { maxHeight: 64 * 3 },
  inputIndented:  { marginTop: 8, borderLeftWidth: 3, borderLeftColor: C.primary + "55", borderRadius: 10, backgroundColor: C.primary + "08" },
  inputError:     { borderColor: T.error, backgroundColor: "#FFF8F6" },
  inputLocked:    { backgroundColor: T.surface, borderColor: T.border, color: C.textSecondary, opacity: 0.65 },
  fieldError:     { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  fieldErrorText: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", color: T.error },

  zonaContainer: { flexDirection: "row", alignItems: "flex-start", gap: 10,
    backgroundColor: T.surface, borderRadius: 12, borderWidth: 1, borderColor: T.border, padding: 12, marginTop: 4 },
  zonaInput:   { marginBottom: 0 },
  zonaPreview: { flexDirection: "row", alignItems: "flex-start", gap: 6,
    backgroundColor: T.surface, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 7 },
  zonaPreviewText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: C.primary, lineHeight: 17 },

  selectBtn:      { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  selectBtnText:  { fontSize: 16, fontFamily: "Inter_400Regular", color: C.text, flex: 1 },
  selectDropdown: { backgroundColor: T.background, borderRadius: 12, borderWidth: 1, borderColor: T.border,
    overflow: "hidden", marginTop: 2, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3 },
  selectOption:           { flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    minHeight: 52, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: T.border },
  selectOptionActive:     { backgroundColor: T.surface },
  selectOptionText:       { fontSize: 16, fontFamily: "Inter_400Regular", color: C.text },
  selectOptionTextActive: { fontFamily: "Inter_600SemiBold", color: C.primary },

  emailHint: { flexDirection: "row", alignItems: "flex-start", gap: 9,
    backgroundColor: T.surface, borderRadius: 12, padding: 12 },
  emailHintText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, lineHeight: 18 },

  infoBox:  { flexDirection: "row", alignItems: "flex-start", gap: 9,
    backgroundColor: T.surface, borderRadius: 12, padding: 12 },
  infoText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, lineHeight: 18 },

  row:     { flexDirection: "row", gap: 12 },
  rowHalf: { flex: 1 },
  divider: { height: 1, backgroundColor: T.border, marginVertical: 2 },

  servicesGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  serviceItem:  { width: "47%" },
  serviceLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: T.textSecondary },
  serviceInput: { paddingVertical: 11, fontSize: 15 },

  usoRow:            { flexDirection: "row", alignItems: "center", gap: 12 },
  usoLabel:          { width: 120, fontSize: 14, fontFamily: "Inter_500Medium", color: C.text },
  usoInputContainer: { flex: 1 },

  metrosWrap:      { justifyContent: "center" },
  metrosInput:     { paddingRight: 34 },
  metrosSufijo:    { position: "absolute", right: 14, fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.textSecondary },
  fachadaDivider:  { height: 1, backgroundColor: C.border, marginVertical: 6 },
  fachadaSubHeader:{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  fachadaSubIconBg:{ width: 28, height: 28, borderRadius: 14, backgroundColor: T.surface, justifyContent: "center", alignItems: "center" },
  fachadaSubTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.1 },
  fachadaSubDesc:  { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, lineHeight: 17, marginBottom: 8, marginLeft: 34 },

  sigConfirm:     { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  sigConfirmText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: T.primary },

  summary: { backgroundColor: T.background, borderRadius: 16, padding: 16, gap: 12,
    borderWidth: 1, borderColor: T.border,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 1 },
  summaryTitle:          { fontSize: 18, fontFamily: "Inter_700Bold", color: T.text, marginBottom: 6, letterSpacing: -0.1 },
  summaryItem:           { flexDirection: "row", alignItems: "center", gap: 10 },
  summaryIconWrap:       { width: 28, height: 28, borderRadius: 14, backgroundColor: T.surface, justifyContent: "center", alignItems: "center" },
  summaryIconWrapFilled: { backgroundColor: T.lime },
  summaryLabel:          { fontSize: 13, fontFamily: "Inter_600SemiBold", color: T.textSecondary, width: 110 },
  summaryValue:          { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary },
  summaryValueFilled:    { color: C.text, fontFamily: "Inter_500Medium" },
  resumenObs:    { gap: 4, paddingTop: 2 },
  resumenObsTxt: { fontSize: 13, fontFamily: "Inter_400Regular", color: T.text, lineHeight: 18 },
  vistaPreviaBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    borderWidth: 1.5, borderColor: T.primary, borderRadius: 12, height: 50, backgroundColor: T.white,
  },
  vistaPreviaTxt: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: T.primary },
  firmaBloqueada: { flexDirection: "row", gap: 10, alignItems: "flex-start", backgroundColor: T.dia, borderRadius: 12, padding: 12 },
  firmaBloqueadaTxt: { flex: 1, fontSize: 13.5, fontFamily: "Inter_500Medium", color: T.text, lineHeight: 19 },
  uploadNote: { flexDirection: "row", alignItems: "flex-start", gap: 7,
    backgroundColor: T.surface, borderRadius: 12, padding: 12, marginTop: 4 },
  uploadNoteText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: T.textSecondary, lineHeight: 18 },

  preguardadoBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: T.background, borderRadius: 12, height: 52,
    borderWidth: 1, borderColor: T.primary,
  },
  preguardadoText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: T.primary },

  submitBtn:         { flex: 1.6, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    backgroundColor: T.primary, borderRadius: 12, height: 52 },
  submitBtnPressed:  { opacity: 0.85, transform: [{ scale: 0.985 }] },
  submitBtnDisabled: { opacity: 0.6 },
  submitText:        { fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" },

  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.38)", zIndex: 10 },
  sidebar: { position: "absolute", top: 0, left: 0, bottom: 0, width: SIDEBAR_WIDTH,
    backgroundColor: C.card, zIndex: 20,
    shadowColor: "#000", shadowOffset: { width: 5, height: 0 }, shadowOpacity: 0.12, shadowRadius: 20, elevation: 24 },

  sidebarHeader:     { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingBottom: 16 },
  sidebarLogoRow:    { flexDirection: "row", alignItems: "center", gap: 10 },
  sidebarLogoBadge:  { width: 38, height: 38, borderRadius: 11, backgroundColor: C.primary, justifyContent: "center", alignItems: "center" },
  sidebarLogoText:   { fontSize: 18, fontFamily: "Inter_700Bold", color: "#fff" },
  sidebarAppName:    { fontSize: 15, fontFamily: "Inter_700Bold", color: C.text, letterSpacing: -0.2 },
  sidebarAppSub:     { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary },
  sidebarClose:      { width: 48, height: 48, borderRadius: 24, backgroundColor: C.inputBg, justifyContent: "center", alignItems: "center" },
  sidebarDivider:    { height: 1, backgroundColor: C.border, marginHorizontal: 18, marginVertical: 6 },

  sidebarItem:            { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, minHeight: 56 },
  sidebarItemActive:      { backgroundColor: C.primary + "10", borderRadius: 13, marginHorizontal: 8 },
  sidebarItemIcon:        { width: 34, height: 34, borderRadius: 10, backgroundColor: C.inputBg, justifyContent: "center", alignItems: "center" },
  sidebarItemIconActive:  { backgroundColor: C.primary },
  sidebarItemText:        { flex: 1 },
  sidebarItemLabel:       { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text },
  sidebarItemLabelActive: { color: C.primary },
  sidebarItemDesc:        { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 1 },

  sidebarFooter:         { position: "absolute", bottom: 0, left: 0, right: 0, padding: 16 },
  sidebarUserRow:        { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.inputBg,
    borderRadius: 14, padding: 12, borderWidth: 1, borderColor: C.border },
  sidebarUserAvatar:     { width: 34, height: 34, borderRadius: 17, backgroundColor: C.primary, justifyContent: "center", alignItems: "center" },
  sidebarUserAvatarText: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" },
  sidebarUserName:       { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text },
  sidebarUserRole:       { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textSecondary },
  sidebarLogoutBtn:      { width: 48, height: 48, borderRadius: 24, backgroundColor: C.error + "15", justifyContent: "center", alignItems: "center" },
sidebarBadge: {
  backgroundColor: T.lime, borderRadius: 10,
  paddingHorizontal: 7, paddingVertical: 2, minWidth: 20, alignItems: 'center',
},
sidebarBadgeText: { fontSize: 12, fontFamily: 'Inter_700Bold', color: T.onLime },

  errorSummary:       { backgroundColor: "#FFF8F6", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: T.error, gap: 8 },
  errorSummaryHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  errorSummaryTitle:  { fontSize: 16, fontFamily: "Inter_600SemiBold", color: T.error },
  errorSummaryItem:   { fontSize: 14, fontFamily: "Inter_400Regular", color: T.error, paddingLeft: 4 },
});