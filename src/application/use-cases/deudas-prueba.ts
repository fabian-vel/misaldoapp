import { crearCasosDeudas } from './deudas';
import { crearEntorno } from './entorno-prueba';
import { crearCasosMovimientos } from './movimientos';

/** Entorno de prueba con los casos de deudas y movimientos listos; solo para pruebas. */
export function crearDeudasEnEntorno(fecha: string) {
  const entorno = crearEntorno(fecha);
  return {
    entorno,
    deudas: crearCasosDeudas(entorno.dependencias),
    movimientos: crearCasosMovimientos(entorno.dependencias),
  };
}
