jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file:///doc/' }));

import { armarHtmlVistaPrevia } from '../services/plantillaActa';

const plantilla = {
  html: '<html><head><title>x</title></head><body><img src="img/logo-sencia.png"><img src="https://x/y.png"><script src="js/acta_data.js"></script></body></html>',
  js: 'console.log("acta_data")',
};

test('la vista previa usa los logos guardados en el celular y el formato del acta', () => {
  const html = armarHtmlVistaPrevia(plantilla, { registro: { formato_acta: 2 } });
  expect(html).toContain('src="plantilla_acta/img/logo-sencia.png"');
  expect(html).toContain('src="https://x/y.png"');          // las externas no se tocan
  expect(html).toContain('"formato_acta":2');
  expect(html).not.toContain('src="js/acta_data.js"');       // el JS va embebido
  expect(html.indexOf('URLSearchParams')).toBeLessThan(html.indexOf('acta_data")'));
});

test('un </script> dentro de los datos no rompe la página', () => {
  const html = armarHtmlVistaPrevia(plantilla, { registro: { nombre: '</script><b>x' } });
  expect(html).not.toContain('</script><b>x');
});
