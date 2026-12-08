/** @jest-environment node */
import { saldoCuenta } from '../../domain/services/saldos';
import { crearFecha } from '../../domain/value-objects/fecha';
import { crearConsultas } from './consultas';
import { crearDeudasEnEntorno } from './deudas-prueba';
import { codigoDe } from './entorno-prueba';

const OCIO = 'cat-gasto-ocio';
let p: ReturnType<typeof crearDeudasEnEntorno>;
beforeEach(() => {
  p = crearDeudasEnEntorno('2026-11-22');
});
afterEach(() => p.entorno.cerrar());

const visa = () =>
  p.deudas.crearDeuda({
    nombre: 'Visa',
    tipo: 'TARJETA_CREDITO',
    saldoActual: 0,
    cupo: 2000000,
    diaCorte: 15,
    diaPago: 5,
  });
const comprar = (deudaId: string, monto: number, cuotas = 1, fecha?: string) =>
  p.deudas.registrarCompraCredito({ deudaId, monto, categoriaId: OCIO, cuotas, fecha });
const cuotasDe = (reglaId: string | null) =>
  p.entorno.repos.ocurrencias
    .listarEnRango(crearFecha('2026-01-01'), crearFecha('2030-01-01'))
    .filter((o) => o.reglaId === reglaId)
    .map((o) => `${o.fecha} ${o.monto} ${o.estado}`);
const disponible = () =>
  saldoCuenta(p.entorno.repos.cuentas.obtenerBolsa(), p.entorno.repos.movimientos.listar());

describe('tarjeta con cupo, corte y compras a cuotas', () => {
  test('sin compras no tiene cuotas y todo el cupo está disponible', () => {
    const tarjeta = visa();
    expect(cuotasDe(tarjeta.reglaId)).toEqual([]);
    expect(p.deudas.obtenerDetalleDeuda(tarjeta.id)).toMatchObject({
      cupo: 2000000,
      cupoDisponible: 2000000,
      diaCorte: 15,
      diaPago: 5,
      cuota: null,
    });
  });

  test('la cuota del mes suma las cuotas de cada extracto, sin tocar la quincena', () => {
    const tarjeta = visa();
    comprar(tarjeta.id, 300000, 3); // 22 nov, después del corte del 15: primera cuota el 5 ene
    comprar(tarjeta.id, 50000, 1, '2026-12-10'); // hasta el corte del 15 dic: 5 ene
    comprar(tarjeta.id, 100000, 1, '2026-11-22');
    expect(cuotasDe(tarjeta.reglaId)).toEqual([
      '2027-01-05 250000 PENDIENTE',
      '2027-02-05 100000 PENDIENTE',
      '2027-03-05 100000 PENDIENTE',
    ]);
    expect(p.deudas.obtenerDetalleDeuda(tarjeta.id)).toMatchObject({
      saldo: 450000,
      cupoDisponible: 1550000,
      cuota: 250000,
      proximoPago: { fecha: '2027-01-05', monto: 250000 },
    });
    expect(disponible()).toBe(0);
  });

  test('el pago cubre las cuotas en orden y deshacerlo las devuelve', () => {
    const tarjeta = visa();
    comprar(tarjeta.id, 300000, 3);
    const pago = p.deudas.registrarPagoDeuda({ deudaId: tarjeta.id, monto: 150000 });
    expect(cuotasDe(tarjeta.reglaId)).toEqual([
      '2027-01-05 100000 PAGADA',
      '2027-02-05 50000 PENDIENTE',
      '2027-03-05 100000 PENDIENTE',
    ]);
    expect(disponible()).toBe(-150000);
    p.deudas.eliminarMovimientoDeuda(pago.id);
    expect(cuotasDe(tarjeta.reglaId)).toEqual([
      '2027-01-05 100000 PENDIENTE',
      '2027-02-05 100000 PENDIENTE',
      '2027-03-05 100000 PENDIENTE',
    ]);
  });

  test('marcar la cuota desde el calendario la paga completa', () => {
    const tarjeta = visa();
    comprar(tarjeta.id, 90000, 1);
    const [cuota] = p.entorno.repos.ocurrencias.listarPorRegla(tarjeta.reglaId ?? '');
    p.deudas.registrarPagoDeuda({
      deudaId: tarjeta.id,
      monto: cuota.monto,
      ocurrenciaId: cuota.id,
    });
    expect(cuotasDe(tarjeta.reglaId)).toEqual(['2027-01-05 90000 PAGADA']);
    expect(p.deudas.obtenerDetalleDeuda(tarjeta.id).estado).toBe('ACTIVA');
  });

  test('borrar una compra recalcula las cuotas', () => {
    const tarjeta = visa();
    const compra = comprar(tarjeta.id, 300000, 3);
    comprar(tarjeta.id, 20000);
    p.deudas.eliminarMovimientoDeuda(compra.id);
    expect(cuotasDe(tarjeta.reglaId)).toEqual(['2027-01-05 20000 PENDIENTE']);
  });

  test('generar ocurrencias no le agrega cuotas fijas', () => {
    const tarjeta = visa();
    comprar(tarjeta.id, 20000);
    p.entorno.irA('2027-03-01');
    crearConsultas(p.entorno.dependencias).obtenerInicio();
    expect(cuotasDe(tarjeta.reglaId)).toEqual(['2027-01-05 20000 PENDIENTE']);
  });

  test('cambiar el día de pago mueve las cuotas dentro del mes que ya tenían', () => {
    const tarjeta = visa();
    comprar(tarjeta.id, 20000);
    p.deudas.editarDeuda(tarjeta.id, { nombre: 'Visa', diaPago: 'ULTIMO', cupo: 3000000 });
    expect(cuotasDe(tarjeta.reglaId)).toEqual(['2027-01-31 20000 PENDIENTE']);
    expect(p.deudas.obtenerDetalleDeuda(tarjeta.id).cupoDisponible).toBe(2980000);
  });

  test('una tarjeta vieja se configura después y su saldo entra en el siguiente extracto', () => {
    const tarjeta = p.deudas.crearDeuda({
      nombre: 'Master',
      tipo: 'TARJETA_CREDITO',
      saldoActual: 80000,
    });
    p.deudas.editarDeuda(tarjeta.id, { nombre: 'Master', diaCorte: 15, diaPago: 5 });
    const detalle = p.deudas.obtenerDetalleDeuda(tarjeta.id);
    expect(detalle.proximoPago).toMatchObject({ fecha: '2027-01-05', monto: 80000 });
  });

  test.each([
    ['cuotas en cero', () => comprar(visa().id, 1000, 0)],
    ['más de 72 cuotas', () => comprar(visa().id, 1000, 73)],
    [
      'varias cuotas en el pago',
      () => p.deudas.registrarPagoDeuda({ deudaId: visa().id, monto: 1000, cuotas: 2 }),
    ],
    [
      'refinanciar',
      () => p.deudas.editarDeuda(visa().id, { nombre: 'Visa', cuotaRefinanciada: 1000 }),
    ],
    ['corte en 32', () => p.deudas.editarDeuda(visa().id, { nombre: 'Visa', diaCorte: 32 })],
    [
      'corte sin día de pago',
      () =>
        p.deudas.crearDeuda({ nombre: 'X', tipo: 'TARJETA_CREDITO', saldoActual: 0, diaCorte: 5 }),
    ],
  ])('rechaza %s', (_, accion) => {
    expect(codigoDe(accion)).toBe('DEUDA_INVALIDA');
  });
});

describe('compras en curso', () => {
  test('solo suma lo que falta y empieza en el mes indicado', () => {
    const tarjeta = visa();
    p.deudas.registrarCompraEnCurso({
      deudaId: tarjeta.id,
      montoTotal: 1000005,
      cuotasTotales: 10,
      cuotasPagadas: 4,
      proximaCuota: '2026-12',
    });
    expect(p.deudas.obtenerDetalleDeuda(tarjeta.id)).toMatchObject({
      saldo: 600000,
      historial: [{ tipo: 'COMPRA_CREDITO', cuotas: 6, nota: 'Compra en curso' }],
    });
    const cuotas = cuotasDe(tarjeta.reglaId);
    expect(cuotas).toHaveLength(6);
    expect(cuotas[0]).toBe('2026-12-05 100000 PENDIENTE');
    expect(cuotas[5]).toBe('2027-05-05 100000 PENDIENTE');
    expect(disponible()).toBe(0);
    const gastos = crearConsultas(p.entorno.dependencias).obtenerGastosDelMes();
    expect(gastos.total).toBe(0);
  });

  test('si no ha pagado ninguna, la primera lleva el sobrante', () => {
    const tarjeta = visa();
    p.deudas.registrarCompraEnCurso({
      deudaId: tarjeta.id,
      montoTotal: 100000,
      cuotasTotales: 3,
      cuotasPagadas: 0,
      proximaCuota: '2027-01',
    });
    expect(cuotasDe(tarjeta.reglaId)).toEqual([
      '2027-01-05 33334 PENDIENTE',
      '2027-02-05 33333 PENDIENTE',
      '2027-03-05 33333 PENDIENTE',
    ]);
  });

  test.each([
    ['pagadas igual a totales', 3],
    ['pagadas negativas', -1],
  ])('rechaza %s', (_, cuotasPagadas) => {
    const tarjeta = visa();
    expect(
      codigoDe(() =>
        p.deudas.registrarCompraEnCurso({
          deudaId: tarjeta.id,
          montoTotal: 300000,
          cuotasTotales: 3,
          cuotasPagadas,
          proximaCuota: '2027-01',
        }),
      ),
    ).toBe('DEUDA_INVALIDA');
  });

  test('exige una tarjeta con corte configurado', () => {
    const vieja = p.deudas.crearDeuda({
      nombre: 'Master',
      tipo: 'TARJETA_CREDITO',
      saldoActual: 0,
    });
    expect(
      codigoDe(() =>
        p.deudas.registrarCompraEnCurso({
          deudaId: vieja.id,
          montoTotal: 300000,
          cuotasTotales: 3,
          cuotasPagadas: 1,
          proximaCuota: '2027-01',
        }),
      ),
    ).toBe('DEUDA_INVALIDA');
  });
});

describe('pagar una deuda con la tarjeta', () => {
  const prestamo = () =>
    p.deudas.crearDeuda({
      nombre: 'Moto',
      tipo: 'PRESTAMO',
      saldoActual: 300000,
      cuota: 100000,
      diaPago: 5,
    });

  test('es una compra en la tarjeta y un pago de la deuda, sin tocar la quincena', () => {
    const tarjeta = visa();
    const moto = prestamo();
    const pago = p.deudas.registrarPagoDeuda({
      deudaId: moto.id,
      monto: 100000,
      tarjetaId: tarjeta.id,
      fecha: '2026-11-01',
    });
    expect(disponible()).toBe(0);
    expect(pago).toMatchObject({ cuentaId: null, nota: 'Con Visa', medioPago: null });
    expect(p.deudas.obtenerDetalleDeuda(moto.id)).toMatchObject({
      saldo: 200000,
      proximoPago: { fecha: '2027-01-05' },
    });
    expect(p.deudas.obtenerDetalleDeuda(tarjeta.id)).toMatchObject({
      saldo: 100000,
      historial: [{ tipo: 'COMPRA_CREDITO', nota: 'Pago de Moto' }],
    });
    expect(cuotasDe(tarjeta.reglaId)).toEqual(['2026-12-05 100000 PENDIENTE']);
    expect(crearConsultas(p.entorno.dependencias).obtenerGastosDelMes().total).toBe(0);
  });

  test.each(['pago', 'compra'] as const)('deshacer la %s deshace los dos', (cual) => {
    const tarjeta = visa();
    const moto = prestamo();
    const pago = p.deudas.registrarPagoDeuda({
      deudaId: moto.id,
      monto: 100000,
      tarjetaId: tarjeta.id,
    });
    p.deudas.eliminarMovimientoDeuda(cual === 'pago' ? pago.id : (pago.relacionadoId ?? ''));
    expect(p.entorno.repos.movimientos.listar()).toHaveLength(0);
    expect(p.deudas.obtenerDetalleDeuda(moto.id).proximoPago?.fecha).toBe('2026-12-05');
    expect(cuotasDe(tarjeta.reglaId)).toEqual([]);
  });

  test('no se paga una tarjeta con ella misma ni con algo que no es tarjeta', () => {
    const tarjeta = visa();
    const moto = prestamo();
    expect(
      codigoDe(() =>
        p.deudas.registrarPagoDeuda({ deudaId: tarjeta.id, monto: 1000, tarjetaId: tarjeta.id }),
      ),
    ).toBe('DEUDA_INVALIDA');
    expect(
      codigoDe(() =>
        p.deudas.registrarPagoDeuda({ deudaId: tarjeta.id, monto: 1000, tarjetaId: moto.id }),
      ),
    ).toBe('DEUDA_INVALIDA');
  });
});

test('Inicio muestra el cupo libre de las tarjetas sin sumarlo al disponible', () => {
  const consultas = crearConsultas(p.entorno.dependencias);
  expect(consultas.obtenerInicio().cupoTarjetas).toBeNull();
  comprar(visa().id, 500000);
  const inicio = consultas.obtenerInicio();
  expect(inicio.cupoTarjetas).toBe(1500000);
  expect(inicio.resumen.disponible).toBe(0);
});
