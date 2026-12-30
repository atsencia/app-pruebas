import { armarDireccion, errorDireccion, leerPartes, limpiarNumero, OTRA, VIAS } from '../lib/direccion';

const p = (tipo: string, via = '', cruce = '', placa = '', otra = '') => ({ tipo, via, cruce, placa, otra });

test('arma el texto del acta y lo vuelve a leer igual, también a medias', () => {
  expect(armarDireccion(p('Calle', '61C', '24', '10'))).toBe('Calle 61C # 24-10');
  for (const tipo of ['', ...VIAS]) {
    for (const n of [['27A BIS', '61C', '68 SUR'], ['61', '', ''], ['', '24', ''], ['', '', '10']]) {
      const partes = p(tipo, ...(n as [string, string, string]));
      expect(leerPartes(armarDireccion(partes))).toEqual(partes);
    }
  }
  expect(armarDireccion(p('Calle'))).toBe('');
  expect(leerPartes(undefined)).toEqual(p(''));
});

test('lo escrito a mano (borradores viejos) queda en "Otra" sin perder nada', () => {
  for (const t of ['KR 28 61C 40 AP 201', 'Movistar Arena, Diagonal 61C # 26-36', 'Calle 57A', 'Calle 61C # 24-10, barrio Campín']) {
    expect(leerPartes(t)).toEqual(p(OTRA, '', '', '', t));
    expect(armarDireccion(leerPartes(t))).toBe(t);
    expect(errorDireccion(t)).toBeUndefined();
  }
});

test('números: mayúsculas, sin signos y empiezan por dígito', () => {
  expect(limpiarNumero('61c-')).toBe('61C');
  expect(limpiarNumero('# 27a  bis')).toBe('27A BIS');
  expect(limpiarNumero('abc')).toBe('');
});

test('no deja enviar una dirección a medias', () => {
  expect(errorDireccion('')).toMatch(/requerida/);
  expect(errorDireccion('61C # 24-10')).toMatch(/tipo de vía/);
  expect(errorDireccion('Calle 61C # 24-')).toMatch(/Completa/);
  expect(errorDireccion('Calle 61CX # 24-10')).toMatch(/61CX/);
  for (const n of ['61', '61C', '61 C', '61C BIS', '27A BIS B', '45 SUR', '61CBIS']) expect(errorDireccion(`Calle ${n} # 24-10`)).toBeUndefined();
});
