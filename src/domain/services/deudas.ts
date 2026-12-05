import type { Deuda, EstadoDeuda } from '../entities/deuda';
import type { MovimientoSaldo } from '../entities/movimiento';
import { crearDinero, sumarDinero, type Dinero } from '../value-objects/dinero';

/** Cuánto cambia el saldo de la deuda por este movimiento. */
export function efectoEnDeuda(movimiento: MovimientoSaldo, deudaId: string): Dinero {
  if (movimiento.deudaId !== deudaId) return crearDinero(0);
  switch (movimiento.tipo) {
    case 'PAGO_DEUDA':
    case 'AJUSTE_DEUDA_MENOS':
      return crearDinero(-movimiento.monto);
    case 'COMPRA_CREDITO':
    case 'AJUSTE_DEUDA_MAS':
      return movimiento.monto;
    default:
      return crearDinero(0);
  }
}

/** El saldo se calcula, nunca se guarda: así se puede deshacer un pago sin descuadres. */
export const saldoDeuda = (deuda: Deuda, movimientos: readonly MovimientoSaldo[]): Dinero =>
  movimientos.reduce(
    (saldo, m) => sumarDinero(saldo, efectoEnDeuda(m, deuda.id)),
    deuda.saldoAlRegistrar,
  );

/** Fracción pagada del valor original, entre 0 y 1. */
export function progresoDeuda(deuda: Deuda, saldo: Dinero): number {
  if (deuda.montoInicial <= 0) return saldo <= 0 ? 1 : 0;
  return Math.min(Math.max((deuda.montoInicial - saldo) / deuda.montoInicial, 0), 1);
}

/** Estimado; null si la deuda no tiene cuota. */
export function cuotasRestantes(saldo: Dinero, cuota: Dinero | null): number | null {
  if (cuota === null) return null;
  return saldo > 0 ? Math.ceil(saldo / cuota) : 0;
}

/** Una tarjeta en cero sigue activa porque se puede volver a usar. */
export function estadoSegunSaldo(deuda: Deuda, saldo: Dinero): EstadoDeuda {
  return deuda.tipo !== 'TARJETA_CREDITO' && saldo <= 0 ? 'SALDADA' : 'ACTIVA';
}
