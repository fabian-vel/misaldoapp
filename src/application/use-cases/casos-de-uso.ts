import { crearConsultas } from './consultas';
import { crearCasosCuentas } from './cuentas';
import type { Dependencias } from './dependencias';
import { crearCasosMovimientos } from './movimientos';
import { crearCasosQuincena } from './quincena';
import { crearCasosRespaldo } from './respaldo';

export const crearCasosDeUso = (dependencias: Dependencias) => ({
  consultas: crearConsultas(dependencias),
  cuentas: crearCasosCuentas(dependencias),
  movimientos: crearCasosMovimientos(dependencias),
  quincena: crearCasosQuincena(dependencias),
  respaldo: crearCasosRespaldo(dependencias),
});

export type CasosDeUso = ReturnType<typeof crearCasosDeUso>;
