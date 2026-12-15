export interface FTPFormulario {
  nombre: string;
  apellido: string;
  direccion: string;
  georef?: { latitud?: number | null; longitud?: number | null };
  fotos?: Array<{ uri: string; nombre?: string; descripcion?: string }>;
  fotosFachada?: Array<{ uri: string; nombre?: string; descripcion?: string }>;
  videos?: Array<{ uri: string; nombre?: string; descripcion?: string }>;
  registro_uuid: string | undefined;
  revisado_por: string | null;
  // campos arbitrarios que se mezclarán en datos.json
  extra?: Record<string, any>;
}

export function generarIDUnico(): string;

export interface FTPResultado {
  success: boolean;
  id: string;
  mensaje: string;
}

export function subirFormularioFTP(
  formulario: FTPFormulario,
  onProgreso?: (porcentaje: number, mensaje: string) => void,
): Promise<FTPResultado>;

export interface ValidarSubidaResultado {
  ok: boolean;
  completo: boolean;
  done?: boolean;
  total?: number;
  subidos?: number;
  faltantes?: string[];
  archivos?: Array<{ archivo: string; existe: boolean; bytes: number }>;
  error?: string;
}

export function validarSubidaBackend(
  carpeta: string,
  token?: string | null,
): Promise<ValidarSubidaResultado>;

/** Firmas del personal en sitio, con la descripción que sale en el registro fotográfico. */
export function firmasPersonalSitio(
  personalSitio: any,
): Array<{ clave: string; raw: string; desc: string }>;
