import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
// Formulario en curso y borradores van en archivos: llevan firmas en base64 y
// en AsyncStorage (tope ~6 MB en Android) no caben 20-30 actas.
import almacenArchivo from '@/services/almacenArchivo';

// ─────────────────────────────────────────────
// FORM STORE (sin cambios)
// ─────────────────────────────────────────────

const initialFormData = {
  tipoActa: "",
  nombre: "", cedula: "", direccion: "", telefono: "", propCorreo: "",
  interCorreo: "", interNombre: "", interCargo: "",
  firmaConcesionario: { nombre: "", cedula: "", cargo: "", firma: null },
  firmaProfesional:   { nombre: "", cedula: "", cargo: "", firma: null },
  firmaPropietarioPredio: { nombre: "", correo: "", celular: "", firma: null },
  latitud: null, longitud: null,
  longitudFrenteYFondo: "", numeroPisos: "", estrato: "", anioConstruccion: "",
  estaOcupada: false,
  servicioAgua: "", servicioAlcantarillado: "", servicioEnergia: "",
  servicioTelefono: "", servicioGas: "", servicioOtros: "",
  usoResidencial: "", usoComercial: "", usoIndustrial: "", usoInstitucional: "",
  usoRecreacional: "", usoBaldio: "", usoBIC: "", usoMixto: "", usoOtro: "",
  tieneGaraje: false, cantidadGarajes: "", usoGaraje: "",
  usoGarajeComercial: "", usoGarajeResidencial: "", anchoAccesoVehicular: "",
  fisurasCerradas: false, fisurasCerradasDesc: "",
  fisurasAbiertas: false, fisurasAbiertasDesc: "",
  // Formato AYS-GESO (dic 2026), ítems 3.2 a 3.5
  humedadesDesc: "", marcosPuertasDesc: "", marcosVentanasDesc: "", roturasVidrioDesc: "",
  tieneZona: false, zonaDesc: "",
  acabadosPisos: "", estadoFachada: "",
  verticalidad: false, verticalidadNotas: "",
    // ── NUEVO ──
  tipoRegistro:    'normal',   // 'normal' | 'acta_madre' | 'zona_proyecto'
  codigoProyecto:  '',         // ej. 'movistar_arena_2025'
  encabezadoVersion: null,     // versión del encabezado con la que se llenó una zona (V1, V2…)
  actaMadreUuid:   null,       // zona: UUID del acta madre de su lote (ver iniciarLote)
  iniciado:        false,      // la pantalla de inicio ya se pasó ("¿Nueva acta?"); solo local, no se sube
planTopografico: false,
observacionesProfesional: "",  // ← agrégala de vuelta
  fotos: [], fotosFachada: [], videos: [], documentosAdicionales: [],
  // Equipo en sitio (dic 2026): PowerChina de una cuadrilla + acompañantes
  // opcionales. Va en observaciones del acta, no en los recuadros de firma.
  personalSitio: null,          // ver PERSONAL_SITIO_VACIO en components/PersonalSitioSection
  // El propietario revisó la vista previa del acta antes de firmar.
  revisionPropietario: null,    // { fecha: ISO } | null
  propietarioNoAplica: null,    // ver lib/noAplica.ts
};

export const useFormStore = create(
  persist(
    (set) => ({
      formData: initialFormData,
      setField: (field, value) => set(state => ({
        formData: { ...state.formData, [field]: value }
      })),
      clearForm: () => set({ formData: initialFormData }),
    }),
    {
      name: 'form-draft',
      storage: createJSONStorage(() => almacenArchivo),
    }
  )
);

// ─────────────────────────────────────────────
// CAMPOS QUE CONFORMAN UNA PLANTILLA DE PREDIO
// (Datos del propietario → Acceso vehicular)
// ─────────────────────────────────────────────

export const CAMPOS_TEMPLATE = [
  'nombre', 'cedula', 'direccion', 'telefono', 'propCorreo', 'propietarioNoAplica',
  'tieneZona', 'zonaDesc',
  'interNombre', 'interCargo', 'interCorreo',
  'longitudFrenteYFondo', 'numeroPisos', 'estrato', 'anioConstruccion', 'estaOcupada',
  'servicioAgua', 'servicioAlcantarillado', 'servicioEnergia',
  'servicioTelefono', 'servicioGas', 'servicioOtros',
  'usoResidencial', 'usoComercial', 'usoIndustrial', 'usoInstitucional',
  'usoRecreacional', 'usoBaldio', 'usoBIC', 'usoMixto', 'usoOtro',
  'tieneGaraje', 'cantidadGarajes', 'usoGaraje',
  'usoGarajeComercial', 'usoGarajeResidencial', 'anchoAccesoVehicular',
  'latitud', 'longitud',
];

// ─────────────────────────────────────────────
// STORE DE PLANTILLAS DE PREDIO
// ─────────────────────────────────────────────

export const usePredioTemplates = create(
  persist(
    (set, get) => ({
      templates: [],

      // Crea una plantilla a partir del formData actual
      // Solo extrae los campos relevantes (CAMPOS_TEMPLATE)
      crearDesdeForm: (nombreTemplate, formData) => {
        const datos = {};
        CAMPOS_TEMPLATE.forEach(k => { datos[k] = formData[k]; });

        const nueva = {
          id:       `tmpl_${Date.now()}`,
          nombre:   nombreTemplate,
          creadoEn: new Date().toISOString(),
          datos,
        };
        set(s => ({ templates: [...s.templates, nueva] }));
        return nueva;
      },

      actualizarTemplate: (id, nombreTemplate, formData) => {
        const datos = {};
        CAMPOS_TEMPLATE.forEach(k => { datos[k] = formData[k]; });
        set(s => ({
          templates: s.templates.map(t =>
            t.id === id ? { ...t, nombre: nombreTemplate, datos } : t
          ),
        }));
      },

      eliminarTemplate: (id) => {
        set(s => ({ templates: s.templates.filter(t => t.id !== id) }));
      },

      // Devuelve un objeto listo para pasarle a setField en el form
      // Solo los campos de la plantilla, el resto del form queda intacto
      getFieldsParaForm: (id) => {
        const tmpl = get().templates.find(t => t.id === id);
        return tmpl ? tmpl.datos : null;
      },
    }),
    {
      name:    'predio-templates',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

// ─────────────────────────────────────────────
// LOTE PREDIO COLISEO
// (cabecera compartida entre la acta madre y sus zonas)
// ─────────────────────────────────────────────

export const CODIGO_PROYECTO_MOVISTAR = 'movistar_arena_2025';

// Cabecera del lote = CAMPOS_TEMPLATE sin tieneZona/zonaDesc,
// que son específicos de cada zona y no deben compartirse.
export const CAMPOS_CABECERA_LOTE = CAMPOS_TEMPLATE.filter(
  k => k !== 'tieneZona' && k !== 'zonaDesc'
);

// Versiones del encabezado (= cabecera): V1 es la del Acta Inicial y cada
// edición desde el popup de la zona crea una versión nueva, sin tocar las
// anteriores. Cada acta guarda con cuál se llenó (formulario.encabezadoVersion).
// Un lote guardado antes de que existieran las versiones no tiene `versiones`:
// se trata como si su cabecera fuera la V1.
export const versionesDeLote = (lote) => {
  if (!lote) return [];
  if (lote.versiones?.length) return lote.versiones;
  return [{ numero: 1, cabecera: lote.cabecera, creadoEn: lote.iniciadoEn }];
};

// Valor vacío de los campos de la cabecera que no son texto.
const CAMPOS_NO_TEXTO = { propietarioNoAplica: null, estaOcupada: false, tieneGaraje: false, latitud: null, longitud: null };

// Cabecera del lote a partir del formulario de un acta ya subida (el
// `acta` de GET /api/registros/:uuid/acta). Mismo mapeo que usa form.tsx
// al cargar un acta para editarla.
export const cabeceraDesdeActa = (f) => {
  const desdeActa = {
    propCorreo:  f.firmaPropietario?.correo,
    interNombre: f.firmaInterventoria?.nombre,
    interCargo:  f.firmaInterventoria?.cargo,
    interCorreo: f.firmaInterventoria?.correo,
    latitud:     f.georef?.latitud  ?? f.latitud,
    longitud:    f.georef?.longitud ?? f.longitud,
  };
  const cabecera = {};
  CAMPOS_CABECERA_LOTE.forEach(k => {
    const v = k in desdeActa ? desdeActa[k] : f[k];
    cabecera[k] = v ?? (k in CAMPOS_NO_TEXTO ? CAMPOS_NO_TEXTO[k] : '');
  });
  return cabecera;
};

const TIPOS_ACTA = { inicio: 'inicio', seguimiento: 'seguimiento', cierre: 'cierre' };

// "Acta madre N° 24 · inicio · Diagonal 61C…" (sin número si aún no lo tiene).
export const etiquetaActaMadre = (acta, tipoActa, direccion) =>
  [
    acta ? `Acta madre N° ${acta}` : 'Acta madre',
    TIPOS_ACTA[tipoActa],
    (direccion ?? '').trim(),
  ].filter(Boolean).join(' · ');

export const useLoteMovistarArena = create(
  persist(
    (set, get) => ({
      // { codigoProyecto, actaMadreUuid, actaMadreEtiqueta, tipoActa, cabecera,
      //   iniciadoEn, totalZonas, versiones, versionActiva } | null
      // `cabecera` siempre es la de la versión activa.
      loteActivo: null,

      // Se llama al enviar la ACTA MADRE: fija la cabecera del lote (V1).
      // `actaMadreUuid` es el UUID con el que se sube la madre: cada zona lo
      // manda para que el servidor la ligue a ESTA madre y no a otra del
      // mismo proyecto (inicio/seguimiento/cierre, o un lote de otro año).
      iniciarLote: (formData, actaMadreUuid) => {
        const cabecera = {};
        CAMPOS_CABECERA_LOTE.forEach(k => { cabecera[k] = formData[k]; });
        const ahora = new Date().toISOString();
        set({
          loteActivo: {
            codigoProyecto: formData.codigoProyecto || CODIGO_PROYECTO_MOVISTAR,
            actaMadreUuid,
            // El número de acta lo pone el servidor: aquí todavía no se sabe.
            actaMadreEtiqueta: etiquetaActaMadre(null, formData.tipoActa, formData.direccion),
            tipoActa: formData.tipoActa || '',
            cabecera,
            iniciadoEn: ahora,
            totalZonas: 0,
            versiones: [{ numero: 1, cabecera, creadoEn: ahora }],
            versionActiva: 1,
          },
        });
      },

      // Toma como lote un acta madre ya subida (por este u otro gestor): el
      // teléfono baja su cabecera y las zonas nuevas quedan ligadas a ella.
      usarActaMadre: ({ codigoProyecto, uuid, acta, tipoActa, direccion, cabecera }) => {
        const ahora = new Date().toISOString();
        set({
          loteActivo: {
            codigoProyecto,
            actaMadreUuid: uuid,
            actaMadreEtiqueta: etiquetaActaMadre(acta, tipoActa, direccion),
            tipoActa: tipoActa || '',
            cabecera,
            iniciadoEn: ahora,
            totalZonas: 0,
            versiones: [{ numero: 1, cabecera, creadoEn: ahora }],
            versionActiva: 1,
          },
        });
      },

      // Crea una versión nueva a partir de una cabecera editada y la deja como
      // activa. Devuelve el número creado (null si no hay lote).
      agregarVersion: (cabeceraEditada) => {
        const lote = get().loteActivo;
        if (!lote) return null;
        const versiones = versionesDeLote(lote);
        const numero = Math.max(...versiones.map(v => v.numero)) + 1;
        const cabecera = {};
        CAMPOS_CABECERA_LOTE.forEach(k => { cabecera[k] = cabeceraEditada[k]; });
        set({
          loteActivo: {
            ...lote,
            cabecera,
            versiones: [...versiones, { numero, cabecera, creadoEn: new Date().toISOString() }],
            versionActiva: numero,
          },
        });
        return numero;
      },

      // Cambia la versión activa (p. ej. volver a la V1). Devuelve su cabecera.
      usarVersion: (numero) => {
        const lote = get().loteActivo;
        if (!lote) return null;
        const versiones = versionesDeLote(lote);
        const v = versiones.find(x => x.numero === numero);
        if (!v) return null;
        set({ loteActivo: { ...lote, cabecera: v.cabecera, versiones, versionActiva: numero } });
        return v.cabecera;
      },

      // Se llama al enviar cada ZONA del lote.
      registrarZonaSubida: () => set(s => (
        s.loteActivo
          ? { loteActivo: { ...s.loteActivo, totalZonas: s.loteActivo.totalZonas + 1 } }
          : s
      )),

      getCabeceraParaForm: () => get().loteActivo?.cabecera ?? null,

      cerrarLote: () => set({ loteActivo: null }),
    }),
    {
      name:    'lote-movistar-arena',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

// ─────────────────────────────────────────────
// STORE DE BORRADORES
// ─────────────────────────────────────────────

export const useBorradores = create(
  persist(
    (set, get) => ({
      borradores: [],

      // Guarda o actualiza un borrador
      // Si se pasa idExistente, actualiza; si no, crea uno nuevo
      guardarBorrador: (nombre, formData, templateId = null, idExistente = null) => {
        const ahora = new Date().toISOString();

        if (idExistente) {
          const existe = get().borradores.find(b => b.id === idExistente);
          if (existe) {
            const actualizado = { ...existe, nombre, formData, actualizadoEn: ahora };
            set(s => ({
              borradores: s.borradores.map(b => b.id === idExistente ? actualizado : b),
            }));
            return actualizado;
          }
        }

        const nuevo = {
          id:            `borrador_${Date.now()}`,
          nombre,
          templateId,
          creadoEn:      ahora,
          actualizadoEn: ahora,
          estado:        'borrador', // 'borrador' | 'en_cola' | 'subido'
          formData,
        };
        set(s => ({ borradores: [nuevo, ...s.borradores] }));
        return nuevo;
      },

      eliminarBorrador: (id) => {
        set(s => ({ borradores: s.borradores.filter(b => b.id !== id) }));
      },

      marcarEnCola: (id) => {
        set(s => ({
          borradores: s.borradores.map(b =>
            b.id === id ? { ...b, estado: 'en_cola' } : b
          ),
        }));
      },

      marcarSubido: (id) => {
        set(s => ({
          borradores: s.borradores.map(b =>
            b.id === id ? { ...b, estado: 'subido' } : b
          ),
        }));
      },

      // Atajos para la UI
      pendientesDeSubir: () => get().borradores.filter(b => b.estado === 'borrador'),
      enCola:            () => get().borradores.filter(b => b.estado === 'en_cola'),
      totalActivos:      () => get().borradores.filter(b => b.estado !== 'subido').length,
    }),
    {
      name:    'borradores-actas',
      storage: createJSONStorage(() => almacenArchivo),
    }
  )
);