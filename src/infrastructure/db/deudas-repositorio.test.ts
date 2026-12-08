/** @jest-environment node */
import { crearEntorno } from '../../application/use-cases/entorno-prueba';
import type { Deuda } from '../../domain/entities/deuda';
import type { Movimiento } from '../../domain/entities/movimiento';
import { crearDinero, crearMonto } from '../../domain/value-objects/dinero';
import { crearFecha } from '../../domain/value-objects/fecha';

let entorno: ReturnType<typeof crearEntorno>;
beforeEach(() => {
  entorno = crearEntorno('2026-11-22');
});
afterEach(() => entorno.cerrar());

const deuda = (id: string, cambios: Partial<Deuda> = {}): Deuda => ({
  id,
  nombre: `Deuda ${id}`,
  acreedor: null,
  tipo: 'PRESTAMO',
  montoInicial: crearDinero(1000000),
  saldoAlRegistrar: crearDinero(800000),
  cuota: crearMonto(100000),
  fechaInicio: crearFecha('2026-11-01'),
  reglaId: null,
  estado: 'ACTIVA',
  refinanciadaEn: null,
  archivada: false,
  cupo: null,
  diaCorte: null,
  creadoEn: `2026-11-0${id.length}T00:00:00.000Z`,
  actualizadoEn: 'x',
  ...cambios,
});

const pago = (id: string, deudaId: string, fecha: string): Movimiento => ({
  id,
  tipo: 'PAGO_DEUDA',
  monto: crearMonto(100000),
  fecha: crearFecha(fecha),
  cuentaId: 'cuenta-quincena',
  cuentaDestinoId: null,
  categoriaId: null,
  deudaId,
  ocurrenciaId: null,
  nota: null,
  medioPago: 'TRANSFERENCIA',
  creadoEn: 'x',
  actualizadoEn: 'x',
});

test('guarda, actualiza y lista deudas con sus montos', () => {
  entorno.repos.deudas.guardar(deuda('a'));
  entorno.repos.deudas.guardar(deuda('bb', { tipo: 'TARJETA_CREDITO', cuota: null }));
  entorno.repos.deudas.guardar({ ...deuda('a'), estado: 'SALDADA' });

  expect(entorno.repos.deudas.obtener('a')).toEqual({ ...deuda('a'), estado: 'SALDADA' });
  expect(entorno.repos.deudas.listar().map((d) => [d.id, d.cuota])).toEqual([
    ['a', 100000],
    ['bb', null],
  ]);
  expect(entorno.repos.deudas.obtener('x')).toBeNull();
});

test('lista los movimientos de una deuda en orden de fecha', () => {
  entorno.repos.deudas.guardar(deuda('a'));
  entorno.repos.deudas.guardar(deuda('bb'));
  entorno.repos.movimientos.guardar(pago('p2', 'a', '2026-11-05'));
  entorno.repos.movimientos.guardar(pago('p1', 'a', '2026-10-05'));
  entorno.repos.movimientos.guardar(pago('otra', 'bb', '2026-10-01'));
  expect(entorno.repos.movimientos.listarPorDeuda('a').map((m) => m.id)).toEqual(['p1', 'p2']);
});

test('la base rechaza un pago a una deuda inexistente', () => {
  expect(() => entorno.repos.movimientos.guardar(pago('p', 'no-existe', '2026-11-05'))).toThrow(
    /FOREIGN KEY/,
  );
});

test('elimina una ocurrencia', () => {
  entorno.repos.reglas.guardar({
    id: 'r',
    nombre: 'Cuota',
    tipoMovimiento: 'PAGO_DEUDA',
    monto: crearMonto(100000),
    cuentaId: 'cuenta-quincena',
    categoriaId: null,
    deudaId: null,
    fechas: { frecuencia: 'MENSUAL', dia: 5, fechaInicio: crearFecha('2026-11-01') },
    esSueldo: false,
    recordatorioActivo: true,
    recordatorioDiasAntes: 1,
    recordatorioHora: '08:00',
    activa: true,
    creadoEn: 'x',
    actualizadoEn: 'x',
  });
  entorno.repos.ocurrencias.insertarNuevas([
    {
      id: 'o',
      reglaId: 'r',
      fecha: crearFecha('2026-12-05'),
      monto: crearMonto(100000),
      estado: 'PENDIENTE',
      movimientoId: null,
    },
  ]);
  entorno.repos.ocurrencias.eliminar('o');
  expect(entorno.repos.ocurrencias.obtener('o')).toBeNull();
});

test('guarda la refinanciación y el archivo, y elimina una deuda', () => {
  const refinanciada = deuda('a', { refinanciadaEn: crearFecha('2026-11-20'), archivada: true });
  entorno.repos.deudas.guardar(refinanciada);
  expect(entorno.repos.deudas.obtener('a')).toEqual(refinanciada);
  entorno.repos.deudas.eliminar('a');
  expect(entorno.repos.deudas.obtener('a')).toBeNull();
});
