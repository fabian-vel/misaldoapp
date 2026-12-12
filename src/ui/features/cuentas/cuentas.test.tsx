import { fireEvent, render, screen } from '@testing-library/react-native';

import type { CuentaConSaldo } from '@/application/use-cases/consultas';
import { crearDinero } from '@/domain/value-objects/dinero';
import { crearFecha } from '@/domain/value-objects/fecha';

import { FormularioTransferencia } from './FormularioTransferencia';
import { ListaCuentas } from './ListaCuentas';

const cuentas: CuentaConSaldo[] = [
  { id: 'q', nombre: 'Quincena', tipo: 'QUINCENA', enQuincena: true, saldo: crearDinero(500000) },
  { id: 'n', nombre: 'Nequi', tipo: 'BILLETERA', enQuincena: false, saldo: crearDinero(20000) },
  { id: 'a', nombre: 'Ahorros', tipo: 'AHORRO', enQuincena: false, saldo: crearDinero(0) },
];

const hoy = crearFecha('2026-12-08');

const escribir = async (digitos: string) => {
  for (const d of digitos) await fireEvent.press(screen.getByRole('button', { name: d }));
};

describe('FormularioTransferencia', () => {
  test('pasa desde la quincena a la primera cuenta por defecto', async () => {
    const onTransferir = jest.fn();
    await render(
      <FormularioTransferencia
        cuentas={cuentas}
        hoy={hoy}
        fechaMinima={crearFecha('2026-11-30')}
        onTransferir={onTransferir}
        onCerrar={jest.fn()}
      />,
    );
    await escribir('2');
    await fireEvent.press(screen.getByRole('button', { name: '000' }));
    expect(screen.getByText('Quedarían $ 498.000 en Quincena')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Pasar a Nequi' }));
    expect(onTransferir).toHaveBeenCalledWith({
      monto: 2000,
      cuentaOrigenId: 'q',
      cuentaDestinoId: 'n',
      fecha: '2026-12-08',
    });
  });

  test('deja elegir otra fecha de la quincena abierta', async () => {
    const onTransferir = jest.fn();
    await render(
      <FormularioTransferencia
        cuentas={cuentas}
        hoy={hoy}
        fechaMinima={crearFecha('2026-11-30')}
        onTransferir={onTransferir}
        onCerrar={jest.fn()}
      />,
    );
    await escribir('5');
    await fireEvent.press(screen.getByRole('button', { name: 'Hoy · cambiar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ayer' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Pasar a Nequi' }));
    expect(onTransferir).toHaveBeenCalledWith(expect.objectContaining({ fecha: '2026-12-07' }));
  });

  test('no deja pasar más de lo disponible desde la quincena', async () => {
    await render(
      <FormularioTransferencia
        cuentas={cuentas}
        hoy={hoy}
        fechaMinima={hoy}
        onTransferir={jest.fn()}
        onCerrar={jest.fn()}
      />,
    );
    await escribir('600');
    await fireEvent.press(screen.getByRole('button', { name: '000' }));
    expect(screen.getByText('Supera lo disponible')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pasar a Nequi' })).toBeDisabled();
  });

  test('"Todo el disponible" llena el saldo y se puede cambiar el destino', async () => {
    const onTransferir = jest.fn();
    await render(
      <FormularioTransferencia
        cuentas={cuentas}
        hoy={hoy}
        fechaMinima={crearFecha('2026-11-30')}
        onTransferir={onTransferir}
        onCerrar={jest.fn()}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Todo el disponible' }));
    await fireEvent.press(screen.getAllByRole('button', { name: 'Ahorros' })[1]);
    await fireEvent.press(screen.getByRole('button', { name: 'Pasar a Ahorros' }));
    expect(onTransferir).toHaveBeenCalledWith({
      monto: 500000,
      cuentaOrigenId: 'q',
      cuentaDestinoId: 'a',
      fecha: '2026-12-08',
    });
  });

  test('sin otra cuenta pide crearla', async () => {
    await render(
      <FormularioTransferencia
        cuentas={cuentas.slice(0, 1)}
        hoy={hoy}
        fechaMinima={hoy}
        onTransferir={jest.fn()}
        onCerrar={jest.fn()}
      />,
    );
    expect(screen.getByText('Necesitas otra cuenta')).toBeTruthy();
  });
});

test('ListaCuentas muestra el total y crea una cuenta', async () => {
  const onCrear = jest.fn();
  await render(
    <ListaCuentas
      total={crearDinero(520000)}
      cuentas={cuentas}
      onCrear={onCrear}
      onTransferir={jest.fn()}
      onEditar={jest.fn()}
    />,
  );
  expect(screen.getByText('$ 520.000')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Agregar cuenta o billetera' }));
  await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Daviplata');
  await fireEvent.press(screen.getByRole('radio', { name: 'Ahorro' }));
  await fireEvent.changeText(screen.getByLabelText('Saldo actual'), '15000');
  await fireEvent.press(screen.getByRole('radio', { name: 'Sí' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));
  expect(onCrear).toHaveBeenCalledWith({
    nombre: 'Daviplata',
    tipo: 'AHORRO',
    saldoInicial: 15000,
    enQuincena: true,
  });
});

test('ListaCuentas cambia el saldo de hoy de una billetera', async () => {
  const onEditar = jest.fn();
  await render(
    <ListaCuentas
      total={crearDinero(520000)}
      cuentas={cuentas}
      onCrear={jest.fn()}
      onTransferir={jest.fn()}
      onEditar={onEditar}
    />,
  );
  await fireEvent.press(screen.getByRole('button', { name: /Nequi/ }));
  expect(screen.getByDisplayValue('$ 20.000')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('¿Cuánto tienes de verdad hoy?'), '5000');
  expect(screen.getByText('Faltan $ 15.000: quedará como gasto "Descuadre" de hoy.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
  expect(onEditar).toHaveBeenCalledWith('n', { nombre: 'Nequi', saldoReal: 5000 });
});

test('ListaCuentas renombra la bolsa de la quincena al tocarla', async () => {
  const onEditar = jest.fn();
  await render(
    <ListaCuentas
      total={crearDinero(520000)}
      cuentas={cuentas}
      onCrear={jest.fn()}
      onTransferir={jest.fn()}
      onEditar={onEditar}
    />,
  );
  await fireEvent.press(screen.getByRole('button', { name: /Quincena/ }));
  await fireEvent.changeText(screen.getByLabelText('Nuevo nombre'), 'Débito Bancolombia');
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
  expect(onEditar).toHaveBeenCalledWith('q', { nombre: 'Débito Bancolombia' });
  expect(screen.queryByLabelText('Nuevo nombre')).toBeNull();
});
