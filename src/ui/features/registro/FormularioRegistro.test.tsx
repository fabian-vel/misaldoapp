import { fireEvent, render, screen } from '@testing-library/react-native';

import type { OpcionesRegistro } from '@/application/use-cases/consultas';
import type { Categoria, TipoCategoria } from '@/domain/entities/categoria';
import { ErrorDominio } from '@/domain/errors/error-dominio';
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
  cuentas: [
    { id: 'cuenta-quincena', nombre: 'Quincena' },
    { id: 'nequi', nombre: 'Nequi' },
  ],
  categorias: {
    GASTO: [cat('mercado', 'Mercado', 'GASTO'), cat('comida', 'Comida', 'GASTO')],
    INGRESO: [cat('bono', 'Bono', 'INGRESO')],
    DESCUENTO: [cat('libranza', 'Libranza', 'DESCUENTO')],
  },
  masUsada: { GASTO: 'comida', INGRESO: null, DESCUENTO: null },
};

const escribir = async (digitos: string) => {
  for (const d of digitos) await fireEvent.press(screen.getByRole('button', { name: d }));
};

test('un gasto se guarda con lo que viene por defecto', async () => {
  const onGuardar = jest.fn();
  await render(
    <FormularioRegistro opciones={opciones} onGuardar={onGuardar} onCerrar={jest.fn()} />,
  );

  const guardar = screen.getByRole('button', { name: 'Guardar gasto' });
  expect(guardar).toBeDisabled();
  expect(screen.getByRole('radio', { name: 'Comida', checked: true })).toBeTruthy();

  await escribir('86');
  await fireEvent.press(screen.getByRole('button', { name: '000' }));
  expect(screen.getByText('$ 86.000')).toBeTruthy();
  await fireEvent.press(guardar);

  expect(onGuardar).toHaveBeenCalledWith({
    tipo: 'GASTO',
    monto: 86000,
    categoriaId: 'comida',
    fecha: '2026-11-22',
    cuentaId: 'cuenta-quincena',
    medioPago: 'EFECTIVO',
  });
});

test('cambia fecha, cuenta, medio y categoría', async () => {
  const onGuardar = jest.fn();
  await render(
    <FormularioRegistro opciones={opciones} onGuardar={onGuardar} onCerrar={jest.fn()} />,
  );
  await escribir('5');
  await fireEvent.press(screen.getByRole('button', { name: 'Hoy' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Quincena' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Efectivo' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Mercado' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar gasto' }));

  expect(onGuardar).toHaveBeenCalledWith({
    tipo: 'GASTO',
    monto: 5,
    categoriaId: 'mercado',
    fecha: '2026-11-21',
    cuentaId: 'nequi',
    medioPago: 'DEBITO',
  });
});

test('un ingreso usa sus categorías y no lleva medio de pago', async () => {
  const onGuardar = jest.fn();
  await render(
    <FormularioRegistro opciones={opciones} onGuardar={onGuardar} onCerrar={jest.fn()} />,
  );
  await fireEvent.press(screen.getByRole('radio', { name: 'Ingreso' }));
  expect(screen.getByText('¿Cuánto recibiste?')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Efectivo' })).toBeNull();
  await escribir('7');
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar ingreso' }));

  expect(onGuardar).toHaveBeenCalledWith(
    expect.objectContaining({ tipo: 'INGRESO', categoriaId: 'bono', medioPago: null }),
  );
});

test('muestra el error sin perder el monto', async () => {
  const onGuardar = jest.fn(() => {
    throw new ErrorDominio('CUENTA_INVALIDA', 'La cuenta está archivada');
  });
  await render(
    <FormularioRegistro opciones={opciones} onGuardar={onGuardar} onCerrar={jest.fn()} />,
  );
  await escribir('9');
  await fireEvent.press(screen.getByRole('button', { name: 'Guardar gasto' }));
  expect(screen.getByText('La cuenta está archivada')).toBeTruthy();
  expect(screen.getByText('$ 9')).toBeTruthy();
});
