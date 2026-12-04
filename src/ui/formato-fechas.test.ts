import { crearFecha } from '@/domain/value-objects/fecha';

import { formatearFechaLarga, formatearFechaRelativa } from './formato';

test.each([
  ['2026-11-22', 'Domingo, 22 nov'],
  ['2026-11-23', 'Lunes, 23 nov'],
  ['2028-02-29', 'Martes, 29 feb'],
  ['2027-01-01', 'Viernes, 1 ene'],
])('%s es %s', (fecha, esperado) => {
  expect(formatearFechaLarga(crearFecha(fecha))).toBe(esperado);
});

test.each([
  ['2026-11-22', 'Hoy'],
  ['2026-11-21', 'Ayer'],
  ['2026-11-23', 'Mañana'],
  ['2026-11-30', '30 nov'],
  ['2026-11-20', '20 nov'],
])('con hoy 22 nov, %s se muestra como %s', (fecha, esperado) => {
  expect(formatearFechaRelativa(crearFecha(fecha), crearFecha('2026-11-22'))).toBe(esperado);
});
