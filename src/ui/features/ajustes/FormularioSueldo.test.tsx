import { fireEvent, render, screen } from '@testing-library/react-native';

import { ErrorDominio } from '@/domain/errors/error-dominio';
import { crearMonto } from '@/domain/value-objects/dinero';
import { crearFecha } from '@/domain/value-objects/fecha';

import { FormularioSueldo } from './FormularioSueldo';

const vacia = {
  montoQuincena: null,
  montoFinDeMes: null,
  medioPago: null,
  nombreBolsa: 'Quincena',
  proximos: [],
};

test('solo guarda con ambos montos y el medio elegido', async () => {
  const onGuardar = jest.fn();
  await render(<FormularioSueldo configuracion={vacia} onGuardar={onGuardar} />);

  const guardar = screen.getByRole('button', { name: 'Guardar' });
  expect(guardar).toBeDisabled();

  await fireEvent.changeText(screen.getByLabelText('Quincena del 15'), '$ 3.000.000');
  await fireEvent.changeText(screen.getByLabelText('Quincena de fin de mes'), '3200000');
  expect(screen.getByDisplayValue('$ 3.000.000')).toBeTruthy();
  expect(guardar).toBeDisabled();

  await fireEvent.press(screen.getByRole('button', { name: 'Cuenta bancaria' }));
  await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Débito Bancolombia');
  await fireEvent.press(guardar);
  expect(onGuardar).toHaveBeenCalledWith({
    montoQuincena: 3000000,
    montoFinDeMes: 3200000,
    medioPago: 'DEBITO',
    nombreBolsa: 'Débito Bancolombia',
  });
  expect(screen.getByText('Guardado. Tus próximas quincenas quedaron programadas.')).toBeTruthy();
  expect(screen.queryByDisplayValue('$ 3.000.000')).toBeNull();
  expect(screen.queryByDisplayValue('$ 3.200.000')).toBeNull();
  expect(guardar).toBeDisabled();
});

test('ignora letras y ceros iniciales', async () => {
  await render(<FormularioSueldo configuracion={vacia} onGuardar={jest.fn()} />);
  await fireEvent.changeText(screen.getByLabelText('Quincena del 15'), '00abc12');
  expect(screen.getByDisplayValue('$ 12')).toBeTruthy();
});

test('muestra el error del dominio sin perder lo escrito', async () => {
  const onGuardar = jest.fn(() => {
    throw new ErrorDominio('MONTO_INVALIDO', 'El monto debe ser mayor que cero');
  });
  await render(<FormularioSueldo configuracion={vacia} onGuardar={onGuardar} />);
  await fireEvent.changeText(screen.getByLabelText('Quincena del 15'), '5');
  await fireEvent.changeText(screen.getByLabelText('Quincena de fin de mes'), '7');
  await fireEvent.press(screen.getByRole('button', { name: 'Efectivo' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
  expect(screen.getByText('El monto debe ser mayor que cero')).toBeTruthy();
  expect(screen.getByDisplayValue('$ 5')).toBeTruthy();
});

test('abre con los montos vacíos, conserva el medio y lista las próximas quincenas', async () => {
  await render(
    <FormularioSueldo
      configuracion={{
        montoQuincena: crearMonto(3000000),
        montoFinDeMes: crearMonto(3200000),
        medioPago: 'BILLETERA',
        nombreBolsa: 'Nequi',
        proximos: [{ id: 'o1', fecha: crearFecha('2026-11-30'), monto: crearMonto(3200000) }],
      }}
      onGuardar={jest.fn()}
    />,
  );
  expect(screen.queryByDisplayValue('$ 3.000.000')).toBeNull();
  expect(screen.getByRole('button', { name: 'Billetera digital' })).toBeSelected();
  expect(screen.getByDisplayValue('Nequi')).toBeTruthy();
  expect(screen.getByText('30 nov')).toBeTruthy();
  expect(screen.getByText('+ $ 3.200.000')).toBeTruthy();
});
