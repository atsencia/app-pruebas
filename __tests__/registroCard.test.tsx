jest.mock('@expo/vector-icons', () => ({ Feather: () => null }));

import { esDevuelta, tipoDe, ESTADO_REVISION } from '../components/RegistroCard';

test('solo las devueltas al gestor se marcan (y se pueden editar)', () => {
  expect(esDevuelta({ estado_revision: 'devuelta_gestor' } as any)).toBe(true);
  for (const e of ['recibida', 'en_interventoria', 'devuelta_interventoria', 'confirmada_interventoria', 'cerrada']) {
    expect(esDevuelta({ estado_revision: e } as any)).toBe(false);
  }
});

test('todos los estados del backend tienen etiqueta', () => {
  for (const e of ['recibida', 'devuelta_gestor', 'en_interventoria', 'devuelta_interventoria', 'confirmada_interventoria', 'cerrada']) {
    expect(ESTADO_REVISION[e]?.label).toBeTruthy();
  }
});

test('tipoDe nunca falla con un tipo desconocido', () => {
  expect(tipoDe('acta_madre')).toBeTruthy();
  expect(tipoDe('inventado')).toBeTruthy();
});
