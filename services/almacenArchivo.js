// ============================================================
// services/almacenArchivo.js
// Almacén clave → texto en ARCHIVOS (documentDirectory/datos/), con la misma
// forma que AsyncStorage (getItem / setItem / removeItem).
//
// Por qué: en Android AsyncStorage es una base SQLite con tope de ~6 MB en
// total y lee mal un valor de más de ~2 MB. La cola y los borradores van cada
// uno en UNA clave, con las firmas en base64 adentro: con 20-30 actas con
// firmas se llega al tope y la cola deja de guardarse. En archivos no hay
// tope (salvo el espacio del teléfono) y Android no los borra.
//
// - Escritura atómica: se escribe un .tmp y se renombra, así un cierre a
//   mitad de escritura no deja el archivo corrupto.
// - Las escrituras de una misma clave se encadenan (no se pisan).
// - Migración: si el archivo no existe pero la clave está en AsyncStorage
//   (versiones anteriores), se copia al archivo y se borra de AsyncStorage.
// ============================================================
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';

const DIR = `${FileSystem.documentDirectory}datos/`;
const nombre = (clave) => clave.replace(/[^A-Za-z0-9_-]/g, '_');
const ruta = (clave) => `${DIR}${nombre(clave)}.json`;

let _dirListo = null;
function asegurarDir() {
  if (!_dirListo) {
    _dirListo = FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});
  }
  return _dirListo;
}

const _cadenas = new Map(); // clave → última promesa de escritura
function enCadena(clave, fn) {
  const previa = _cadenas.get(clave) ?? Promise.resolve();
  const siguiente = previa.catch(() => {}).then(fn);
  _cadenas.set(clave, siguiente);
  return siguiente;
}

async function escribir(clave, valor) {
  await asegurarDir();
  const destino = ruta(clave);
  const tmp = `${destino}.tmp`;
  await FileSystem.writeAsStringAsync(tmp, valor);
  await FileSystem.deleteAsync(destino, { idempotent: true });
  await FileSystem.moveAsync({ from: tmp, to: destino });
}

export async function getItem(clave) {
  // Espera escrituras en curso de la clave para no leer un estado viejo.
  await (_cadenas.get(clave) ?? Promise.resolve()).catch(() => {});
  await asegurarDir();
  const destino = ruta(clave);
  const info = await FileSystem.getInfoAsync(destino);
  if (info.exists) return FileSystem.readAsStringAsync(destino);

  // Quedó un .tmp completo (se cerró la app justo entre escribir y renombrar).
  const tmp = await FileSystem.getInfoAsync(`${destino}.tmp`);
  if (tmp.exists) {
    const valor = await FileSystem.readAsStringAsync(`${destino}.tmp`);
    try { JSON.parse(valor); await enCadena(clave, () => escribir(clave, valor)); return valor; } catch {}
  }

  // Migración desde AsyncStorage.
  const viejo = await AsyncStorage.getItem(clave).catch(() => null);
  if (viejo != null) {
    await enCadena(clave, () => escribir(clave, viejo));
    await AsyncStorage.removeItem(clave).catch(() => {});
  }
  return viejo;
}

export function setItem(clave, valor) {
  return enCadena(clave, () => escribir(clave, valor));
}

export function removeItem(clave) {
  return enCadena(clave, async () => {
    await FileSystem.deleteAsync(ruta(clave), { idempotent: true });
    await AsyncStorage.removeItem(clave).catch(() => {});
  });
}

const almacenArchivo = { getItem, setItem, removeItem };
export default almacenArchivo;
