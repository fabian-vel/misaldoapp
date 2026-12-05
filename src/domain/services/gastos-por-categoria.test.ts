import type { TipoMovimiento } from '../entities/movimiento';
import { crearDinero } from '../value-objects/dinero';
import { crearFecha } from '../value-objects/fecha';
import { gastosPorCategoria } from './gastos-por-categoria';

const mov = (tipo: TipoMovimiento, monto: number, fecha: string, categoriaId: string | null) => ({
  tipo,
  monto: crearDinero(monto),
  fecha: crearFecha(fecha),
  categoriaId,
});
const desde = crearFecha('2026-11-01');
const hasta = crearFecha('2026-11-30');

test('suma gastos y compras a crédito del mes, de mayor a menor', () => {
  const resultado = gastosPorCategoria(
    [
      mov('GASTO', 20000, '2026-11-01', 'transporte'),
      mov('GASTO', 150000, '2026-11-30', 'mercado'),
      mov('COMPRA_CREDITO', 80000, '2026-11-10', 'mercado'),
      mov('GASTO', 30000, '2026-11-15', null),
    ],
    desde,
    hasta,
  );
  expect(resultado).toEqual([
    { categoriaId: 'mercado', total: 230000 },
    { categoriaId: null, total: 30000 },
    { categoriaId: 'transporte', total: 20000 },
  ]);
});

test('ignora otros meses, pagos de deuda, descuentos, ingresos y transferencias', () => {
  const resultado = gastosPorCategoria(
    [
      mov('GASTO', 10000, '2026-10-31', 'ocio'),
      mov('GASTO', 10000, '2026-12-01', 'ocio'),
      mov('PAGO_DEUDA', 420000, '2026-11-25', null),
      mov('DESCUENTO', 50000, '2026-11-15', 'libranza'),
      mov('INGRESO', 3000000, '2026-11-15', 'sueldo'),
      mov('TRANSFERENCIA', 100000, '2026-11-16', null),
    ],
    desde,
    hasta,
  );
  expect(resultado).toEqual([]);
});
