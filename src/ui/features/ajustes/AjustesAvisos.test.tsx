import { fireEvent, render, screen } from '@testing-library/react-native';

import { formatearHora } from '@/ui/formato';

import { AjustesAvisos } from './AjustesAvisos';

test.each([
  ['06:00', '6:00 a. m.'],
  ['08:30', '8:30 a. m.'],
  ['12:00', '12:00 m.'],
  ['18:00', '6:00 p. m.'],
  ['00:15', '12:15 a. m.'],
])('%s se muestra como %s', (hora, texto) => {
  expect(formatearHora(hora)).toBe(texto);
});

test('con permiso deja elegir la hora', async () => {
  const onHora = jest.fn();
  await render(<AjustesAvisos hora="08:00" permiso onHora={onHora} onActivar={jest.fn()} />);
  expect(screen.getByText('Te avisamos a las 8:00 a. m.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: '6:00 p. m.' }));
  expect(onHora).toHaveBeenCalledWith('18:00');
});

test('sin permiso ofrece activarlos', async () => {
  const onActivar = jest.fn();
  await render(
    <AjustesAvisos hora="08:00" permiso={false} onHora={jest.fn()} onActivar={onActivar} />,
  );
  expect(screen.getByText('Desactivados: no te llegarán recordatorios')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Activar avisos' }));
  expect(onActivar).toHaveBeenCalled();
});
