/** @jest-environment node */
import { crearEntorno } from './entorno-prueba';
import { crearCasosQuincena } from './quincena';

test('devuelve los montos y las próximas quincenas pendientes', () => {
  const entorno = crearEntorno('2026-11-14');
  const quincena = crearCasosQuincena(entorno.dependencias);

  expect(quincena.obtenerConfiguracionSueldo()).toEqual({
    montoQuincena: null,
    montoFinDeMes: null,
    medioPago: null,
    nombreBolsa: 'Quincena',
    proximos: [],
  });

  quincena.configurarSueldo({
    medioPago: 'DEBITO',
    montoQuincena: 3000000,
    montoFinDeMes: 3200000,
  });

  const configuracion = quincena.obtenerConfiguracionSueldo();
  expect(configuracion.montoQuincena).toBe(3000000);
  expect(configuracion.montoFinDeMes).toBe(3200000);
  expect(configuracion.medioPago).toBe('DEBITO');
  expect(configuracion.proximos.map((p) => [p.fecha, p.monto])).toEqual([
    ['2026-11-15', 3000000],
    ['2026-11-30', 3200000],
    ['2026-12-15', 3000000],
    ['2026-12-31', 3200000],
  ]);
  entorno.cerrar();
});
