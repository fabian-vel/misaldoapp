import type { MovimientoSaldo } from '../entities/movimiento';
import { ErrorDominio } from '../errors/error-dominio';
import { crearDinero, type Dinero } from '../value-objects/dinero';
import { descomponerFecha, type Fecha } from '../value-objects/fecha';
import { fechaEnMes, type DiaMes } from './calculadora-recurrencias';

/** Mes de un extracto, `YYYY-MM`. */
export type Mes = string & { readonly __marca: 'Mes' };

export function crearMes(valor: string): Mes {
  const partes = /^(\d{4})-(\d{2})$/.exec(valor);
  if (!partes || Number(partes[2]) < 1 || Number(partes[2]) > 12) {
    throw new ErrorDominio('FECHA_INVALIDA', `El mes ${valor} no es válido`);
  }
  return valor as Mes;
}

export const mesDe = (fecha: Fecha): Mes => fecha.slice(0, 7) as Mes;

export function sumarMeses(mes: Mes, n: number): Mes {
  const [anio, m] = mes.split('-').map(Number);
  const indice = anio * 12 + (m - 1) + n;
  return `${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, '0')}` as Mes;
}

export function fechaDePago(mes: Mes, diaPago: DiaMes): Fecha {
  const [anio, m] = mes.split('-').map(Number);
  return fechaEnMes(anio, m, diaPago);
}

/**
 * Mes del pago en que entra una compra: si cae hasta el día de corte, va en el primer pago
 * después de ese corte; si cae después, en el primer pago después del corte siguiente.
 */
export function primerMesDePago(fecha: Fecha, diaCorte: number, diaPago: DiaMes): Mes {
  const { anio, mes } = descomponerFecha(fecha);
  let corte = fechaEnMes(anio, mes, diaCorte);
  if (fecha > corte) corte = fechaDePago(sumarMeses(mesDe(corte), 1), diaCorte);
  const mesCorte = mesDe(corte);
  return fechaDePago(mesCorte, diaPago) > corte ? mesCorte : sumarMeses(mesCorte, 1);
}

/** Divide en cuotas iguales; lo que no divide exacto va en la primera. */
export function dividirEnCuotas(monto: number, cuotas: number): number[] {
  const base = Math.floor(monto / cuotas);
  return Array.from({ length: cuotas }, (_, i) => (i === 0 ? monto - base * (cuotas - 1) : base));
}

export type CompraTarjeta = MovimientoSaldo & {
  readonly id: string;
  readonly creadoEn: string;
  readonly cuotas?: number | null;
  readonly primeraCuota?: string | null;
};

export type ConfigTarjeta = {
  readonly diaCorte: number;
  readonly diaPago: DiaMes;
  readonly fechaInicio: Fecha;
  readonly saldoAlRegistrar: Dinero;
};

export type MesDelPlan = {
  readonly mes: Mes;
  readonly fecha: Fecha;
  /** Suma de las cuotas que caen en ese pago. */
  readonly total: Dinero;
  /** Lo que falta pagar de ese mes, después de repartir los pagos del más antiguo al más nuevo. */
  readonly pendiente: Dinero;
  /** El pago que lo terminó de cubrir, si ya está cubierto. */
  readonly cubiertoPor: string | null;
};

/**
 * Plan de pagos de la tarjeta: lo que se cobra cada mes y lo que falta de cada uno.
 * El saldo al registrarla y los ajustes que lo suben se cobran en el siguiente pago; los
 * ajustes que lo bajan cuentan como pagos. Así el plan siempre cuadra con el saldo.
 */
export function planTarjeta(
  config: ConfigTarjeta,
  movimientos: readonly CompraTarjeta[],
): MesDelPlan[] {
  const primerPago = (fecha: Fecha) => primerMesDePago(fecha, config.diaCorte, config.diaPago);
  const porMes = new Map<Mes, number>();
  const sumar = (mes: Mes, monto: number) => porMes.set(mes, (porMes.get(mes) ?? 0) + monto);

  if (config.saldoAlRegistrar > 0) sumar(primerPago(config.fechaInicio), config.saldoAlRegistrar);
  for (const m of movimientos) {
    if (m.tipo === 'COMPRA_CREDITO') {
      const desde = m.primeraCuota ? crearMes(m.primeraCuota) : primerPago(m.fecha);
      dividirEnCuotas(m.monto, m.cuotas ?? 1).forEach((cuota, i) =>
        sumar(sumarMeses(desde, i), cuota),
      );
    } else if (m.tipo === 'AJUSTE_DEUDA_MAS') {
      sumar(primerPago(m.fecha), m.monto);
    }
  }

  const abonos = movimientos
    .filter((m) => m.tipo === 'PAGO_DEUDA' || m.tipo === 'AJUSTE_DEUDA_MENOS')
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.creadoEn.localeCompare(b.creadoEn))
    .map((m) => ({ id: m.id, queda: m.monto as number }));

  let i = 0;
  return [...porMes]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([mes, total]) => {
      let falta = total;
      let cubiertoPor: string | null = null;
      while (falta > 0 && i < abonos.length) {
        const usado = Math.min(falta, abonos[i].queda);
        falta -= usado;
        abonos[i].queda -= usado;
        if (falta === 0) cubiertoPor = abonos[i].id;
        if (abonos[i].queda === 0) i++;
      }
      return {
        mes,
        fecha: fechaDePago(mes, config.diaPago),
        total: crearDinero(total),
        pendiente: crearDinero(falta),
        cubiertoPor,
      };
    });
}
