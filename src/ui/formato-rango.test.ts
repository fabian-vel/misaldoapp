import { crearFecha } from '@/domain/value-objects/fecha';

import { formatearRango } from './formato';

test.each([
  ['2026-11-15', '2026-11-29', '15 – 29 nov'],
  ['2026-11-30', '2026-12-14', '30 nov – 14 dic'],
  ['2026-12-31', '2027-01-14', '31 dic – 14 ene'],
])('de %s a %s se muestra %s', (inicio, fin, esperado) => {
  expect(formatearRango(crearFecha(inicio), crearFecha(fin))).toBe(esperado);
});
