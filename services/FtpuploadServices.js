// services/FTPUploadService.js
import * as FileSystem from 'expo-file-system/legacy';
import SSHClient from '@dylankenneally/react-native-ssh-sftp';
import { Buffer } from 'buffer';
import { API_BASE } from '../constants/api';
import ActasStorage from '@/modules/actas-storage';
import { esFirmaATrazos, trazosASvg } from '@/lib/firmaSvg';

// Overridable por .env.local (EXPO_PUBLIC_* — Expo las inyecta en el bundle)
// para poder probar contra un SFTP/backend local sin tocar estos defaults.
//
// A diferencia del FTP_CONFIG viejo, NO hay un fallback hardcodeado para la
// llave privada: era justamente el problema de seguridad (credenciales de
// prod en texto plano en el código fuente, ver incidente de seguridad
// documentado en las notas del proyecto). Si falta la variable de entorno,
// la subida falla con un error explícito en vez de conectarse con una
// credencial embebida en git.
const SFTP_CONFIG = {
  host:           process.env.EXPO_PUBLIC_SFTP_HOST    || 'vecindad.sencia.com.co',
  port:           Number(process.env.EXPO_PUBLIC_SFTP_PORT) || 9022,
  user:           process.env.EXPO_PUBLIC_SFTP_USER    || 'ftpuser',
  baseDir:        process.env.EXPO_PUBLIC_SFTP_BASEDIR || '/uploads',
  privateKeyB64:  process.env.EXPO_PUBLIC_SFTP_PRIVATE_KEY_B64 || null,
  passphrase:     process.env.EXPO_PUBLIC_SFTP_PASSPHRASE || undefined,
};

function obtenerLlavePrivada() {
  if (!SFTP_CONFIG.privateKeyB64) {
    throw new Error(
      'Falta EXPO_PUBLIC_SFTP_PRIVATE_KEY_B64 — configurá la llave privada SFTP en ' +
      '.env.local (desarrollo) o como EAS secret (build de producción). No se ' +
      'hardcodea acá por seguridad.'
    );
  }
  return Buffer.from(SFTP_CONFIG.privateKeyB64, 'base64').toString('utf8');
}

// fetch en React Native no tiene timeout: si el servidor acepta la conexión
// y no responde (se vio colgado en el handshake TLS), la promesa no resuelve
// nunca y el ítem quedaba en "Subiendo" para siempre aunque el SFTP ya
// hubiera terminado. Con el timeout vuelve como no confirmado y el worker lo
// deja en VERIFICANDO para re-consultar en el próximo tick.
const TIMEOUT_VALIDAR_MS = 20000;

export async function validarSubidaBackend(carpeta, token) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_VALIDAR_MS);
  try {
    const res = await fetch(`${API_BASE}/api/registros/${encodeURIComponent(carpeta)}/validar`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, completo: false, error: data.error || `HTTP ${res.status}` };
    }
    return data; // { ok, completo, done, total, subidos, faltantes, archivos }
  } catch (e) {
    const error = controller.signal.aborted
      ? 'El servidor no respondió a tiempo al confirmar la carga.'
      : e.message;
    return { ok: false, completo: false, error };
  } finally {
    clearTimeout(timer);
  }
}

// También lo usa uploadQueue.js para fijar el ID al encolar (ver encolar()).
export function generarIDUnico() {
  const ahora = new Date();
  const fecha = ahora.toISOString().replace(/[-:T.]/g, '').substring(0, 15);
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${fecha}_${random}`;
}

function extDeURI(uri, fallback = 'jpg') {
  const match = uri.match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
  return match ? match[1].toLowerCase() : fallback;
}

const esURILocal = (uri) =>
  uri.startsWith('file://') ||
  uri.startsWith('content://') ||
  (FileSystem.cacheDirectory && uri.startsWith(FileSystem.cacheDirectory));

const esURLRemota = (uri) =>
  uri.startsWith('http://') || uri.startsWith('https://');

async function base64AArchivoTemp(base64, nombre) {
  let datos = base64;
  const commaIndex = base64.indexOf(',');
  if (commaIndex !== -1) datos = base64.slice(commaIndex + 1);

  const uri = `${FileSystem.cacheDirectory}${nombre}`;

  await FileSystem.writeAsStringAsync(uri, datos, {
    encoding: FileSystem.EncodingType.Base64,
  });

  return uri;
}

function esBase64Valido(str) {
  if (typeof str !== 'string') return false;
  // Base64 puro (sin header data:) debe tener solo estos chars
  const base64Regex = /^[A-Za-z0-9+/=]+$/;
  return base64Regex.test(str.replace(/\s/g, ''));
}

/**
 * Descarga una URL remota al cache local para poder subirla por FTP.
 * Util cuando se edita un acta y las fotos/firmas ya tienen URL http.
 */
// Al re-subir un acta editada, lo que ya estaba en el servidor se baja para
// volver a subirlo. Antes un fallo de red devolvía null y el archivo se
// saltaba en silencio: el acta quedaba subida SIN esa foto/video (pasó con
// un "unexpected end of stream" contra prod). Ahora se reintenta y, si igual
// falla, se lanza el error: la subida falla entera y la cola la reintenta
// después, en vez de perder el archivo.
const INTENTOS_DESCARGA = 3;

async function descargarURLATemp(url, nombreArchivo) {
  const uri = `${FileSystem.cacheDirectory}${nombreArchivo}`;
  let motivo = '';
  for (let i = 1; i <= INTENTOS_DESCARGA; i++) {
    try {
      const result = await FileSystem.downloadAsync(url, uri);
      if (result.status === 200) return uri;
      // 404: el archivo ya no está en el servidor, no hay nada que conservar;
      // fallar acá dejaría el acta sin poder re-subirse nunca.
      if (result.status === 404) {
        console.warn(`⚠️ ${url} no existe en el servidor (404), se omite`);
        return null;
      }
      motivo = `status ${result.status}`;
    } catch (e) {
      motivo = e.message;
    }
    console.warn(`⚠️ Intento ${i}/${INTENTOS_DESCARGA} descargando ${url}: ${motivo}`);
    if (i < INTENTOS_DESCARGA) await new Promise(r => setTimeout(r, 2000 * i));
  }
  throw new Error(`No se pudo bajar ${nombreArchivo.replace(/^_tmp_/, '')} del servidor (${motivo}). Se reintentará la subida.`);
}

async function firmaAUriLocal(firmaRaw, nombreArchivo) {
  if (!firmaRaw || typeof firmaRaw !== 'string') return null;

  // Ya es URI local — usar directo
  if (firmaRaw.startsWith('file://')) return firmaRaw;

  // Data URL base64 (ej: data:image/png;base64,...)
  if (firmaRaw.startsWith('data:')) return await base64AArchivoTemp(firmaRaw, nombreArchivo);

  // SVG como string
  if (firmaRaw.startsWith('<svg') || firmaRaw.startsWith('<?xml')) {
    const uri = `${FileSystem.cacheDirectory}${nombreArchivo.replace('.png', '.svg')}`;
    await FileSystem.writeAsStringAsync(uri, firmaRaw, { encoding: FileSystem.EncodingType.UTF8 });
    return uri;
  }

  // URL remota (caso edición — ya existe en el servidor)
  // La descargamos para resubirla intacta
  if (esURLRemota(firmaRaw)) {
    return await descargarURLATemp(firmaRaw, nombreArchivo);
  }

  // Base64 puro sin header
  if (esBase64Valido(firmaRaw)) {
    return await base64AArchivoTemp(firmaRaw, nombreArchivo);
  }

  // Firma a mano del SignaturePad (paths separados por "|"). El viewBox sale
  // de los trazos: antes era fijo de 400×200 y en la tablet (pad de >1000 px)
  // la firma quedaba recortada o en blanco.
  if (esFirmaATrazos(firmaRaw)) {
    const svgContent = trazosASvg(firmaRaw);
    if (!svgContent) return null;
    const uri = `${FileSystem.cacheDirectory}${nombreArchivo.replace(/\.png$/, '.svg')}`;
    await FileSystem.writeAsStringAsync(uri, svgContent, { encoding: FileSystem.EncodingType.UTF8 });
    return uri;
  }

  console.warn('⚠️ Firma no reconocida:', firmaRaw.slice(0, 80));
  return null;
}

// ==================== MULTIMEDIA ====================
async function construirListaMultimedia(formulario) {
  const lista = [];
  const extra = formulario.extra || {};

  // ── Fotos generales y fachada ────────────────────
  for (const key of ['fotos', 'fotosFachada']) {
    const items = formulario[key] || [];
    for (let i = 0; i < items.length; i++) {
      const f = items[i];
      const uri = f.uri ?? f;
      const prefix = key === 'fotos' ? 'foto' : 'fachada';
      const nombreRemoto = `${prefix}_${String(i + 1).padStart(3, '0')}.${extDeURI(uri, 'jpg')}`;

      if (esURILocal(uri)) {
        lista.push({
          uriLocal: uri,
          nombreRemoto,
          categoria: key,
          descripcion: f.descripcion || `${key === 'fotos' ? 'Foto' : 'Fachada'} ${i + 1}`,
          esTemporal: false,
        });
      } else if (esURLRemota(uri)) {
        // Edición: la foto ya está en el servidor, la re-descargamos para resubirla
        const uriLocal = await descargarURLATemp(uri, `_tmp_${nombreRemoto}`);
        if (uriLocal) {
          lista.push({
            uriLocal,
            nombreRemoto,
            categoria: key,
            descripcion: f.descripcion || `${key === 'fotos' ? 'Foto' : 'Fachada'} ${i + 1}`,
            esTemporal: true,
          });
        }
      }
      // Si es null/undefined o no reconocida, se salta
    }
  }

  // ── Firmas (las 3) — SIEMPRE como archivos, NUNCA en el JSON ────────
  const firmasConfig = [
    {
      raw: extra.firmaConcesionario?.firma,
      nombre: 'firma_concesionario',
      desc: 'Firma del representante delegado concesionario',
    },
    {
      raw: extra.firmaProfesional?.firma,
      nombre: 'firma_profesional',
      desc: 'Firma del profesional técnico',
    },
    {
      raw: extra.firmaPropietarioPredio?.firma,
      nombre: 'firma_propietario_predio',
      desc: 'Firma del dueño del predio',
    },
  ];

  for (const f of firmasConfig) {
    if (!f.raw) continue;

    // Determinar extensión antes de resolver URI. Una data URI (la firma con
    // el nombre es un PNG data:image/png) o un archivo/URL (al editar, la firma
    // ya subida) conservan su formato; antes caían en la regla de "tiene una M
    // → paths SVG" y se subían como .svg aunque fueran PNG.
    let ext;
    if (f.raw.startsWith('data:image/')) {
      ext = f.raw.startsWith('data:image/svg') ? 'svg' : 'png';
    } else if (esURLRemota(f.raw) || f.raw.startsWith('file://')) {
      ext = extDeURI(f.raw, 'png');
    } else {
      const esSVG = f.raw.startsWith('<svg') || f.raw.startsWith('<?xml') || esFirmaATrazos(f.raw);
      ext = esSVG ? 'svg' : 'png';
    }
    const nombreArchivo = `${f.nombre}.${ext}`;

    const uriLocal = await firmaAUriLocal(f.raw, nombreArchivo);
    if (!uriLocal) continue;

    lista.push({
      uriLocal,
      nombreRemoto: nombreArchivo,
      categoria: 'firmas',
      descripcion: f.desc,
      esTemporal: true,
    });
  }

  // ── Firmas del personal en sitio → evidencia fotográfica ─────────
  // Van al final del registro fotográfico (categoría fotos, tipo
  // 'firma_sitio') con la persona en la descripción. En el datos.json,
  // formulario.personalSitio guarda solo el nombre del archivo.
  for (const f of firmasPersonalSitio(extra.personalSitio)) {
    // Firma con el dedo → .svg (antes se subía con nombre .png y contenido SVG,
    // y el panel no la mostraba).
    const ext = f.raw.startsWith('data:image/jpeg') ? 'jpg'
      : (esURLRemota(f.raw) || f.raw.startsWith('file://')) ? extDeURI(f.raw, 'png')
      : esFirmaATrazos(f.raw) ? 'svg' : 'png';
    const nombreArchivo = `firma_sitio_${f.clave}.${ext}`;
    const uriLocal = await firmaAUriLocal(f.raw, nombreArchivo);
    if (!uriLocal) continue;
    lista.push({
      uriLocal,
      nombreRemoto: nombreArchivo,
      categoria: 'fotos',
      tipo: 'firma_sitio',
      descripcion: f.desc,
      esTemporal: true,
    });
  }

  // ── Videos ────────────────────────────────────────
  const videos = formulario.videos || [];
  for (let i = 0; i < videos.length; i++) {
    const v = videos[i];
    const uri = v.uri ?? v;
    const ext = extDeURI(uri, 'mp4');
    const nombreRemoto = `video_${String(i + 1).padStart(3, '0')}.${ext}`;

    if (esURILocal(uri)) {
      lista.push({
        uriLocal: uri,
        nombreRemoto,
        categoria: 'videos',
        descripcion: v.descripcion || `Video ${i + 1}`,
        esTemporal: false,
      });
    } else if (esURLRemota(uri)) {
      const uriLocal = await descargarURLATemp(uri, `_tmp_${nombreRemoto}`);
      if (uriLocal) {
        lista.push({
          uriLocal,
          nombreRemoto,
          categoria: 'videos',
          descripcion: v.descripcion || `Video ${i + 1}`,
          esTemporal: true,
        });
      }
    }
  }
  // ── Documentación adicional (PDF, Word, Excel, imágenes) ─────────────
  const documentos = formulario.documentosAdicionales || [];
  for (let i = 0; i < documentos.length; i++) {
    const doc = documentos[i];
    const uri = doc.uri ?? doc;
    const nombreRemoto = `documento_${String(i + 1).padStart(3, '0')}.${extDeURI(uri, 'pdf')}`;
    const descripcion = doc.descripcion || doc.nombre || `Documento ${i + 1}`;

    if (esURILocal(uri)) {
      lista.push({
        uriLocal:     uri,
        nombreRemoto,
        categoria:    'documentos',
        descripcion,
        esTemporal:   false,
      });
    } else if (esURLRemota(uri)) {
      // Edición: el documento ya está en el servidor, se re-descarga para resubirlo
      const uriLocal = await descargarURLATemp(uri, `_tmp_${nombreRemoto}`);
      if (uriLocal) {
        lista.push({
          uriLocal,
          nombreRemoto,
          categoria:    'documentos',
          descripcion,
          esTemporal:   true,
        });
      }
    }
  }
  return lista;
}

// ==================== JSON FINAL ====================
// Personal en sitio (equipo PowerChina + acompañantes): una entrada por
// firma, con la descripción que sale en el registro fotográfico.
const ROLES_SITIO = [
  { clave: 'tecnico',       rol: 'Profesional técnico', equipo: true },
  { clave: 'social',        rol: 'Gestor social',       equipo: true },
  { clave: 'sencia',        rol: 'Acompañante de Sencia' },
  { clave: 'interventoria', rol: 'Acompañante de Interventoría' },
];

export function firmasPersonalSitio(ps) {
  if (!ps) return [];
  const cuadrilla = String(ps.cuadrilla ?? '').trim();
  return ROLES_SITIO.flatMap(({ clave, rol, equipo }) => {
    const p = ps[clave];
    if (!p?.firma || typeof p.firma !== 'string') return [];
    if (!equipo && !p.activo) return [];
    const quien = equipo ? `${rol} (PowerChina${cuadrilla ? `, ${cuadrilla}` : ''})` : rol;
    const datos = [String(p.nombre ?? '').trim() || 'Sin nombre', p.cedula ? `C.C. ${p.cedula}` : '', String(p.cargo ?? '').trim()]
      .filter(Boolean).join(', ');
    const origen = p.precargada ? `Firma precargada de ${cuadrilla || 'la cuadrilla'}` : 'Firmó en sitio';
    return [{ clave, raw: p.firma, desc: `Firma — ${quien}: ${datos}. ${origen}` }];
  });
}

/** personalSitio para el datos.json: la firma es el nombre del archivo subido. */
export function personalSitioParaJSON(ps, listaMultimedia) {
  if (!ps) return null;
  const archivo = (clave) =>
    listaMultimedia.find(a => a.nombreRemoto.startsWith(`firma_sitio_${clave}.`))?.nombreRemoto ?? null;
  const out = { cuadrillaId: ps.cuadrillaId ?? null, cuadrilla: ps.cuadrilla ?? '' };
  for (const { clave, equipo } of ROLES_SITIO) {
    const p = ps[clave] ?? {};
    out[clave] = {
      ...(equipo ? {} : { activo: !!p.activo }),
      nombre: String(p.nombre ?? '').trim(),
      cedula: String(p.cedula ?? '').trim(),
      cargo:  String(p.cargo ?? '').trim(),
      celular: String(p.celular ?? '').replace(/\D/g, ''),
      correo:  String(p.correo ?? '').trim(),
      firma:  archivo(clave),
      precargada: !!(p.precargada && archivo(clave)),
    };
  }
  return out;
}

// IMPORTANTE: Las firmas se guardan como NOMBRE DE ARCHIVO, no como base64.
// El viewer las resolverá a URLs usando el endpoint /media/:archivo
function construirDatosJSON(id, formulario, listaMultimedia) {
  const extra = formulario.extra || {};

  // Buscar nombres de archivo de firmas en la lista de multimedia
  const firmaConcNombre =
    listaMultimedia.find(a => a.nombreRemoto.startsWith('firma_concesionario'))?.nombreRemoto ?? null;
  const firmaProfNombre =
    listaMultimedia.find(a => a.nombreRemoto.startsWith('firma_profesional'))?.nombreRemoto ?? null;
  const firmaPropNombre =
    listaMultimedia.find(a => a.nombreRemoto.startsWith('firma_propietario_predio'))?.nombreRemoto ?? null;

  const agruparMediaPorCategoria = (cat) =>
    listaMultimedia
      .filter(a => a.categoria === cat)
      .map(a => ({ archivo: a.nombreRemoto, descripcion: a.descripcion, ...(a.tipo && { tipo: a.tipo }) }));

  return {
    id,
    version: '1.1',
    timestamp: new Date().toISOString(),
    revisado_por: formulario.revisado_por ?? null,
    dispositivo: { plataforma: require('react-native').Platform.OS },

    formulario: {
      // Todos los campos del acta excepto las firmas en base64
      ...extra,

      // Firmas: solo nombre de archivo (sin base64, sin data:)
      firmaConcesionario: {
        ...(extra.firmaConcesionario ?? {}),
        firma: firmaConcNombre,  // ej: "firma_concesionario.png" o null
      },
      firmaProfesional: {
        ...(extra.firmaProfesional ?? {}),
        firma: firmaProfNombre,
      },
      firmaPropietarioPredio: {
        ...(extra.firmaPropietarioPredio ?? {}),
        firma: firmaPropNombre,
      },
      personalSitio: personalSitioParaJSON(extra.personalSitio, listaMultimedia),

      fotosCount:        listaMultimedia.filter(a => a.categoria === 'fotos' && !a.tipo).length,
      fotosFachadaCount: listaMultimedia.filter(a => a.categoria === 'fotosFachada').length,
      videosCount:       listaMultimedia.filter(a => a.categoria === 'videos').length,
      documentosCount:   listaMultimedia.filter(a => a.categoria === 'documentos').length,
    },

    multimedia: {
      fotos:        agruparMediaPorCategoria('fotos'),
      fotosFachada: agruparMediaPorCategoria('fotosFachada'),
      firmas:       agruparMediaPorCategoria('firmas'),
      videos:       agruparMediaPorCategoria('videos'),
      documentos:   agruparMediaPorCategoria('documentos'),  // ← agrega esto

    },
  };
}

// ==================== FUNCIÓN PRINCIPAL ====================
// ==================== FUNCIÓN PRINCIPAL ====================
// ==================== FUNCIÓN PRINCIPAL ====================
export async function subirFormularioFTP(formulario, onProgreso = () => {}, token = null) {
  const id = formulario.registro_uuid || generarIDUnico();
  const MAX_INTENTOS = 2;
  let ultimoError = null;

  for (let intento = 1; intento <= MAX_INTENTOS; intento++) {
    try {
      return await _subirFormularioFTPInterno(id, formulario, onProgreso);
    } catch (error) {
      ultimoError = error;
      console.error(`[FTPUpload] Intento ${intento}/${MAX_INTENTOS} falló:`, error.message);

      if (intento < MAX_INTENTOS) {
        onProgreso(5, `Reintentando subida (intento ${intento + 1}/${MAX_INTENTOS})...`);
      }
    }
  }

  // ✅ Ahora lanza el error real en lugar de reportar éxito falso
  console.error('[FTPUpload] Ambos intentos fallaron:', ultimoError?.message);
  throw ultimoError;
}

// Quita el prefijo file:// — el módulo nativo de SFTP recibe la ruta con
// java.io.File / NSURL de archivo local, no con un URI con esquema.
function rutaLocalSinEsquema(uri) {
  return uri.startsWith('file://') ? uri.slice('file://'.length) : uri;
}

async function crearDirectorioSFTP(client, ruta) {
  try {
    await client.sftpMkdir(ruta);
  } catch (_) {
    // El cliente nativo no distingue "ya existe" de otros errores (ver
    // RNSshClientModule.sftpMkdir) — si de verdad falló por otra razón,
    // las subidas de abajo lo van a hacer evidente con un error propio.
  }
}

// El módulo nativo sube el archivo DENTRO del directorio remoto indicado,
// usando como nombre el basename del archivo LOCAL (no permite renombrar
// en la subida — ver RNSshClientModule.sftpUpload: hace
// `path + '/' + new File(filePath).getName()`). Para que el archivo quede
// en el servidor con el nombre canónico (foto_001.jpg, datos.json, etc.)
// primero lo copiamos a un staging local con ese nombre exacto.
const STAGING_DIR = `${FileSystem.cacheDirectory}sftp_staging/`;

async function subirConNombre(client, uriLocal, nombreRemoto, carpetaRemota, onProgreso) {
  await FileSystem.makeDirectoryAsync(STAGING_DIR, { intermediates: true }).catch(() => {});
  const stagingUri = `${STAGING_DIR}${nombreRemoto}`;

  // Archivos de la carpeta de respaldo elegida por el usuario (content://): se
  // copian con el módulo nativo (por flujo, sin cargar el video en memoria).
  if (ActasStorage && uriLocal.startsWith('content://')) {
    await ActasStorage.copiarAArchivo(uriLocal, stagingUri);
  } else {
    await FileSystem.copyAsync({ from: uriLocal, to: stagingUri });
  }
  try {
    if (onProgreso) client.on('UploadProgress', (evt) => onProgreso(evt?.bytesTransfered ?? 0, evt?.totalBytes ?? 0));
    await client.sftpUpload(rutaLocalSinEsquema(stagingUri), carpetaRemota);
  } finally {
    if (onProgreso) client.off('UploadProgress');
    await FileSystem.deleteAsync(stagingUri, { idempotent: true }).catch(() => {});
  }
}

async function subirTextoConNombre(client, contenido, nombreRemoto, carpetaRemota) {
  await FileSystem.makeDirectoryAsync(STAGING_DIR, { intermediates: true }).catch(() => {});
  const stagingUri = `${STAGING_DIR}${nombreRemoto}`;
  await FileSystem.writeAsStringAsync(stagingUri, contenido, { encoding: FileSystem.EncodingType.UTF8 });
  try {
    await client.sftpUpload(rutaLocalSinEsquema(stagingUri), carpetaRemota);
  } finally {
    await FileSystem.deleteAsync(stagingUri, { idempotent: true }).catch(() => {});
  }
}

// ==================== LÓGICA INTERNA (un solo intento) ====================
async function _subirFormularioFTPInterno(id, formulario, onProgreso) {
  const carpeta = `${SFTP_CONFIG.baseDir}/${id}`;
  let client = null;
  let listaMultimedia = [];

  try {
    onProgreso(5, 'Conectando al servidor SFTP...');
    client = await SSHClient.connectWithKey(
      SFTP_CONFIG.host,
      SFTP_CONFIG.port,
      SFTP_CONFIG.user,
      obtenerLlavePrivada(),
      SFTP_CONFIG.passphrase
    );
    await client.connectSFTP();

    await crearDirectorioSFTP(client, SFTP_CONFIG.baseDir);
    await crearDirectorioSFTP(client, carpeta);

    onProgreso(10, 'Preparando archivos multimedia y firmas...');
    listaMultimedia = await construirListaMultimedia(formulario);

    const datosJSON = construirDatosJSON(id, formulario, listaMultimedia);

    // ── datos.json ────────────────────────────────────────────
    onProgreso(15, 'Subiendo datos.json...');
    const jsonStr = JSON.stringify(datosJSON, null, 2);
    await subirTextoConNombre(client, jsonStr, 'datos.json', carpeta);

    // ── Multimedia ──────────────────────────────────────────
    const total = listaMultimedia.length;
    for (let i = 0; i < total; i++) {
      const item    = listaMultimedia[i];
      const basePct = 25 + Math.round((i / total) * 65);

      onProgreso(basePct, `Subiendo ${item.categoria} (${i + 1}/${total}): ${item.nombreRemoto}`);

      await subirConNombre(client, item.uriLocal, item.nombreRemoto, carpeta, (sent, totalBytes) => {
        if (!totalBytes) return;
        const pct = basePct + Math.round((sent / totalBytes) * (65 / total));
        onProgreso(pct, `${item.nombreRemoto}: ${Math.round((sent / totalBytes) * 100)}%`);
      });

      if (item.esTemporal) {
        await FileSystem.deleteAsync(item.uriLocal, { idempotent: true }).catch(() => {});
      }
    }

    // ── .done al final, solo si todo lo anterior no lanzó ────
    await subirTextoConNombre(
      client,
      JSON.stringify({ completado: true, timestamp: new Date().toISOString() }),
      '.done',
      carpeta
    );

    client.disconnectSFTP();
    client.disconnect();

    onProgreso(100, '¡Registro enviado correctamente!');
    return {
      success:  true,
      completo: true,
      id,
      carpeta:  id,
      mensaje:  'Registro enviado correctamente',
    };

  } catch (error) {
    try { client?.disconnectSFTP(); client?.disconnect(); } catch (_) {}

    for (const item of listaMultimedia) {
      if (item.esTemporal) {
        await FileSystem.deleteAsync(item.uriLocal, { idempotent: true }).catch(() => {});
      }
    }

    throw error;
  }
}
