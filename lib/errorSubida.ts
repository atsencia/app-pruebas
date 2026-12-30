// Por qué falló una subida, en palabras. Antes la cola decía "Sin señal" para
// cualquier falla, aunque el teléfono tuviera internet (dic 2026).

export const SIN_SENAL = "Sin señal";

export interface ErrorSubida {
  esRed: boolean;     // no cuenta para el máximo de intentos (ver uploadQueue.js)
  corto: string;      // para la etiqueta de la tarjeta
  texto: string;      // qué pasó y qué hacer
}

const RED = /timeout|timed out|network|conexi|connect|socket|econn|reset|closed|cerr|abort|unreachable|host|dns|offline|internet|521|502|503|504/i;

export function explicarErrorSubida(mensaje: unknown, hayInternet: boolean): ErrorSubida {
  const detalle = String(mensaje ?? "").trim();
  const con = (t: string) => (detalle ? `${t} (${detalle.slice(0, 120)})` : t);

  if (!hayInternet) {
    return { esRed: true, corto: SIN_SENAL, texto: "No hay internet. El acta se sube sola cuando vuelva la señal." };
  }
  if (/auth|private.?key|llave/i.test(detalle)) {
    return { esRed: false, corto: "Acceso rechazado", texto: con("El servidor no aceptó el acceso de la app. Avisa al administrador.") };
  }
  if (/permission denied|permiso/i.test(detalle) && !/socket|connect/i.test(detalle)) {
    return { esRed: false, corto: "Error del servidor", texto: con("El servidor no dejó guardar un archivo del acta. Avisa al administrador.") };
  }
  if (/enospc|no space/i.test(detalle)) {
    return { esRed: false, corto: "Sin espacio", texto: con("No hay espacio para preparar el acta. Libera espacio en el celular e intenta otra vez.") };
  }
  if (RED.test(detalle)) {
    return { esRed: true, corto: "El servidor no respondió", texto: con("Hay internet, pero el servidor no respondió. Se reintenta solo.") };
  }
  return { esRed: false, corto: "No se pudo subir", texto: con("No se pudo subir el acta.") };
}
