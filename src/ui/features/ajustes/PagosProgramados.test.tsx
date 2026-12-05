import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Categoria } from '@/domain/entities/categoria';
import { crearMonto } from '@/domain/value-objects/dinero';

import { PagosProgramados } from './PagosProgramados';

const cat = (id: string, nombre: string): Categoria => ({
  id,
  nombre,
  tipo: 'GASTO',
  icono: '',
  orden: 0,
  archivada: false,
});
const categorias = [cat('ocio', 'Ocio'), cat('servicios', 'Servicios')];

test('crea un pago mensual con Servicios por defecto', async () => {
  const onCrear = jest.fn();
  await render(
    <PagosProgramados pagos={[]} categorias={categorias} onCrear={onCrear} onQuitar={jest.fn()} />,
  );
  const agregar = screen.getByRole('button', { name: 'Agregar pago' });
  expect(agregar).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Internet');
  await fireEvent.changeText(screen.getByLabelText('Valor'), '95000');
  await fireEvent.changeText(screen.getByLabelText('Día del mes'), '28');
  await fireEvent.press(agregar);
  expect(onCrear).toHaveBeenCalledWith({
    nombre: 'Internet',
    monto: 95000,
    dia: 28,
    categoriaId: 'servicios',
  });
  expect(screen.getByText('Listo. Aparecerá en el calendario de tu quincena.')).toBeTruthy();
});

test('lista los pagos y permite quitarlos', async () => {
  const onQuitar = jest.fn();
  const pago = {
    id: 'r',
    nombre: 'Netflix',
    monto: crearMonto(38900),
    dia: 'ULTIMO' as const,
    categoria: 'Ocio',
  };
  await render(
    <PagosProgramados
      pagos={[pago]}
      categorias={categorias}
      onCrear={jest.fn()}
      onQuitar={onQuitar}
    />,
  );
  expect(screen.getByText('Fin de mes · Ocio · toca para quitar')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /Netflix/ }));
  expect(onQuitar).toHaveBeenCalledWith(pago);
});
