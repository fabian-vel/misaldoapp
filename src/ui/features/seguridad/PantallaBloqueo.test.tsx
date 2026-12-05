import { fireEvent, render, screen } from '@testing-library/react-native';

import { PantallaBloqueo } from './PantallaBloqueo';

test('desbloquea al tocar el botón', async () => {
  const onDesbloquear = jest.fn();
  await render(<PantallaBloqueo onDesbloquear={onDesbloquear} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Desbloquear' }));
  expect(onDesbloquear).toHaveBeenCalled();
});
