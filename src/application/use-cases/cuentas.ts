import type { Cuenta, TipoCuenta } from '../../domain/entities/cuenta';
import { ErrorDominio } from '../../domain/errors/error-dominio';
import { saldoCuenta, saldoInicialPara } from '../../domain/services/saldos';
import type { Repositorios } from '../../domain/ports/repositorios';
import { crearDinero, type Dinero } from '../../domain/value-objects/dinero';
import type { Fecha } from '../../domain/value-objects/fecha';
import { cuentaActiva, type Dependencias } from './dependencias';

export type EntradaCuenta = {
  readonly nombre: string;
  readonly tipo: Exclude<TipoCuenta, 'QUINCENA'>;
  readonly saldoInicial?: number;
  /** Plata de la quincena (suma al disponible); no se puede cambiar después. */
  readonly enQuincena?: boolean;
};

function nombreValido(nombre: string): string {
  const limpio = nombre.trim();
  if (!limpio) throw new ErrorDominio('CUENTA_INVALIDA', 'La cuenta necesita un nombre');
  return limpio;
}

/** Saldo inicial para que la cuenta quede hoy con `saldoHoy`; la bolsa sale de las quincenas. */
export function saldoInicialHoy(
  r: Repositorios,
  cuenta: Cuenta,
  saldoHoy: number,
  hoy: Fecha,
): Dinero {
  if (cuenta.tipo === 'QUINCENA') {
    throw new ErrorDominio('CUENTA_INVALIDA', 'El saldo de la bolsa sale de tus quincenas');
  }
  const saldo = crearDinero(saldoHoy);
  if (saldo < 0) throw new ErrorDominio('MONTO_INVALIDO', 'El saldo no puede ser negativo');
  return saldoInicialPara(
    cuenta.id,
    saldo,
    r.movimientos.listar().filter((m) => m.fecha <= hoy),
  );
}

export function crearCasosCuentas({ unidad, reloj, generarId }: Dependencias) {
  return {
    crearCuenta: (entrada: EntradaCuenta): Cuenta =>
      unidad.ejecutar((r) => {
        if ((entrada.tipo as TipoCuenta) === 'QUINCENA') {
          throw new ErrorDominio('CUENTA_INVALIDA', 'Solo puede existir una bolsa Quincena');
        }
        const ahora = reloj.ahora();
        const cuenta: Cuenta = {
          id: generarId(),
          nombre: nombreValido(entrada.nombre),
          tipo: entrada.tipo,
          saldoInicial: crearDinero(entrada.saldoInicial ?? 0),
          moneda: 'COP',
          archivada: false,
          enQuincena: entrada.enQuincena ?? false,
          creadoEn: ahora,
          actualizadoEn: ahora,
        };
        r.cuentas.guardar(cuenta);
        return cuenta;
      }),

    /** `saldoHoy` deja la cuenta con ese saldo hoy, sin crear movimientos. */
    editarCuenta: (
      id: string,
      cambios: { nombre?: string; saldoInicial?: number; saldoHoy?: number },
    ): Cuenta =>
      unidad.ejecutar((r) => {
        const actual = cuentaActiva(r, id);
        let saldoInicial =
          cambios.saldoInicial === undefined
            ? actual.saldoInicial
            : crearDinero(cambios.saldoInicial);
        if (cambios.saldoHoy !== undefined) {
          saldoInicial = saldoInicialHoy(r, actual, cambios.saldoHoy, reloj.hoy());
        }
        const cuenta: Cuenta = {
          ...actual,
          nombre: cambios.nombre === undefined ? actual.nombre : nombreValido(cambios.nombre),
          saldoInicial,
          actualizadoEn: reloj.ahora(),
        };
        r.cuentas.guardar(cuenta);
        return cuenta;
      }),

    archivarCuenta: (id: string): void =>
      unidad.ejecutar((r) => {
        const cuenta = cuentaActiva(r, id);
        if (cuenta.tipo === 'QUINCENA') {
          throw new ErrorDominio('CUENTA_INVALIDA', 'La bolsa Quincena no se puede archivar');
        }
        if (saldoCuenta(cuenta, r.movimientos.listar()) !== 0) {
          throw new ErrorDominio('CUENTA_CON_SALDO', 'Deja la cuenta en cero antes de archivarla');
        }
        r.cuentas.guardar({ ...cuenta, archivada: true, actualizadoEn: reloj.ahora() });
      }),
  };
}
