/** @jest-environment node */
import { crearEntorno } from './entorno-prueba';
import { crearCasosSeguridad } from './seguridad';

test('el bloqueo arranca apagado y se puede prender y apagar', () => {
  const entorno = crearEntorno('2026-12-04');
  const seguridad = crearCasosSeguridad(entorno.dependencias);
  expect(seguridad.obtenerBloqueo()).toBe(false);
  seguridad.configurarBloqueo(true);
  expect(seguridad.obtenerBloqueo()).toBe(true);
  seguridad.configurarBloqueo(false);
  expect(seguridad.obtenerBloqueo()).toBe(false);
  entorno.cerrar();
});
