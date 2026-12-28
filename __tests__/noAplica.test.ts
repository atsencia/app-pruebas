import { errorNoAplica, normalizarNoAplica } from '../lib/noAplica';

test('sin marcar nada no se manda y no pide motivo', () => {
  expect(normalizarNoAplica({ motivo: 'algo' })).toBeNull();
  expect(errorNoAplica({ cedula: false })).toBeUndefined();
});

test('marcado: pide el motivo y manda los tres campos', () => {
  expect(errorNoAplica({ correo: true })).toBeTruthy();
  expect(normalizarNoAplica({ correo: true, motivo: ' no lo dio ' }))
    .toEqual({ cedula: false, celular: false, correo: true, motivo: 'no lo dio' });
});
