import { fireEvent, render, screen } from '@testing-library/react-native';

import type { DatosMovimientos, MovimientoListado } from '@/application/use-cases/consultas';
import { crearDinero } from '@/domain/value-objects/dinero';
import { crearFecha, type Fecha } from '@/domain/value-objects/fecha';

import { MovimientosVista } from './MovimientosVista';

const mov = (
  id: string,
  fecha: string,
  tipo: MovimientoListado['tipo'],
  titulo: string,
  monto: number,
  cuentaIds: string[],
): MovimientoListado => ({
  id,
  tipo,
  titulo,
  cuenta: 'Efectivo',
  icono: '',
  fecha: crearFecha(fecha),
  monto: crearDinero(monto),
  nota: null,
  creadoEn: `${fecha}T23:52:00.000Z`,
  cuentaIds,
});

const rango = (desde: string, hasta: string) => ({
  desde: crearFecha(desde) as Fecha,
  hasta: crearFecha(hasta) as Fecha,
});

const datos: DatosMovimientos = {
  hoy: crearFecha('2026-12-12'),
  movimientos: [
    mov('1', '2026-12-11', 'INGRESO', 'Otro', 30000, ['e']),
    mov('2', '2026-12-11', 'GASTO', 'Comida', 12500, ['e']),
    mov('3', '2026-11-20', 'GASTO', 'Mercado', 80000, ['q']),
  ],
  cuentas: [
    { id: 'q', nombre: 'Quincena' },
    { id: 'e', nombre: 'Efectivo' },
  ],
  periodos: {
    quincena: rango('2026-11-30', '2026-12-14'),
    anterior: rango('2026-11-15', '2026-11-29'),
    mes: rango('2026-12-01', '2026-12-31'),
  },
};

test('muestra la quincena con la hora de registro y filtra por tipo y periodo', async () => {
  const onMovimiento = jest.fn();
  await render(<MovimientosVista datos={datos} onMovimiento={onMovimiento} />);
  expect(screen.getByText('2 movimientos')).toBeTruthy();
  expect(screen.getByText('Viernes, 11 dic')).toBeTruthy();
  expect(screen.getAllByText('Efectivo · 6:52 p. m.')).toHaveLength(2);
  expect(screen.queryByText('Mercado')).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Gastos' }));
  expect(screen.getByText('1 movimiento')).toBeTruthy();
  expect(screen.getByText('$ 12.500')).toBeTruthy();

  await fireEvent.press(screen.getByRole('radio', { name: 'Todo' }));
  expect(screen.getByText('Mercado')).toBeTruthy();

  await fireEvent.press(screen.getByText('Comida'));
  expect(onMovimiento).toHaveBeenCalledWith(expect.objectContaining({ id: '2' }));
});
