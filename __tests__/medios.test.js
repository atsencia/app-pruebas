jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file:///doc/', cacheDirectory: 'file:///cache/' }));

import { esTemporalApp, DIR_MEDIOS } from '../services/medios';

test('solo los archivos de la app se pueden borrar', () => {
  expect(DIR_MEDIOS).toBe('file:///doc/medios/');
  expect(esTemporalApp('file:///cache/ImagePicker/a.jpg')).toBe(true);
  expect(esTemporalApp('file:///doc/medios/b.mp4')).toBe(true);
  // La galería del teléfono o un borrador no se tocan.
  expect(esTemporalApp('content://media/external/images/1')).toBe(false);
  expect(esTemporalApp('file:///doc/borradores/x/a.jpg')).toBe(false);
  expect(esTemporalApp(null)).toBe(false);
});
