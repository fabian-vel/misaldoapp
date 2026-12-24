/** @jest-environment node */
import { saldoCuenta } from '../../domain/services/saldos';
import { crearConsultas } from './consultas';
import { crearCasosCuentas } from './cuentas';
import { crearDeudasEnEntorno } from './deudas-prueba';
import { codigoDe } from './entorno-prueba';
import { crearCasosMovimientos } from './movimientos';
import { crearCasosPagosProgramados } from './pagos-programados';
import { crearCasosQuincena } from './quincena';

let p: ReturnType<typeof crearDeudasEnEntorno>;
let pagos: ReturnType<typeof crearCasosPagosProgramados>;
let consultas: ReturnType<typeof crearConsultas>;

beforeEach(() => {
  p = crearDeudasEnEntorno('2026-11-22');
  pagos = crearCasosPagosProgramados(p.entorno.dependencias);
  consultas = crearConsultas(p.entorno.dependencias);
});
afterEach(() => p.entorno.cerrar());

const disponible = () =>
  saldoCuenta(p.entorno.repos.cuentas.obtenerBolsa(), p.entorno.repos.movimientos.listar());
const netflix = () =>
  pagos.crearPagoProgramado({
    nombre: 'Netflix',
    monto: 38900,
    dia: 25,
    categoriaId: 'cat-gasto-servicios',
  });
const pendienteDe = (reglaId: string) => {
  const o = p.entorno.repos.ocurrencias.listarPendientes().find((x) => x.reglaId === reglaId);
  if (!o) throw new Error('sin pendiente');
  return o;
};

test('crea el pago mensual, lo lista y aparece en el calendario y en "te quedaría"', () => {
  const regla = netflix();
  expect(pagos.listarPagosProgramados()).toEqual([
    { id: regla.id, nombre: 'Netflix', monto: 38900, dia: 25, categoria: 'Servicios' },
  ]);
  const quincena = consultas.obtenerQuincena();
  expect(quincena.calendario.map((c) => [c.nombre, c.fecha, c.pagada])).toEqual([
    ['Netflix', '2026-11-25', false],
  ]);
  expect(quincena.resumen.pendientes).toBe(38900);
});

test('marcarlo pagado registra el gasto y lo tacha; desmarcarlo lo deshace', () => {
  const regla = netflix();
  const ocurrencia = pendienteDe(regla.id);

  const gasto = pagos.marcarOcurrenciaPagada(ocurrencia.id);
  expect(gasto).toMatchObject({ tipo: 'GASTO', monto: 38900, categoriaId: 'cat-gasto-servicios' });
  expect(disponible()).toBe(-38900);
  let quincena = consultas.obtenerQuincena();
  expect(quincena.calendario.map((c) => c.pagada)).toEqual([true]);
  expect(quincena.resumen.pendientes).toBe(0);

  pagos.desmarcarOcurrencia(ocurrencia.id);
  expect(disponible()).toBe(0);
  quincena = consultas.obtenerQuincena();
  expect(quincena.calendario.map((c) => c.pagada)).toEqual([false]);
  expect(p.entorno.repos.movimientos.listar()).toHaveLength(0);
});

test('marcar la cuota de una deuda baja la deuda y la quincena', () => {
  const deuda = p.deudas.crearDeuda({
    nombre: 'Visa',
    tipo: 'TARJETA_CREDITO',
    saldoActual: 2150000,
    cuota: 420000,
    diaPago: 23,
  });
  const cuota = pendienteDe(deuda.reglaId ?? '');
  pagos.marcarOcurrenciaPagada(cuota.id);
  expect(p.deudas.obtenerDetalleDeuda(deuda.id).saldo).toBe(1730000);
  expect(disponible()).toBe(-420000);

  pagos.desmarcarOcurrencia(cuota.id);
  expect(p.deudas.obtenerDetalleDeuda(deuda.id).saldo).toBe(2150000);
  expect(disponible()).toBe(0);
});

describe('pagar desde otra cuenta', () => {
  const crearCuenta = (nombre: string, tipo: 'BILLETERA' | 'EFECTIVO') =>
    crearCasosCuentas(p.entorno.dependencias).crearCuenta({ nombre, tipo, saldoInicial: 100000 });
  const saldoDe = (id: string) =>
    consultas.obtenerCuentas().cuentas.find((c) => c.id === id)?.saldo;
  const disponibleQuincena = () => consultas.obtenerQuincena().resumen.disponible;

  test('desde una billetera fuera de la quincena no baja el disponible', () => {
    const nequi = crearCuenta('Nequi', 'BILLETERA');
    const regla = netflix();
    const gasto = pagos.marcarOcurrenciaPagada(pendienteDe(regla.id).id, undefined, nequi.id);
    expect(gasto.cuentaId).toBe(nequi.id);
    expect(saldoDe(nequi.id)).toBe(61100);
    expect(disponibleQuincena()).toBe(0);
    expect(consultas.obtenerQuincena().calendario.map((c) => c.pagada)).toEqual([true]);
  });

  test('desde el efectivo de la quincena sí baja el disponible', () => {
    const regla = netflix();
    pagos.marcarOcurrenciaPagada(pendienteDe(regla.id).id, undefined, 'cuenta-efectivo');
    expect(disponibleQuincena()).toBe(-38900);
    expect(disponible()).toBe(0);
  });

  test('la cuota de una deuda baja la deuda y la cuenta elegida', () => {
    const nequi = crearCuenta('Nequi', 'BILLETERA');
    const deuda = p.deudas.crearDeuda({
      nombre: 'Nevera',
      tipo: 'PRESTAMO',
      saldoActual: 500000,
      cuota: 100000,
      diaPago: 23,
    });
    pagos.marcarOcurrenciaPagada(pendienteDe(deuda.reglaId ?? '').id, undefined, nequi.id);
    expect(p.deudas.obtenerDetalleDeuda(deuda.id).saldo).toBe(400000);
    expect(saldoDe(nequi.id)).toBe(0);
    expect(disponibleQuincena()).toBe(0);
  });

  test('ofrece las cuentas con la bolsa primero y la del pago por defecto', () => {
    crearCuenta('Nequi', 'BILLETERA');
    netflix();
    const datos = consultas.obtenerQuincena();
    expect(datos.cuentas[0].id).toBe('cuenta-quincena');
    expect(datos.cuentas.map((c) => c.nombre)).toContain('Nequi');
    expect(datos.calendario[0].cuentaId).toBe('cuenta-quincena');
  });

  test('rechaza una cuenta que no existe', () => {
    const regla = netflix();
    expect(
      codigoDe(() => pagos.marcarOcurrenciaPagada(pendienteDe(regla.id).id, undefined, 'x')),
    ).not.toBe('SIN_ERROR');
    expect(pendienteDe(regla.id).estado).toBe('PENDIENTE');
  });
});

test('se paga por el valor real (o tarde) sin cambiar los pagos siguientes', () => {
  const regla = netflix();
  const ocurrencia = pendienteDe(regla.id);
  p.entorno.irA('2026-11-28');
  const gasto = pagos.marcarOcurrenciaPagada(ocurrencia.id, 45200);
  expect(gasto).toMatchObject({ monto: 45200, fecha: '2026-11-28' });
  expect(disponible()).toBe(-45200);
  expect(p.entorno.repos.ocurrencias.obtener(ocurrencia.id)?.monto).toBe(45200);
  const siguientes = p.entorno.repos.ocurrencias
    .listarPendientes()
    .filter((o) => o.reglaId === regla.id);
  expect(siguientes.length).toBeGreaterThan(0);
  expect(siguientes.every((o) => o.monto === 38900)).toBe(true);
  expect(codigoDe(() => pagos.marcarOcurrenciaPagada(pendienteDe(regla.id).id, 0))).toBe(
    'MONTO_INVALIDO',
  );
});

test('desactivarlo quita las pendientes pero conserva lo pagado', () => {
  const regla = netflix();
  pagos.marcarOcurrenciaPagada(pendienteDe(regla.id).id);
  pagos.desactivarPagoProgramado(regla.id);
  expect(pagos.listarPagosProgramados()).toEqual([]);
  expect(p.entorno.repos.ocurrencias.listarPendientes()).toEqual([]);
  expect(disponible()).toBe(-38900);
});

test('rechaza datos inválidos y no deja marcar el sueldo', () => {
  expect(
    codigoDe(() =>
      pagos.crearPagoProgramado({ nombre: ' ', monto: 1, dia: 5, categoriaId: 'cat-gasto-ocio' }),
    ),
  ).toBe('REGLA_INVALIDA');
  expect(
    codigoDe(() =>
      pagos.crearPagoProgramado({ nombre: 'X', monto: 1, dia: 0, categoriaId: 'cat-gasto-ocio' }),
    ),
  ).toBe('REGLA_INVALIDA');
  expect(
    codigoDe(() =>
      pagos.crearPagoProgramado({ nombre: 'X', monto: 0, dia: 5, categoriaId: 'cat-gasto-ocio' }),
    ),
  ).toBe('MONTO_INVALIDO');
  expect(
    codigoDe(() =>
      pagos.crearPagoProgramado({ nombre: 'X', monto: 1, dia: 5, categoriaId: 'cat-ingreso-bono' }),
    ),
  ).toBe('CATEGORIA_INVALIDA');

  crearCasosQuincena(p.entorno.dependencias).configurarSueldo({
    medioPago: 'DEBITO',
    montoQuincena: 1000,
    montoFinDeMes: 1000,
  });
  const sueldo = p.entorno.repos.ocurrencias.listarPendientes()[0];
  expect(codigoDe(() => pagos.marcarOcurrenciaPagada(sueldo.id))).toBe('OCURRENCIA_INVALIDA');
  expect(codigoDe(() => pagos.desmarcarOcurrencia('x'))).toBe('OCURRENCIA_NO_ENCONTRADA');
});

test('no se puede marcar dos veces', () => {
  const regla = netflix();
  const ocurrencia = pendienteDe(regla.id);
  pagos.marcarOcurrenciaPagada(ocurrencia.id);
  expect(codigoDe(() => pagos.marcarOcurrenciaPagada(ocurrencia.id))).toBe('OCURRENCIA_INVALIDA');
  expect(p.entorno.repos.movimientos.listar()).toHaveLength(1);
});

test('un pago se puede marcar antes de su fecha y queda con la fecha de hoy', () => {
  const regla = pagos.crearPagoProgramado({
    nombre: 'Plan tigo',
    monto: 53000,
    dia: 20,
    categoriaId: 'cat-gasto-servicios',
  });
  const futura = p.entorno.repos.ocurrencias
    .listarPendientes()
    .find((o) => o.reglaId === regla.id && o.fecha > p.entorno.dependencias.reloj.hoy());
  if (!futura) throw new Error('sin pago futuro');
  const movimiento = pagos.marcarOcurrenciaPagada(futura.id);
  expect(movimiento.fecha).toBe(p.entorno.dependencias.reloj.hoy());
  expect(p.entorno.repos.ocurrencias.obtener(futura.id)?.estado).toBe('PAGADA');
});

describe('borrar el movimiento desde la lista', () => {
  const movimientos = () => crearCasosMovimientos(p.entorno.dependencias);

  test('un pago programado vuelve a quedar pendiente', () => {
    const regla = netflix();
    const ocurrencia = pendienteDe(regla.id);
    const gasto = pagos.marcarOcurrenciaPagada(ocurrencia.id);
    movimientos().eliminarMovimiento(gasto.id);
    expect(disponible()).toBe(0);
    expect(p.entorno.repos.ocurrencias.obtener(ocurrencia.id)).toMatchObject({
      estado: 'PENDIENTE',
      movimientoId: null,
    });
  });

  test('un pago de deuda usa el deshacer de la deuda', () => {
    const deuda = p.deudas.crearDeuda({
      nombre: 'Moto',
      tipo: 'PRESTAMO',
      saldoActual: 300000,
      cuota: 100000,
      diaPago: 25,
    });
    const pago = p.deudas.registrarPagoDeuda({ deudaId: deuda.id, monto: 100000 });
    movimientos().eliminarMovimiento(pago.id);
    expect(p.deudas.obtenerDetalleDeuda(deuda.id).saldo).toBe(300000);
    expect(disponible()).toBe(0);
    expect(p.entorno.repos.ocurrencias.listarPendientes().map((o) => o.fecha)).toContain(
      '2026-11-25',
    );
  });
});
