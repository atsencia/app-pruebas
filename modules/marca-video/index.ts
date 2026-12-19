import { requireNativeModule } from 'expo-modules-core';

export interface DimensionesVideo {
  ancho: number;        // como se ve (ya rotado)
  alto: number;
  rotacion: number;
  duracionMs: number;
}

interface MarcaVideoNativo {
  dimensiones(video: string): Promise<DimensionesVideo>;
  /** Quema el PNG `marca` (mismo tamaño que el video) y devuelve la uri de `salida`. */
  quemar(video: string, marca: string, salida: string): Promise<string>;
  /** JPEG chico del primer cuadro, guardado en `salida`; devuelve su uri. */
  miniatura(video: string, salida: string): Promise<string>;
}

// null si el módulo nativo no está (build anterior, web, iOS): el video se
// sube sin marca en vez de romperse.
let modulo: MarcaVideoNativo | null = null;
try {
  modulo = requireNativeModule<MarcaVideoNativo>('MarcaVideo');
} catch {
  modulo = null;
}

export default modulo;
