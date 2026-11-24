import { crearFecha } from '@/domain/value-objects/fecha';

import { formatearFechaCorta } from './formato';

test.each([
  ['2026-11-15', '15 nov'],
  ['2026-01-01', '1 ene'],
  ['2026-12-31', '31 dic'],
  ['2028-02-29', '29 feb'],
])('%s se muestra como %s', (fecha, esperado) => {
  expect(formatearFechaCorta(crearFecha(fecha))).toBe(esperado);
});
