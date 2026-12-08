import { fireEvent, render, screen } from '@testing-library/react-native';

import { BorrarDatos } from './BorrarDatos';

test('solo borra después de escribir BORRAR', async () => {
  const onBorrar = jest.fn();
  const onExportar = jest.fn();
  await render(<BorrarDatos onBorrar={onBorrar} onExportar={onExportar} onCancelar={jest.fn()} />);

  await fireEvent.press(screen.getByRole('button', { name: 'Borrar todo' }));
  expect(onBorrar).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByRole('button', { name: 'Exportar backup primero' }));
  expect(onExportar).toHaveBeenCalled();

  await fireEvent.changeText(screen.getByLabelText('Escribe BORRAR para confirmar'), 'borrar');
  await fireEvent.press(screen.getByRole('button', { name: 'Borrar todo' }));
  expect(onBorrar).toHaveBeenCalled();
});
