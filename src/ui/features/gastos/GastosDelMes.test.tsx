import { fireEvent, render, screen } from '@testing-library/react-native';

import type { DatosGastos } from '@/application/use-cases/consultas';
import { crearDinero } from '@/domain/value-objects/dinero';
import { crearFecha } from '@/domain/value-objects/fecha';

import { GastosDelMes } from './GastosDelMes';

const datos = (cambios: Partial<DatosGastos> = {}): DatosGastos => ({
  desde: crearFecha('2026-11-01'),
  hasta: crearFecha('2026-11-30'),
  total: crearDinero(400000),
  categorias: [
    { id: 'm', nombre: 'Mercado', icono: 'shopping-cart', total: crearDinero(300000) },
    { id: 't', nombre: 'Transporte', icono: 'fuel', total: crearDinero(100000) },
  ],
  anterior: crearFecha('2026-10-31'),
  siguiente: null,
  ...cambios,
});

test('muestra el mes, el total y cada categoría con su parte', async () => {
  await render(<GastosDelMes datos={datos()} onIrAMes={jest.fn()} />);
  expect(screen.getByText('Noviembre 2026')).toBeTruthy();
  expect(screen.getByText('$ 400.000')).toBeTruthy();
  expect(screen.getByText('Mercado')).toBeTruthy();
  expect(screen.getByText('75%')).toBeTruthy();
  expect(screen.getByText('25%')).toBeTruthy();
});

test('navega al mes anterior y no deja pasar del actual', async () => {
  const onIrAMes = jest.fn();
  await render(<GastosDelMes datos={datos()} onIrAMes={onIrAMes} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Mes anterior' }));
  expect(onIrAMes).toHaveBeenCalledWith('2026-10-31');
  expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeDisabled();
});

test('sin gastos muestra el estado vacío', async () => {
  await render(
    <GastosDelMes datos={datos({ total: crearDinero(0), categorias: [] })} onIrAMes={jest.fn()} />,
  );
  expect(screen.getByText('Sin gastos este mes')).toBeTruthy();
});
