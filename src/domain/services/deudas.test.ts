import type { Deuda, TipoDeuda } from '../entities/deuda';
import type { MovimientoSaldo, TipoMovimiento } from '../entities/movimiento';
import { crearDinero, crearMonto } from '../value-objects/dinero';
import { crearFecha } from '../value-objects/fecha';
import {
  cuotasRestantes,
  efectoEnDeuda,
  estadoSegunSaldo,
  progresoDeuda,
  saldoDeuda,
} from './deudas';

const deuda = (cambios: Partial<Deuda> = {}): Deuda => ({
  id: 'moto',
  nombre: 'Préstamo moto',
  acreedor: 'Banco',
  tipo: 'PRESTAMO',
  montoInicial: crearDinero(15000000),
  saldoAlRegistrar: crearDinero(9240000),
  cuota: crearMonto(610000),
  fechaInicio: crearFecha('2026-10-01'),
  reglaId: null,
  estado: 'ACTIVA',
  refinanciadaEn: null,
  archivada: false,
  cupo: null,
  diaCorte: null,
  creadoEn: 'x',
  actualizadoEn: 'x',
  ...cambios,
});

const mov = (
  tipo: TipoMovimiento,
  monto: number,
  deudaId: string | null = 'moto',
): MovimientoSaldo => ({
  tipo,
  monto: crearMonto(monto),
  fecha: crearFecha('2026-11-05'),
  cuentaId: tipo === 'PAGO_DEUDA' ? 'cuenta-quincena' : null,
  deudaId,
});

describe('efectoEnDeuda', () => {
  test.each<[TipoMovimiento, number]>([
    ['PAGO_DEUDA', -1000],
    ['AJUSTE_DEUDA_MENOS', -1000],
    ['COMPRA_CREDITO', 1000],
    ['AJUSTE_DEUDA_MAS', 1000],
    ['GASTO', 0],
    ['INGRESO', 0],
  ])('%s cambia la deuda en %d', (tipo, esperado) => {
    expect(efectoEnDeuda(mov(tipo, 1000), 'moto')).toBe(esperado);
  });

  test('no afecta a otra deuda', () => {
    expect(efectoEnDeuda(mov('PAGO_DEUDA', 1000, 'visa'), 'moto')).toBe(0);
  });
});

describe('saldoDeuda', () => {
  test('resta pagos y suma compras y ajustes', () => {
    expect(
      saldoDeuda(deuda(), [
        mov('PAGO_DEUDA', 610000),
        mov('COMPRA_CREDITO', 50000),
        mov('AJUSTE_DEUDA_MAS', 20000),
        mov('AJUSTE_DEUDA_MENOS', 10000),
        mov('GASTO', 999999),
      ]),
    ).toBe(8690000);
  });

  test('deshacer un pago es quitar su movimiento', () => {
    const pagos = [mov('PAGO_DEUDA', 610000), mov('PAGO_DEUDA', 610000)];
    expect(saldoDeuda(deuda(), pagos)).toBe(8020000);
    expect(saldoDeuda(deuda(), pagos.slice(1))).toBe(8630000);
  });

  test('una deuda sobrepagada queda en negativo', () => {
    expect(
      saldoDeuda(deuda({ saldoAlRegistrar: crearDinero(500000) }), [mov('PAGO_DEUDA', 610000)]),
    ).toBe(-110000);
  });
});

describe('progresoDeuda', () => {
  test.each([
    [8630000, 0.4246666666666667],
    [15000000, 0],
    [0, 1],
    [-110000, 1],
    [16000000, 0],
  ])('con saldo %d el progreso es %d', (saldo, esperado) => {
    expect(progresoDeuda(deuda(), crearDinero(saldo))).toBeCloseTo(esperado);
  });

  test('sin valor original: 0 mientras se deba, 1 al saldarla', () => {
    const sinValor = deuda({ montoInicial: crearDinero(0) });
    expect(progresoDeuda(sinValor, crearDinero(1000))).toBe(0);
    expect(progresoDeuda(sinValor, crearDinero(0))).toBe(1);
  });
});

describe('cuotasRestantes', () => {
  test.each([
    [8630000, 610000, 15],
    [610000, 610000, 1],
    [610001, 610000, 2],
    [0, 610000, 0],
    [-110000, 610000, 0],
  ])('saldo %d con cuota %d: %d cuotas', (saldo, cuota, esperado) => {
    expect(cuotasRestantes(crearDinero(saldo), crearMonto(cuota))).toBe(esperado);
  });

  test('sin cuota no se puede estimar', () => {
    expect(cuotasRestantes(crearDinero(1000), null)).toBeNull();
  });
});

describe('estadoSegunSaldo', () => {
  test.each<[TipoDeuda, number, string]>([
    ['PRESTAMO', 1000, 'ACTIVA'],
    ['PRESTAMO', 0, 'SALDADA'],
    ['PRESTAMO', -5000, 'SALDADA'],
    ['OTRA', 0, 'SALDADA'],
    ['TARJETA_CREDITO', 0, 'ACTIVA'],
    ['TARJETA_CREDITO', -5000, 'ACTIVA'],
  ])('%s con saldo %d queda %s', (tipo, saldo, esperado) => {
    expect(estadoSegunSaldo(deuda({ tipo }), crearDinero(saldo))).toBe(esperado);
  });
});
