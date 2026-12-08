import type { TipoMovimiento } from '../entities/movimiento';
import { crearDinero, crearMonto } from '../value-objects/dinero';
import { crearFecha } from '../value-objects/fecha';
import {
  crearMes,
  dividirEnCuotas,
  planTarjeta,
  primerMesDePago,
  sumarMeses,
  type CompraTarjeta,
} from './tarjeta';

const f = crearFecha;

describe('primerMesDePago', () => {
  test.each([
    // corte 15, pago 5: lo comprado hasta el 15 se paga el 5 del mes siguiente
    ['2026-11-10', 15, 5, '2026-12'],
    ['2026-11-15', 15, 5, '2026-12'],
    ['2026-11-16', 15, 5, '2027-01'],
    // corte 5, pago 25: el pago cae en el mismo mes del corte
    ['2026-11-03', 5, 25, '2026-11'],
    ['2026-11-06', 5, 25, '2026-12'],
    // corte 31 en febrero usa el último día
    ['2027-02-28', 31, 10, '2027-03'],
    ['2026-12-20', 15, 'ULTIMO', '2027-01'],
  ] as const)('compra del %s con corte %s y pago %s → %s', (fecha, corte, pago, mes) => {
    expect(primerMesDePago(f(fecha), corte, pago)).toBe(mes);
  });
});

test('sumarMeses cruza el año y crearMes valida', () => {
  expect(sumarMeses(crearMes('2026-11'), 3)).toBe('2027-02');
  expect(() => crearMes('2026-13')).toThrow();
});

test('dividirEnCuotas deja el sobrante en la primera', () => {
  expect(dividirEnCuotas(100000, 3)).toEqual([33334, 33333, 33333]);
  expect(dividirEnCuotas(90000, 1)).toEqual([90000]);
});

let n = 0;
const mov = (
  tipo: TipoMovimiento,
  monto: number,
  fecha: string,
  extra: Partial<CompraTarjeta> = {},
): CompraTarjeta => ({
  id: `m${++n}`,
  tipo,
  monto: crearMonto(monto),
  fecha: f(fecha),
  cuentaId: null,
  cuentaDestinoId: null,
  deudaId: 'visa',
  creadoEn: `${fecha}T00:00:0${n}Z`,
  ...extra,
});
const config = {
  diaCorte: 15,
  diaPago: 5,
  fechaInicio: f('2026-11-01'),
  saldoAlRegistrar: crearDinero(0),
};

describe('planTarjeta', () => {
  test('la cuota del mes suma las cuotas de las compras de ese extracto', () => {
    const plan = planTarjeta(config, [
      mov('COMPRA_CREDITO', 300000, '2026-11-10', { cuotas: 3 }),
      mov('COMPRA_CREDITO', 50000, '2026-11-20'),
      mov('COMPRA_CREDITO', 100000, '2026-11-01', { cuotas: 2, primeraCuota: '2027-02' }),
    ]);
    expect(plan.map((p) => [p.fecha, p.total, p.pendiente])).toEqual([
      ['2026-12-05', 100000, 100000],
      ['2027-01-05', 150000, 150000],
      ['2027-02-05', 150000, 150000],
      ['2027-03-05', 50000, 50000],
    ]);
  });

  test('los pagos cubren del mes más antiguo al más nuevo, incluso parciales', () => {
    const plan = planTarjeta(config, [
      mov('COMPRA_CREDITO', 300000, '2026-11-10', { cuotas: 3 }),
      mov('PAGO_DEUDA', 60000, '2026-12-01'),
      mov('PAGO_DEUDA', 70000, '2026-12-03'),
    ]);
    expect(plan.map((p) => [p.pendiente, p.cubiertoPor])).toEqual([
      [0, plan[0].cubiertoPor],
      [70000, null],
      [100000, null],
    ]);
    expect(plan[0].cubiertoPor).toMatch(/^m/);
  });

  test('el saldo al registrarla y los ajustes cuadran con el saldo', () => {
    const plan = planTarjeta({ ...config, saldoAlRegistrar: crearDinero(200000) }, [
      mov('AJUSTE_DEUDA_MAS', 10000, '2026-11-20'),
      mov('AJUSTE_DEUDA_MENOS', 50000, '2026-11-21'),
    ]);
    expect(plan.map((p) => [p.mes, p.total, p.pendiente])).toEqual([
      ['2026-12', 200000, 150000],
      ['2027-01', 10000, 10000],
    ]);
  });

  test('un sobrepago deja todo cubierto', () => {
    const plan = planTarjeta(config, [
      mov('COMPRA_CREDITO', 100000, '2026-11-10', { cuotas: 2 }),
      mov('PAGO_DEUDA', 150000, '2026-11-30'),
    ]);
    expect(plan.every((p) => p.pendiente === 0)).toBe(true);
  });
});
