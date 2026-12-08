import { fireEvent, render, screen } from '@testing-library/react-native';

import type { OpcionesRegistro } from '@/application/use-cases/consultas';
import type { Categoria, TipoCategoria } from '@/domain/entities/categoria';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { crearDinero, crearMonto } from '@/domain/value-objects/dinero';
import { crearFecha } from '@/domain/value-objects/fecha';

import { FormularioRegistro } from './FormularioRegistro';

const cat = (id: string, nombre: string, tipo: TipoCategoria): Categoria => ({
  id,
  nombre,
  tipo,
  icono: '',
  orden: 0,
  archivada: false,
});

const opciones: OpcionesRegistro = {
  hoy: crearFecha('2026-11-22'),
  fechaMinima: crearFecha('2026-11-15'),
  cuentas: [
    { id: 'cuenta-quincena', nombre: 'Quincena', tipo: 'QUINCENA', enQuincena: true },
    { id: 'nequi', nombre: 'Nequi', tipo: 'BILLETERA', enQuincena: false },
    { id: 'efectivo', nombre: 'Efectivo', tipo: 'EFECTIVO', enQuincena: true },
  ],
  categorias: {
    GASTO: [cat('mercado', 'Mercado', 'GASTO'), cat('comida', 'Comida', 'GASTO')],
    INGRESO: [cat('bono', 'Bono', 'INGRESO')],
    DESCUENTO: [cat('libranza', 'Libranza', 'DESCUENTO')],
  },
  masUsada: { GASTO: 'comida', INGRESO: null, DESCUENTO: null },
  deudas: [
    {
      id: 'moto',
      nombre: 'Préstamo moto',
      cuota: crearMonto(610000),
      saldo: crearDinero(610000 * 15),
    },
    { id: 'visa', nombre: 'Visa', cuota: null, saldo: crearDinero(2150000) },
  ],
  tarjetas: [{ id: 'visa', nombre: 'Visa', aCuotas: false }],
};

const escribir = async (digitos: string) => {
  for (const d of digitos) await fireEvent.press(screen.getByRole('button', { name: d }));
};
const renderizar = (
  onGuardar: jest.Mock,
  inicial?: { pagarDeudaId?: string; tarjetaId?: string },
) =>
  render(
    <FormularioRegistro
      opciones={opciones}
      inicial={inicial}
      onGuardar={onGuardar}
      onCerrar={jest.fn()}
    />,
  );

test('un gasto se guarda con lo que viene por defecto', async () => {
  const onGuardar = jest.fn();
  await renderizar(onGuardar);

  const guardar = screen.getByRole('button', { name: 'Guardar gasto' });
  expect(guardar).toBeDisabled();
  expect(screen.getByRole('radio', { name: 'Comida', checked: true })).toBeTruthy();

  await escribir('86');
  await fireEvent.press(screen.getByRole('button', { name: '000' }));
  expect(screen.getByText('$ 86.000')).toBeTruthy();
  await fireEvent.press(guardar);

  expect(onGuardar).toHaveBeenCalledWith({
    clase: 'movimiento',
    datos: {
      tipo: 'GASTO',
      monto: 86000,
      categoriaId: 'comida',
      fecha: '2026-11-22',
      cuentaId: 'cuenta-quincena',
      medioPago: 'DEBITO',
    },
  });
});

test('cambia fecha, cuenta, medio y categoría', async () => {
  const onGuardar = jest.fn();
  await renderizar(onGuardar);
  await escribir('5');
  await fireEvent.press(screen.getByRole('button', { name: 'Hoy · cambiar' }));
  // Solo ofrece días de la quincena abierta: del 22 hacia atrás hasta el 15.
  expect(screen.getByRole('button', { name: '15 nov' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: '14 nov' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Ayer' }));
  expect(screen.getByText('¿De dónde sale la plata?')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Nequi' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Transferencia' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Mercado' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar gasto' }));

  expect(onGuardar).toHaveBeenCalledWith({
    clase: 'movimiento',
    datos: {
      tipo: 'GASTO',
      monto: 5,
      categoriaId: 'mercado',
      fecha: '2026-11-21',
      cuentaId: 'nequi',
      medioPago: 'TRANSFERENCIA',
    },
  });
});

test('desde la cuenta de efectivo no pregunta el medio y lo guarda como efectivo', async () => {
  const onGuardar = jest.fn();
  await renderizar(onGuardar);
  await escribir('5');
  // El primero es la cuenta; el segundo, el medio de pago.
  await fireEvent.press(screen.getAllByRole('button', { name: 'Efectivo' })[0]);
  expect(screen.queryByText('¿Cómo pagaste?')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar gasto' }));
  expect(onGuardar).toHaveBeenCalledWith({
    clase: 'movimiento',
    datos: expect.objectContaining({ cuentaId: 'efectivo', medioPago: 'EFECTIVO' }),
  });
});

test('un ingreso usa sus categorías y no lleva medio de pago', async () => {
  const onGuardar = jest.fn();
  await renderizar(onGuardar);
  await fireEvent.press(screen.getByRole('radio', { name: 'Ingreso' }));
  expect(screen.getByText('¿Cuánto recibiste?')).toBeTruthy();
  expect(screen.getByText('¿A dónde entra?')).toBeTruthy();
  expect(screen.queryByText('¿Cómo pagaste?')).toBeNull();
  await escribir('7');
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar ingreso' }));

  expect(onGuardar).toHaveBeenCalledWith({
    clase: 'movimiento',
    datos: expect.objectContaining({ tipo: 'INGRESO', categoriaId: 'bono', medioPago: null }),
  });
});

test('muestra el error sin perder el monto', async () => {
  const onGuardar = jest.fn(() => {
    throw new ErrorDominio('CUENTA_INVALIDA', 'La cuenta está archivada');
  });
  await renderizar(onGuardar);
  await escribir('9');
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar gasto' }));
  expect(screen.getByText('La cuenta está archivada')).toBeTruthy();
  expect(screen.getByText('$ 9')).toBeTruthy();
});

test('un pago de deuda rellena la cuota y lleva cuenta y medio', async () => {
  const onGuardar = jest.fn();
  await renderizar(onGuardar);
  await fireEvent.press(screen.getByRole('radio', { name: 'Pago' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Préstamo moto' }));
  expect(screen.getByText('$ 610.000')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Nequi' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Transferencia' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Registrar pago' }));

  expect(onGuardar).toHaveBeenCalledWith({
    clase: 'pago',
    datos: {
      deudaId: 'moto',
      monto: 610000,
      cuentaId: 'nequi',
      medioPago: 'TRANSFERENCIA',
      fecha: '2026-11-22',
    },
  });
});

test('una deuda se puede pagar con otra tarjeta, pero no con ella misma', async () => {
  const onGuardar = jest.fn();
  await renderizar(onGuardar);
  await fireEvent.press(screen.getByRole('radio', { name: 'Pago' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Visa' }));
  expect(screen.queryByRole('button', { name: 'Visa (crédito)' })).toBeNull();

  await fireEvent.press(screen.getByRole('radio', { name: 'Préstamo moto' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Visa (crédito)' }));
  expect(screen.queryByText('¿Cómo pagaste?')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Registrar pago' }));
  expect(onGuardar).toHaveBeenCalledWith({
    clase: 'pago',
    datos: { deudaId: 'moto', monto: 610000, tarjetaId: 'visa', fecha: '2026-11-22' },
  });
});

test('abre listo para pagar una deuda', async () => {
  const onGuardar = jest.fn();
  await renderizar(onGuardar, { pagarDeudaId: 'moto' });
  expect(screen.getByRole('radio', { name: 'Pago', checked: true })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Registrar pago' }));
  expect(onGuardar).toHaveBeenCalledWith(
    expect.objectContaining({ clase: 'pago', datos: expect.objectContaining({ monto: 610000 }) }),
  );
});

test('paga varias cuotas en un solo pago o todo el saldo', async () => {
  const onGuardar = jest.fn();
  await renderizar(onGuardar, { pagarDeudaId: 'moto' });
  await fireEvent.press(screen.getByRole('button', { name: 'Varias cuotas' }));
  expect(screen.getByText('$ 1.220.000')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: '+' }));
  expect(screen.getByText('3 cuotas')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Registrar pago' }));
  expect(onGuardar).toHaveBeenLastCalledWith({
    clase: 'pago',
    datos: expect.objectContaining({ monto: 1830000, cuotas: 3 }),
  });

  await fireEvent.press(screen.getByRole('button', { name: 'Todo el saldo' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Registrar pago' }));
  const ultima = onGuardar.mock.lastCall?.[0];
  expect(ultima.datos.monto).toBe(9150000);
  expect(ultima.datos.cuotas).toBeUndefined();
});

test('una deuda sin cuota solo ofrece pagar todo el saldo', async () => {
  await renderizar(jest.fn(), { pagarDeudaId: 'visa' });
  expect(screen.queryByRole('button', { name: '1 cuota' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Varias cuotas' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Todo el saldo' }));
  expect(screen.getByText('$ 2.150.000')).toBeTruthy();
});

test('un gasto con tarjeta de crédito es una compra y no lleva medio de pago', async () => {
  const onGuardar = jest.fn();
  await renderizar(onGuardar, { tarjetaId: 'visa' });
  expect(screen.getByRole('button', { name: 'Visa (crédito)' })).toBeSelected();
  expect(screen.queryByText('¿Cómo pagaste?')).toBeNull();
  await escribir('389');
  await fireEvent.press(screen.getByRole('button', { name: '0' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar en tarjeta' }));
  expect(onGuardar).toHaveBeenCalledWith({
    clase: 'compra',
    datos: { deudaId: 'visa', monto: 3890, categoriaId: 'comida', fecha: '2026-11-22' },
  });
});

describe('tarjeta con corte', () => {
  const conCorte: OpcionesRegistro = {
    ...opciones,
    deudas: [
      ...opciones.deudas.slice(0, 1),
      { id: 'visa', nombre: 'Visa', cuota: crearMonto(250000), saldo: crearDinero(900000) },
    ],
    tarjetas: [{ id: 'visa', nombre: 'Visa', aCuotas: true }],
  };

  test('una compra se difiere a cuotas', async () => {
    const onGuardar = jest.fn();
    await render(
      <FormularioRegistro
        opciones={conCorte}
        inicial={{ tarjetaId: 'visa' }}
        onGuardar={onGuardar}
        onCerrar={jest.fn()}
      />,
    );
    expect(screen.getByText('A 1 cuota')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: '+' }));
    await fireEvent.press(screen.getByRole('button', { name: '+' }));
    expect(screen.getByText('A 3 cuotas')).toBeTruthy();
    await escribir('9');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar en tarjeta' }));
    expect(onGuardar).toHaveBeenCalledWith({
      clase: 'compra',
      datos: expect.objectContaining({ deudaId: 'visa', monto: 9, cuotas: 3 }),
    });
  });

  test('el pago propone la cuota del mes y no ofrece varias cuotas', async () => {
    const onGuardar = jest.fn();
    await render(
      <FormularioRegistro
        opciones={conCorte}
        inicial={{ pagarDeudaId: 'visa' }}
        onGuardar={onGuardar}
        onCerrar={jest.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Cuota del mes' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Varias cuotas' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar pago' }));
    expect(onGuardar).toHaveBeenCalledWith({
      clase: 'pago',
      datos: expect.objectContaining({ deudaId: 'visa', monto: 250000 }),
    });
  });
});
