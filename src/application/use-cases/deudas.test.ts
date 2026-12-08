/** @jest-environment node */
import { saldoCuenta } from '../../domain/services/saldos';
import { crearFecha } from '../../domain/value-objects/fecha';
import { crearDeudasEnEntorno } from './deudas-prueba';
import { codigoDe } from './entorno-prueba';

let p: ReturnType<typeof crearDeudasEnEntorno>;
beforeEach(() => {
  p = crearDeudasEnEntorno('2026-11-22');
});
afterEach(() => p.entorno.cerrar());

const disponible = () => {
  const bolsa = p.entorno.repos.cuentas.obtenerBolsa();
  return saldoCuenta(bolsa, p.entorno.repos.movimientos.listar());
};

const moto = () =>
  p.deudas.crearDeuda({
    nombre: 'Préstamo moto',
    acreedor: 'Banco',
    tipo: 'PRESTAMO',
    saldoActual: 610000 * 15,
    montoInicial: 15000000,
    cuota: 610000,
    diaPago: 5,
  });

describe('crearDeuda', () => {
  test('crea la deuda con su cuota mensual programada', () => {
    const deuda = moto();
    const regla = p.entorno.repos.reglas.obtener(deuda.reglaId ?? '');
    expect(regla).toMatchObject({
      tipoMovimiento: 'PAGO_DEUDA',
      monto: 610000,
      deudaId: deuda.id,
      cuentaId: 'cuenta-quincena',
      fechas: { frecuencia: 'MENSUAL', dia: 5 },
    });
    expect(p.deudas.obtenerDetalleDeuda(deuda.id)).toMatchObject({
      saldo: 9150000,
      cuotasRestantes: 15,
      proximoPago: { fecha: '2026-12-05', monto: 610000 },
      recordatorio: { activo: true, diasAntes: 1, hora: '08:00' },
    });
  });

  test('sin cuota ni día no programa nada', () => {
    const deuda = p.deudas.crearDeuda({ nombre: 'Tío', tipo: 'OTRA', saldoActual: 300000 });
    expect(deuda.reglaId).toBeNull();
    expect(deuda.montoInicial).toBe(300000);
  });

  test('una tarjeta puede empezar en cero', () => {
    const tarjeta = p.deudas.crearDeuda({
      nombre: 'Visa',
      tipo: 'TARJETA_CREDITO',
      saldoActual: 0,
    });
    expect(tarjeta.estado).toBe('ACTIVA');
  });

  test.each([
    ['nombre vacío', { nombre: ' ' }, 'DEUDA_INVALIDA'],
    ['saldo cero en préstamo', { saldoActual: 0 }, 'DEUDA_INVALIDA'],
    ['saldo negativo', { saldoActual: -1 }, 'DEUDA_INVALIDA'],
    ['saldo decimal', { saldoActual: 1.5 }, 'MONTO_INVALIDO'],
    ['día sin cuota', { cuota: null, diaPago: 5 }, 'DEUDA_INVALIDA'],
    ['día 32', { diaPago: 32 }, 'DEUDA_INVALIDA'],
  ])('rechaza %s', (_, cambios, codigo) => {
    expect(
      codigoDe(() =>
        p.deudas.crearDeuda({
          nombre: 'X',
          tipo: 'PRESTAMO',
          saldoActual: 1000,
          cuota: 100,
          diaPago: 5,
          ...cambios,
        }),
      ),
    ).toBe(codigo);
    expect(p.entorno.repos.deudas.listar()).toHaveLength(0);
  });
});

describe('registrarPagoDeuda', () => {
  test('reduce la deuda y la quincena, y marca la cuota pagada', () => {
    const deuda = moto();
    const pago = p.deudas.registrarPagoDeuda({
      deudaId: deuda.id,
      monto: 610000,
      medioPago: 'TRANSFERENCIA',
    });

    expect(disponible()).toBe(-610000);
    const detalle = p.deudas.obtenerDetalleDeuda(deuda.id);
    expect(detalle.saldo).toBe(8540000);
    expect(detalle.proximoPago?.fecha).toBe('2027-01-05');
    expect(detalle.historial[0]).toMatchObject({
      monto: 610000,
      saldoDespues: 8540000,
      cuenta: 'Quincena',
      medioPago: 'TRANSFERENCIA',
    });
    expect(p.entorno.repos.ocurrencias.obtener(pago.ocurrenciaId ?? '')?.estado).toBe('PAGADA');
  });

  test('deshacer el pago restaura deuda, quincena y cuota pendiente', () => {
    const deuda = moto();
    const pago = p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 610000 });
    p.deudas.eliminarMovimientoDeuda(pago.id);

    expect(disponible()).toBe(0);
    const detalle = p.deudas.obtenerDetalleDeuda(deuda.id);
    expect(detalle.saldo).toBe(9150000);
    expect(detalle.historial).toHaveLength(0);
    expect(detalle.proximoPago?.fecha).toBe('2026-12-05');
  });

  test('pagar desde otra cuenta no toca la quincena', () => {
    const deuda = moto();
    p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 1000, cuentaId: 'cuenta-efectivo' });
    expect(disponible()).toBe(0);
  });

  test('al saldarla apaga la cuota y quita las pendientes; al deshacer las devuelve', () => {
    const deuda = p.deudas.crearDeuda({
      nombre: 'Celular',
      tipo: 'PRESTAMO',
      saldoActual: 400000,
      cuota: 200000,
      diaPago: 30,
    });
    const pago = p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 450000 });

    let detalle = p.deudas.obtenerDetalleDeuda(deuda.id);
    expect(detalle).toMatchObject({
      estado: 'SALDADA',
      saldo: -50000,
      progreso: 1,
      proximoPago: null,
    });
    expect(p.entorno.repos.reglas.obtener(deuda.reglaId ?? '')?.activa).toBe(false);

    p.deudas.eliminarMovimientoDeuda(pago.id);
    detalle = p.deudas.obtenerDetalleDeuda(deuda.id);
    expect(detalle.estado).toBe('ACTIVA');
    expect(detalle.proximoPago?.fecha).toBe('2026-11-30');
    expect(p.entorno.repos.reglas.obtener(deuda.reglaId ?? '')?.activa).toBe(true);
  });

  test('rechaza deuda o cuenta inexistentes y montos inválidos', () => {
    const deuda = moto();
    expect(codigoDe(() => p.deudas.registrarPagoDeuda({ deudaId: 'x', monto: 1 }))).toBe(
      'DEUDA_NO_ENCONTRADA',
    );
    expect(
      codigoDe(() => p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 1, cuentaId: 'x' })),
    ).toBe('CUENTA_NO_ENCONTRADA');
    expect(codigoDe(() => p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 0 }))).toBe(
      'MONTO_INVALIDO',
    );
    // Antes de la quincena abierta (15 nov): ese pago ya salió de una quincena cerrada.
    expect(
      codigoDe(() =>
        p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 1, fecha: '2026-11-14' }),
      ),
    ).toBe('FECHA_INVALIDA');
    expect(p.entorno.repos.movimientos.listar()).toHaveLength(0);
  });
});

describe('tarjeta de crédito', () => {
  test('las compras aumentan la deuda sin tocar la quincena', () => {
    const visa = p.deudas.crearDeuda({
      nombre: 'Visa',
      tipo: 'TARJETA_CREDITO',
      saldoActual: 1000000,
      montoInicial: 4000000,
    });
    p.deudas.registrarCompraCredito({
      deudaId: visa.id,
      monto: 38900,
      categoriaId: 'cat-gasto-ocio',
    });
    expect(disponible()).toBe(0);
    expect(p.deudas.obtenerDetalleDeuda(visa.id).saldo).toBe(1038900);
  });

  test('pagarla completa la deja activa', () => {
    const visa = p.deudas.crearDeuda({
      nombre: 'Visa',
      tipo: 'TARJETA_CREDITO',
      saldoActual: 5000,
    });
    p.deudas.registrarPagoDeuda({ deudaId: visa.id, monto: 5000 });
    expect(p.deudas.obtenerDetalleDeuda(visa.id).estado).toBe('ACTIVA');
  });

  test('no se registran compras en un préstamo ni con categoría de ingreso', () => {
    const deuda = moto();
    expect(
      codigoDe(() =>
        p.deudas.registrarCompraCredito({
          deudaId: deuda.id,
          monto: 1,
          categoriaId: 'cat-gasto-ocio',
        }),
      ),
    ).toBe('DEUDA_INVALIDA');
    const visa = p.deudas.crearDeuda({ nombre: 'Visa', tipo: 'TARJETA_CREDITO', saldoActual: 0 });
    expect(
      codigoDe(() =>
        p.deudas.registrarCompraCredito({
          deudaId: visa.id,
          monto: 1,
          categoriaId: 'cat-ingreso-bono',
        }),
      ),
    ).toBe('CATEGORIA_INVALIDA');
  });
});

describe('ajustes y recordatorio', () => {
  test('ajustar el saldo crea un ajuste por la diferencia', () => {
    const deuda = moto();
    expect(p.deudas.ajustarSaldo(deuda.id, 9200000)?.tipo).toBe('AJUSTE_DEUDA_MAS');
    expect(p.deudas.ajustarSaldo(deuda.id, 9000000)).toMatchObject({
      tipo: 'AJUSTE_DEUDA_MENOS',
      monto: 200000,
    });
    expect(p.deudas.ajustarSaldo(deuda.id, 9000000)).toBeNull();
    expect(p.deudas.obtenerDetalleDeuda(deuda.id).saldo).toBe(9000000);
    expect(disponible()).toBe(0);
  });

  test('un ajuste a cero salda la deuda', () => {
    const deuda = moto();
    p.deudas.ajustarSaldo(deuda.id, 0);
    expect(p.deudas.obtenerDetalleDeuda(deuda.id).estado).toBe('SALDADA');
  });

  test('configura el recordatorio de la cuota', () => {
    const deuda = moto();
    p.deudas.configurarRecordatorio(deuda.id, { activo: false, diasAntes: 3 });
    expect(p.deudas.obtenerDetalleDeuda(deuda.id).recordatorio).toEqual({
      activo: false,
      diasAntes: 3,
      hora: '08:00',
    });
    expect(
      codigoDe(() => p.deudas.configurarRecordatorio(deuda.id, { activo: true, diasAntes: 31 })),
    ).toBe('DEUDA_INVALIDA');
  });

  test('no deja borrar un gasto común como si fuera de deuda', () => {
    const gasto = p.movimientos.registrarMovimiento({
      tipo: 'GASTO',
      monto: 1000,
      categoriaId: 'cat-gasto-mercado',
    });
    expect(codigoDe(() => p.deudas.eliminarMovimientoDeuda(gasto.id))).toBe('MOVIMIENTO_PROTEGIDO');
  });
});

test('el resumen suma lo que debes y lo que has pagado', () => {
  moto();
  const visa = p.deudas.crearDeuda({
    nombre: 'Visa',
    tipo: 'TARJETA_CREDITO',
    saldoActual: 2150000,
    montoInicial: 4000000,
  });
  const saldada = p.deudas.crearDeuda({ nombre: 'Tío', tipo: 'OTRA', saldoActual: 100000 });
  p.deudas.registrarPagoDeuda({ deudaId: saldada.id, monto: 100000 });

  const resumen = p.deudas.obtenerResumenDeudas();
  expect(resumen.totalDebe).toBe(9150000 + 2150000);
  expect(resumen.totalPagado).toBe(15000000 - 9150000 + (4000000 - 2150000));
  expect(resumen.progreso).toBeCloseTo((5850000 + 1850000) / 19000000);
  expect(resumen.deudas.map((d) => d.nombre)).toEqual(['Préstamo moto', 'Visa', 'Tío']);
  expect(resumen.deudas.at(-1)?.estado).toBe('SALDADA');
  expect(resumen.deudas.find((d) => d.id === visa.id)?.cuotasRestantes).toBeNull();
});

describe('editar, refinanciar, eliminar y archivar', () => {
  const pendientesDe = (reglaId: string | null) =>
    p.entorno.repos.ocurrencias.listarPendientes().filter((o) => o.reglaId === reglaId);

  test('edita nombre y acreedor sin tocar la cuota ni el recordatorio', () => {
    const deuda = moto();
    p.deudas.editarDeuda(deuda.id, { nombre: ' Moto AKT ', acreedor: '' });
    const detalle = p.deudas.obtenerDetalleDeuda(deuda.id);
    expect(detalle).toMatchObject({
      nombre: 'Moto AKT',
      acreedor: null,
      cuota: 610000,
      refinanciadaEn: null,
      diaPago: 5,
      recordatorio: { activo: true, diasAntes: 1 },
    });
    expect(p.entorno.repos.reglas.obtener(deuda.reglaId ?? '')?.nombre).toBe('Moto AKT');
  });

  test('cambiar el día rehace las cuotas pendientes desde el mes siguiente a la pagada', () => {
    const deuda = moto();
    p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 610000 }); // paga la del 5 dic
    p.deudas.editarDeuda(deuda.id, { nombre: 'Préstamo moto', diaPago: 20 });
    expect(pendientesDe(deuda.reglaId).map((o) => o.fecha)).toEqual(['2027-01-20']);
    expect(p.deudas.obtenerDetalleDeuda(deuda.id).diaPago).toBe(20);
  });

  test('sin pagos, el nuevo día aplica desde ya', () => {
    const deuda = moto();
    p.deudas.editarDeuda(deuda.id, { nombre: 'Préstamo moto', diaPago: 'ULTIMO' });
    expect(pendientesDe(deuda.reglaId).map((o) => o.fecha)).toEqual(['2026-11-30', '2026-12-31']);
  });

  test('refinanciar cambia la cuota de las pendientes y deja la marca', () => {
    const deuda = moto();
    p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 610000 });
    p.deudas.editarDeuda(deuda.id, { nombre: 'Préstamo moto', cuotaRefinanciada: 500000 });
    const detalle = p.deudas.obtenerDetalleDeuda(deuda.id);
    expect(detalle).toMatchObject({
      cuota: 500000,
      refinanciadaEn: '2026-11-22',
      cuotasRestantes: 18,
    });
    expect(detalle.historial[0].monto).toBe(610000);
    expect(pendientesDe(deuda.reglaId).every((o) => o.monto === 500000)).toBe(true);
    expect(p.entorno.repos.reglas.obtener(deuda.reglaId ?? '')?.monto).toBe(500000);
  });

  test('no cambia el día de una deuda sin cuota programada', () => {
    const deuda = p.deudas.crearDeuda({ nombre: 'Tío', tipo: 'OTRA', saldoActual: 300000 });
    expect(codigoDe(() => p.deudas.editarDeuda(deuda.id, { nombre: 'Tío', diaPago: 5 }))).toBe(
      'DEUDA_INVALIDA',
    );
  });

  test('elimina una deuda sin movimientos junto con su cuota', () => {
    const deuda = moto();
    p.deudas.eliminarDeuda(deuda.id);
    expect(p.entorno.repos.deudas.obtener(deuda.id)).toBeNull();
    expect(p.entorno.repos.reglas.obtener(deuda.reglaId ?? '')).toBeNull();
    expect(pendientesDe(deuda.reglaId)).toHaveLength(0);
  });

  test('con movimientos no se elimina: se archiva y conserva el historial', () => {
    const deuda = moto();
    const pago = p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 610000 });
    expect(codigoDe(() => p.deudas.eliminarDeuda(deuda.id))).toBe('DEUDA_INVALIDA');

    p.deudas.archivarDeuda(deuda.id);
    expect(p.deudas.obtenerResumenDeudas().deudas).toHaveLength(0);
    expect(pendientesDe(deuda.reglaId)).toHaveLength(0);
    expect(p.deudas.obtenerDetalleDeuda(deuda.id).historial).toHaveLength(1);
    expect(codigoDe(() => p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 1000 }))).toBe(
      'DEUDA_INVALIDA',
    );

    // Deshacer un pago de una deuda archivada no le devuelve la cuota.
    p.deudas.eliminarMovimientoDeuda(pago.id);
    expect(pendientesDe(deuda.reglaId)).toHaveLength(0);
    expect(codigoDe(() => p.deudas.editarDeuda(deuda.id, { nombre: 'x' }))).toBe('DEUDA_INVALIDA');
  });
});

describe('pagar varias cuotas o todo el saldo', () => {
  const estados = (reglaId: string | null) =>
    p.entorno.repos.ocurrencias
      .listarEnRango(crearFecha('2026-01-01'), crearFecha('2028-01-01'))
      .filter((o) => o.reglaId === reglaId)
      .map((o) => `${o.fecha} ${o.estado}`);

  test('un solo pago cubre las N cuotas más antiguas, aunque estén fuera de la ventana', () => {
    const deuda = moto();
    p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 610000 * 3, cuotas: 3 });
    expect(estados(deuda.reglaId)).toEqual([
      '2026-12-05 PAGADA',
      '2027-01-05 PAGADA',
      '2027-02-05 PAGADA',
    ]);
    const detalle = p.deudas.obtenerDetalleDeuda(deuda.id);
    expect(detalle).toMatchObject({ saldo: 7320000, cuotasRestantes: 12 });
    expect(detalle.historial).toHaveLength(1);
    expect(disponible()).toBe(-1830000);
  });

  test('deshacerlo deja pendientes las N cuotas', () => {
    const deuda = moto();
    const pago = p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 1220000, cuotas: 2 });
    p.deudas.eliminarMovimientoDeuda(pago.id);
    expect(estados(deuda.reglaId)).toEqual(['2026-12-05 PENDIENTE', '2027-01-05 PENDIENTE']);
    expect(p.deudas.obtenerDetalleDeuda(deuda.id).saldo).toBe(9150000);
  });

  test('pagar todo el saldo la deja saldada y sin cuotas pendientes', () => {
    const deuda = moto();
    p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 9150000 });
    expect(p.deudas.obtenerDetalleDeuda(deuda.id)).toMatchObject({ estado: 'SALDADA', saldo: 0 });
    expect(estados(deuda.reglaId)).toEqual(['2026-12-05 PAGADA']);
  });

  test.each([0, 1.5, 16])('rechaza pagar %s cuotas', (cuotas) => {
    const deuda = moto();
    expect(
      codigoDe(() => p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 610000, cuotas })),
    ).toBe('DEUDA_INVALIDA');
  });
});
