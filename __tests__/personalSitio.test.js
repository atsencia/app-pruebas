// Personal en sitio: firmas para el registro fotográfico y datos para el datos.json.
jest.mock('@dylankenneally/react-native-ssh-sftp', () => ({}));
jest.mock('@/modules/actas-storage', () => ({}));
jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file:///doc/', cacheDirectory: 'file:///cache/' }));

import { firmasPersonalSitio, personalSitioParaJSON } from '../services/FtpuploadServices';

const PS = {
  cuadrillaId: 3,
  cuadrilla: 'Cuadrilla 3',
  tecnico: { nombre: ' Ana ', cedula: '123', cargo: 'Residente Civil', celular: '300 123-4567', correo: ' ana@pc.co ', firma: 'data:image/png;base64,AAA', precargada: true },
  social:  { nombre: 'Luis', cedula: '', cargo: 'Profesional Social', firma: 'data:image/png;base64,BBB' },
  sencia:  { activo: false, nombre: 'No vino', firma: 'data:image/png;base64,CCC' },
  interventoria: { activo: true, nombre: 'Inter', firma: 'data:image/png;base64,DDD' },
};

test('firmasPersonalSitio: equipo siempre, acompañantes solo si vinieron', () => {
  const f = firmasPersonalSitio(PS);
  expect(f.map((x) => x.clave)).toEqual(['tecnico', 'social', 'interventoria']);
  expect(f[0].desc).toBe('Firma — Profesional técnico (PowerChina, Cuadrilla 3): Ana, C.C. 123, Residente Civil. Firma precargada de Cuadrilla 3');
  expect(f[1].desc).toMatch(/Firmó en sitio$/);
  expect(firmasPersonalSitio(null)).toEqual([]);
});

test('personalSitioParaJSON: limpia celular/correo y guarda el nombre del archivo de firma', () => {
  const lista = [{ nombreRemoto: 'firma_sitio_tecnico.png' }];
  const out = personalSitioParaJSON(PS, lista);
  expect(out.cuadrillaId).toBe(3);
  expect(out.tecnico).toEqual({
    nombre: 'Ana', cedula: '123', cargo: 'Residente Civil',
    celular: '3001234567', correo: 'ana@pc.co', firma: 'firma_sitio_tecnico.png', precargada: true,
  });
  // Sin archivo subido no queda como precargada.
  expect(out.social).toMatchObject({ firma: null, precargada: false });
  expect(out.sencia.activo).toBe(false);
  expect(out.interventoria.activo).toBe(true);
});
