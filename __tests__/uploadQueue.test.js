// Cola de subida: reintentos, fallas de red y reemplazo de envíos.
const mockMemoria = new Map();
jest.mock('../services/almacenArchivo', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k) => mockMemoria.get(k) ?? null),
    setItem: jest.fn(async (k, v) => { mockMemoria.set(k, v); }),
    removeItem: jest.fn(async (k) => { mockMemoria.delete(k); }),
  },
}));
jest.mock('../services/respaldoLocal', () => ({ borrarRespaldo: jest.fn(async () => {}) }));
jest.mock('../services/FtpuploadServices', () => ({ generarIDUnico: () => 'ID_GENERADO' }));

import {
  ESTADO, ESPERA_ERROR_MS, leerCola, encolar, incrementarReintentos, reintentarItem, actualizarEstado,
} from '../services/uploadQueue';
import { borrarRespaldo } from '../services/respaldoLocal';

beforeEach(() => { mockMemoria.clear(); jest.clearAllMocks(); });

test('encolar fija el registro_uuid una sola vez', async () => {
  const item = await encolar({ nombre: 'x' });
  expect(item.formulario.registro_uuid).toBe('ID_GENERADO');
  expect(item.estado).toBe(ESTADO.PENDIENTE);
  expect(await leerCola()).toHaveLength(1);
});

test('las fallas de red no cuentan para el máximo y esperan cada vez más', async () => {
  const { id } = await encolar({ registro_uuid: 'A' });
  const esperas = [];
  for (let i = 0; i < 7; i++) {
    const antes = Date.now();
    const it = await incrementarReintentos(id, 'Network request failed', { esRed: true });
    esperas.push(it.proximoIntento - antes);
    expect(it.estado).toBe(ESTADO.PENDIENTE);
    expect(it.reintentos).toBe(0);
  }
  // 30 s, 1, 2, 5 y luego 10 min fijos.
  expect(esperas.map((e) => Math.round(e / 1000))).toEqual([30, 60, 120, 300, 600, 600, 600]);
});

test('otras fallas: a los 3 intentos queda en ERROR y se reintenta en 30 min', async () => {
  const { id } = await encolar({ registro_uuid: 'B' });
  await incrementarReintentos(id, 'boom');
  await incrementarReintentos(id, 'boom');
  const antes = Date.now();
  const it = await incrementarReintentos(id, 'boom');
  expect(it.estado).toBe(ESTADO.ERROR);
  expect(it.proximoIntento - antes).toBeGreaterThanOrEqual(ESPERA_ERROR_MS - 50);
});

test('reintentarItem deja el ítem limpio', async () => {
  const { id } = await encolar({ registro_uuid: 'C' });
  await incrementarReintentos(id, 'x', { esRed: true });
  await reintentarItem(id);
  const [it] = await leerCola();
  expect(it).toMatchObject({ estado: ESTADO.PENDIENTE, reintentos: 0, fallasRed: 0, proximoIntento: null, ultimoError: null });
});

test('reenviar un acta reemplaza el envío anterior y borra su respaldo si no se completó', async () => {
  const primero = await encolar({ registro_uuid: 'D', respaldoLocal: 'r1' });
  await new Promise((r) => setTimeout(r, 2));
  const segundo = await encolar({ registro_uuid: 'D', respaldoLocal: 'r2' });
  const cola = await leerCola();
  expect(cola.map((i) => i.id)).toEqual([segundo.id]);
  expect(borrarRespaldo).toHaveBeenCalledWith(expect.objectContaining({ respaldoLocal: 'r1' }));
  expect(primero.id).not.toBe(segundo.id);
});

test('un envío completado no se borra del respaldo al reemplazarlo', async () => {
  const primero = await encolar({ registro_uuid: 'E' });
  await actualizarEstado(primero.id, ESTADO.COMPLETADO);
  await new Promise((r) => setTimeout(r, 2));
  await encolar({ registro_uuid: 'E' });
  expect(borrarRespaldo).not.toHaveBeenCalled();
});

test('un envío en curso no se reemplaza', async () => {
  const primero = await encolar({ registro_uuid: 'F' });
  await actualizarEstado(primero.id, ESTADO.SUBIENDO ?? 'subiendo');
  await new Promise((r) => setTimeout(r, 2));
  await encolar({ registro_uuid: 'F' });
  expect(await leerCola()).toHaveLength(2);
});
