import { explicarErrorSubida, SIN_SENAL } from '../lib/errorSubida';

test('"Sin señal" solo si de verdad no hay internet', () => {
  for (const m of ['Permission denied', 'connection reset', 'boom', undefined]) {
    expect(explicarErrorSubida(m, false)).toMatchObject({ corto: SIN_SENAL, esRed: true });
    expect(explicarErrorSubida(m, true).corto).not.toBe(SIN_SENAL);
  }
});

test('dice la causa y deja el detalle para soporte', () => {
  const e = explicarErrorSubida('3: Permission denied', true);
  expect(e).toMatchObject({ esRed: false, corto: 'Error del servidor' });
  expect(e.texto).toContain('3: Permission denied');
  expect(explicarErrorSubida('Auth fail', true)).toMatchObject({ esRed: false, corto: 'Acceso rechazado' });
  expect(explicarErrorSubida('java.io.IOException: ENOSPC (No space left on device)', true).corto).toBe('Sin espacio');
  expect(explicarErrorSubida('boom', true)).toMatchObject({ esRed: false, corto: 'No se pudo subir' });
});

test('las fallas de red siguen sin contar para el máximo de intentos', () => {
  for (const m of ['timeout: socket is not established', 'Network request failed', 'Software caused connection abort',
    'java.net.UnknownHostException: x', 'socket failed: EACCES (Permission denied)', 'Failed to connect', 'HTTP 503']) {
    expect(explicarErrorSubida(m, true)).toMatchObject({ esRed: true, corto: 'El servidor no respondió' });
  }
});
