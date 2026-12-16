// ============================================================
// services/medios.js
// Dónde viven las fotos y videos del acta mientras no se han subido.
//
// Antes nacían en la CACHÉ de la app, que Android vacía solo cuando le falta
// espacio: un acta a medio llenar o un borrador podía quedarse sin fotos.
// Ahora:
//  - Lo que se captura (foto con marca de agua, video comprimido) se mueve a
//    documentDirectory/medios/ (Android no lo borra).
//  - Cada borrador guarda su propia copia en documentDirectory/borradores/<id>/,
//    así borrar una foto del formulario o enviar el acta no le quita nada.
//  - Al encolar, respaldoLocal.js hace la copia de la cola, que solo se borra
//    cuando el servidor confirma la carga.
//  - Lo que nadie referencia (formulario, borradores ni cola) se limpia a los
//    3 días.
// ============================================================
import * as FileSystem from 'expo-file-system/legacy';
import almacen from './almacenArchivo';

export const DIR_MEDIOS = `${FileSystem.documentDirectory}medios/`;
const DIR_BORRADORES = `${FileSystem.documentDirectory}borradores/`;
const TRES_DIAS_MS = 3 * 24 * 60 * 60 * 1000;

const CATEGORIAS = ['fotos', 'fotosFachada', 'videos', 'documentosAdicionales'];

const nombreDe = (uri) => uri.split('?')[0].split('/').pop() || `archivo_${Date.now()}`;

/** ¿Es un archivo propio de la app que se puede borrar al dejar de usarse? */
export function esTemporalApp(uri) {
  if (typeof uri !== 'string') return false;
  return (!!FileSystem.cacheDirectory && uri.startsWith(FileSystem.cacheDirectory)) || uri.startsWith(DIR_MEDIOS);
}

/**
 * Pasa un archivo recién capturado (caché o content://) a medios/. Devuelve la
 * URI nueva; si algo falla devuelve la original (no se bloquea la captura).
 */
export async function moverAMedios(uri) {
  if (typeof uri !== 'string' || uri.startsWith(DIR_MEDIOS)) return uri;
  const enCache = !!FileSystem.cacheDirectory && uri.startsWith(FileSystem.cacheDirectory);
  const esContenido = uri.startsWith('content://');
  if (!enCache && !esContenido) return uri;
  try {
    await FileSystem.makeDirectoryAsync(DIR_MEDIOS, { intermediates: true }).catch(() => {});
    const destino = `${DIR_MEDIOS}${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${nombreDe(uri)}`;
    if (enCache) await FileSystem.moveAsync({ from: uri, to: destino });
    else await FileSystem.copyAsync({ from: uri, to: destino });
    const info = await FileSystem.getInfoAsync(destino);
    if (!info.exists || !info.size) throw new Error('copia vacía');
    return destino;
  } catch (e) {
    console.warn('[Medios] no se pudo mover a medios:', e?.message);
    return uri;
  }
}

/**
 * Copia los archivos locales de un borrador a su carpeta propia y devuelve
 * formData con las URIs nuevas. Lo que ya está en esa carpeta no se recopia.
 */
export async function respaldarBorrador(id, formData) {
  const dir = `${DIR_BORRADORES}${id}/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const nuevo = { ...formData };
  const usados = new Set();

  for (const key of CATEGORIAS) {
    const items = formData?.[key];
    if (!Array.isArray(items)) continue;
    nuevo[key] = [];
    for (const item of items) {
      const uri = typeof item === 'string' ? item : item?.uri;
      const local = typeof uri === 'string' && (uri.startsWith('file://') || uri.startsWith('content://'));
      if (!local || uri.startsWith(dir)) {
        if (local) usados.add(uri);
        nuevo[key].push(item);
        continue;
      }
      try {
        const destino = `${dir}${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${nombreDe(uri)}`;
        await FileSystem.copyAsync({ from: uri, to: destino });
        usados.add(destino);
        nuevo[key].push(typeof item === 'string' ? destino : { ...item, uri: destino });
      } catch (e) {
        console.warn('[Medios] no se pudo copiar al borrador:', e?.message);
        nuevo[key].push(item);
      }
    }
  }

  // Archivos que el borrador ya no usa (se quitó la foto y se volvió a guardar).
  try {
    for (const n of await FileSystem.readDirectoryAsync(dir)) {
      if (!usados.has(`${dir}${n}`)) await FileSystem.deleteAsync(`${dir}${n}`, { idempotent: true });
    }
  } catch {}
  return nuevo;
}

export async function borrarRespaldoBorrador(id) {
  if (!id) return;
  await FileSystem.deleteAsync(`${DIR_BORRADORES}${id}/`, { idempotent: true }).catch(() => {});
}

/**
 * Borra de medios/ lo que no referencia el formulario en curso, ningún
 * borrador ni la cola, y tiene más de 3 días. Borra también las carpetas de
 * borradores que ya no existen.
 */
export async function limpiarMediosHuerfanos() {
  try {
    const textos = await Promise.all(
      ['form-draft', 'borradores-actas', 'ftp_upload_queue'].map((k) => almacen.getItem(k).catch(() => null))
    );
    const todo = textos.filter(Boolean).join('\n');

    const medios = await FileSystem.getInfoAsync(DIR_MEDIOS);
    if (medios.exists) {
      for (const n of await FileSystem.readDirectoryAsync(DIR_MEDIOS)) {
        if (todo.includes(n)) continue;
        const creado = Number(n.split('_')[0]);
        if (Number.isFinite(creado) && Date.now() - creado < TRES_DIAS_MS) continue;
        await FileSystem.deleteAsync(`${DIR_MEDIOS}${n}`, { idempotent: true });
      }
    }

    const borr = await FileSystem.getInfoAsync(DIR_BORRADORES);
    if (borr.exists && textos[1] != null) {
      for (const id of await FileSystem.readDirectoryAsync(DIR_BORRADORES)) {
        if (!todo.includes(`${DIR_BORRADORES}${id}/`)) {
          await FileSystem.deleteAsync(`${DIR_BORRADORES}${id}/`, { idempotent: true });
        }
      }
    }
  } catch (e) {
    console.warn('[Medios] limpiarMediosHuerfanos:', e?.message);
  }
}
