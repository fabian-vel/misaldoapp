import { fireEvent, render, screen } from '@testing-library/react-native';

import { EmptyState } from './EmptyState';

test('muestra título y descripción', async () => {
  await render(<EmptyState titulo="Sin deudas" descripcion="Agrega la primera" />);

  expect(screen.getByText('Sin deudas')).toBeTruthy();
  expect(screen.getByText('Agrega la primera')).toBeTruthy();
});

test('ofrece el primer paso', async () => {
  const onPress = jest.fn();
  await render(
    <EmptyState titulo="Hola" descripcion="Empieza" accion={{ etiqueta: 'Configurar', onPress }} />,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Configurar' }));
  expect(onPress).toHaveBeenCalled();
});
