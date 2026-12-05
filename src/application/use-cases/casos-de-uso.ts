import { crearCasosAvisos } from './avisos';
import { crearConsultas } from './consultas';
import { crearCasosCuentas } from './cuentas';
import type { Dependencias } from './dependencias';
import { crearCasosDeudas } from './deudas';
import { crearCasosMovimientos } from './movimientos';
import { crearCasosPagosProgramados } from './pagos-programados';
import { crearCasosQuincena } from './quincena';
import { crearCasosRespaldo } from './respaldo';

export const crearCasosDeUso = (dependencias: Dependencias) => ({
  avisos: crearCasosAvisos(dependencias),
  consultas: crearConsultas(dependencias),
  cuentas: crearCasosCuentas(dependencias),
  deudas: crearCasosDeudas(dependencias),
  movimientos: crearCasosMovimientos(dependencias),
  pagosProgramados: crearCasosPagosProgramados(dependencias),
  quincena: crearCasosQuincena(dependencias),
  respaldo: crearCasosRespaldo(dependencias),
});

export type CasosDeUso = ReturnType<typeof crearCasosDeUso>;
