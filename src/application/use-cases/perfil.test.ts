/** @jest-environment node */
import { codigoDe, crearEntorno } from './entorno-prueba';
import { crearCasosPerfil } from './perfil';

test('guarda el nombre limpio y rechaza uno vacío o muy largo', () => {
  const entorno = crearEntorno('2026-12-08');
  const perfil = crearCasosPerfil(entorno.dependencias);
  expect(perfil.obtenerNombre()).toBeNull();
  perfil.guardarNombre('  Fabián   Velásquez ');
  expect(perfil.obtenerNombre()).toBe('Fabián Velásquez');
  expect(codigoDe(() => perfil.guardarNombre('   '))).toBe('NOMBRE_INVALIDO');
  expect(codigoDe(() => perfil.guardarNombre('x'.repeat(41)))).toBe('NOMBRE_INVALIDO');
  expect(perfil.obtenerNombre()).toBe('Fabián Velásquez');
  entorno.cerrar();
});
