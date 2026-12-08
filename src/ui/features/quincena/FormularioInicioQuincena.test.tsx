import { fireEvent, render, screen } from '@testing-library/react-native';

import { crearFecha } from '@/domain/value-objects/fecha';

import { FormularioInicioQuincena } from './FormularioInicioQuincena';

const preparacion = {
  pagoProgramado: crearFecha('2026-11-30'),
  fechasPosibles: [crearFecha('2026-11-29'), crearFecha('2026-11-30')],
};

test('empieza con la fecha elegida y lo que queda hoy', async () => {
  const onEmpezar = jest.fn();
  await render(
    <FormularioInicioQuincena
      preparacion={preparacion}
      onEmpezar={onEmpezar}
      onTodaviaNo={jest.fn()}
    />,
  );
  expect(screen.getByText('¿Ya te llegó la quincena del 30 nov?')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Empezar' })).toBeDisabled();
  await fireEvent.press(screen.getByText('Llegó el 29 nov'));
  await fireEvent.changeText(
    screen.getByLabelText('¿Cuánto te queda hoy en la cuenta del sueldo?'),
    '850000',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Empezar' }));
  expect(onEmpezar).toHaveBeenCalledWith({ fechaReal: '2026-11-29', saldoHoy: 850000 });

  await fireEvent.changeText(screen.getByLabelText('¿Y en efectivo? (opcional)'), '120000');
  await fireEvent.press(screen.getByRole('button', { name: 'Empezar' }));
  expect(onEmpezar).toHaveBeenLastCalledWith({
    fechaReal: '2026-11-29',
    saldoHoy: 850000,
    efectivoHoy: 120000,
  });
});

test('muestra el error del dominio', async () => {
  const { ErrorDominio } = jest.requireActual('@/domain/errors/error-dominio');
  await render(
    <FormularioInicioQuincena
      preparacion={preparacion}
      onEmpezar={() => {
        throw new ErrorDominio('MONTO_INVALIDO', 'El monto debe ser mayor que cero');
      }}
      onTodaviaNo={jest.fn()}
    />,
  );
  await fireEvent.changeText(
    screen.getByLabelText('¿Cuánto te queda hoy en la cuenta del sueldo?'),
    '5',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Empezar' }));
  expect(screen.getByText('El monto debe ser mayor que cero')).toBeTruthy();
});
